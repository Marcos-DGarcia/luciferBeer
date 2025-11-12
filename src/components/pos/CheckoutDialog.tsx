// src/components/pos/CheckoutDialog.tsx
'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { useCart } from './cartStore'

type Metodo = 'efectivo' | 'tarjeta' | 'transferencia' | 'qr'

export default function CheckoutDialog() {
  const { state, totals, clear } = useCart()
  const [metodo, setMetodo] = useState<Metodo>('efectivo')
  const [loading, setLoading] = useState(false)

  const cobrar = async () => {
    if (!state.items.length) {
      alert('El carrito está vacío')
      return
    }

    setLoading(true)
    try {
      // 1) Usuario para FK cerrada_por / abierta_por
      const { data: authData, error: authErr } = await supabase.auth.getUser()
      if (authErr || !authData?.user) throw new Error('No se pudo obtener el usuario autenticado')
      const userId = authData.user.id

      // 2) Crear orden (venta directa: sin mesa, comenzamos "abierta")
      const { data: ordIns, error: ordErr } = await supabase
        .from('ordenes')
        .insert({
          mesa_id: null,
          estado: 'abierta',
          abierta_por: userId,
          // abierta_en por default now()
          descuento_pct: state.descPct,
          descuento_monto: state.descMonto,
          observaciones: null,
        })
        .select('id')
        .single()

      if (ordErr) throw new Error(`Error creando orden: ${ordErr.message}`)
      const ordenId = ordIns.id as string

      // 3) Insertar items (snapshot)
      const itemsPayload = state.items.map(it => ({
        orden_id: ordenId,
        producto_id: it.producto_id,
        nombre: it.nombre,
        cantidad: it.cantidad,
        precio_unit: it.precio_unit,
        tasa_iva: it.tasa_iva,
        descuento: Math.max(0, it.descuento || 0),
        notas: it.nota || null,
        destino: it.destino || 'CAJA',
        estado: 'entregado', // venta directa: se entrega al momento
      }))

      const { error: itemsErr } = await supabase.from('orden_items').insert(itemsPayload)
      if (itemsErr) throw new Error(`Error insertando items: ${itemsErr.message}`)

      // 4) Insertar pago único (método elegido)
      const { error: pagoErr } = await supabase.from('pagos').insert({
        orden_id: ordenId,
        metodo,
        monto: totals.totalFinal,
      })
      if (pagoErr) throw new Error(`Error insertando pago: ${pagoErr.message}`)

      // 5) Descontar stock para productos stockeados
      //    (Si querés aplicar recetas/ingredientes, lo hacemos luego con otra RPC)
      for (const it of state.items) {
        if ((it.tipo || '').toLowerCase() === 'stockeado') {
          const { error: rpcErr } = await supabase.rpc('stock_mover', {
            p_producto_id: it.producto_id,
            p_tipo: 'out',
            p_cantidad: it.cantidad,
            p_motivo: 'POS venta directa',
            p_ref_tipo: 'orden',
            p_ref_id: ordenId,
          })
          if (rpcErr) throw new Error(`Stock: ${rpcErr.message}`)
        }
      }

      // 6) Cerrar orden
      const { error: updErr } = await supabase
        .from('ordenes')
        .update({ estado: 'cerrada', cerrada_por: userId, cerrada_en: new Date().toISOString() })
        .eq('id', ordenId)
      if (updErr) throw new Error(`Error cerrando orden: ${updErr.message}`)

      clear()
      alert('Venta cobrada correctamente')
    } catch (e: any) {
      console.error(e)
      alert(e?.message || 'Error al cobrar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <label>Método</label>
        <select value={metodo} onChange={e => setMetodo(e.target.value as Metodo)} style={styles.select}>
          <option value="efectivo">Efectivo</option>
          <option value="tarjeta">Tarjeta</option>
          <option value="qr">QR</option>
          <option value="transferencia">Transferencia</option>
        </select>
      </div>

      <button style={styles.btn} onClick={cobrar} disabled={loading}>
        {loading ? 'Cobrando…' : `Cobrar $${totals.totalFinal.toFixed(2)}`}
      </button>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  select: { padding: '6px 8px', border: '1px solid #e5e7eb', borderRadius: 6 },
  btn: {
    padding: '10px 14px',
    borderRadius: 8,
    background: '#111827',
    color: '#fff',
    border: '1px solid #111827',
    cursor: 'pointer',
    fontWeight: 600,
  },
}
