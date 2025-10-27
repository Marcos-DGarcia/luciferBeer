'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import TicketPreview from '@/components/pos/TicketPreview'
import { issueTicketAndPrint } from '@/utils/print'
import ProductGrid from '@/components/pos/ProductGrid'

// --------------------------------------------------------------
// Tipos de datos principales
// --------------------------------------------------------------
type Mesa = { id: string; numero: number; nombre: string | null; estado: string }
type Orden = {
  id: string
  mesa_id: string | null
  estado: string
  abierta_por: string | null
  abierta_en: string
  cerrada_por?: string | null
  cerrada_en?: string | null
  descuento_pct: number
  descuento_monto: number
  observaciones: string | null
}
type Item = {
  id: string
  orden_id: string
  producto_id: string
  nombre: string | null
  cantidad: number
  precio_unit: number
  tasa_iva: number
  descuento: number
  notas: string | null
  destino: string | null
  estado: string
}
type Producto = {
  id: string
  nombre: string
  precio: number
  tasa_iva: number
  impresora_destino: string
}
type Metodo = 'efectivo' | 'tarjeta' | 'transferencia' | 'qr'

// Helper para validar UUID
const isUUID = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s)

export default function MesaDetail({ mesaId }: { mesaId: string }) {
  const router = useRouter()

  // --------------------------------------------------------------
  // Estados locales
  // --------------------------------------------------------------
  const [mesa, setMesa] = useState<Mesa | null>(null)
  const [orden, setOrden] = useState<Orden | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [metodo, setMetodo] = useState<Metodo>('efectivo')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lastTicket, setLastTicket] = useState<any>(null)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  // --------------------------------------------------------------
  // Cargar datos iniciales
  // --------------------------------------------------------------
  const load = async () => {
    setLoading(true)
    try {
      const { data: m } = await supabase
        .from('mesas')
        .select('id,numero,nombre,estado')
        .eq('id', mesaId)
        .maybeSingle()
      setMesa(m)

      const { data: o } = await supabase
        .from('ordenes')
        .select('*')
        .eq('mesa_id', mesaId)
        .in('estado', ['abierta', 'en_preparacion'])
        .maybeSingle()
      setOrden(o)

      if (o?.id) {
        const { data: its } = await supabase
          .from('orden_items')
          .select('*')
          .eq('orden_id', o.id)
        setItems(its || [])
      } else {
        setItems([])
      }
    } catch (err) {
      setErrorMsg(String(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [mesaId])

  // --------------------------------------------------------------
  // Calcular totales
  // --------------------------------------------------------------
  const totals = useMemo(() => {
    const subtotal = items.reduce((a, b) => a + b.cantidad * b.precio_unit, 0)
    const iva = items.reduce((a, b) => a + (b.cantidad * b.precio_unit * b.tasa_iva) / 100, 0)
    const total = subtotal + iva
    return { subtotal, iva, total }
  }, [items])

  // --------------------------------------------------------------
  // Agregar producto
  // --------------------------------------------------------------
  const onAddProduct = async (p: Producto, qty: number) => {
    if (!orden?.id) return alert('Primero abrí la mesa')
    const payload = {
      orden_id: orden.id,
      producto_id: p.id,
      nombre: p.nombre,
      cantidad: qty,
      precio_unit: p.precio,
      tasa_iva: p.tasa_iva,
      descuento: 0,
      notas: null,
      destino: p.impresora_destino,
      estado: 'pendiente',
    }
    const { data, error } = await supabase.from('orden_items').insert(payload).select().single()
    if (error) return alert(error.message)
    setItems(prev => [...prev, data as any])
  }

  // --------------------------------------------------------------
  // Eliminar ítem manualmente
  // --------------------------------------------------------------
  const removeItem = async (id: string) => {
    if (!confirm('¿Eliminar este ítem?')) return
    const { error } = await supabase.from('orden_items').delete().eq('id', id)
    if (error) return alert(error.message)
    setItems(prev => prev.filter(it => it.id !== id))
  }

  // --------------------------------------------------------------
  // Abrir mesa / crear orden
  // --------------------------------------------------------------
  const abrirMesa = async () => {
    if (!mesa) return
    setSaving(true)
    try {
      const { data: auth } = await supabase.auth.getUser()
      const userId = auth?.user?.id || null

      const { data: o, error } = await supabase
        .from('ordenes')
        .insert({
          mesa_id: mesa.id,
          estado: 'abierta',
          abierta_por: userId,
          abierta_en: new Date().toISOString(),
        })
        .select()
        .single()
      if (error) throw error

      await supabase.from('mesas').update({ estado: 'ocupada' }).eq('id', mesa.id)
      setOrden(o)
      setMesa({ ...mesa, estado: 'ocupada' })
      setItems([])
    } catch (err: any) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------------------
  // Cobrar orden (cerrar + imprimir)
  // --------------------------------------------------------------
  const cobrar = async () => {
    if (!orden?.id) return alert('No hay orden activa')
    setSaving(true)
    try {
      await supabase.from('ordenes').update({ estado: 'cerrada' }).eq('id', orden.id)
      await supabase.from('mesas').update({ estado: 'libre' }).eq('id', mesaId)
      setOrden(null)
      setMesa({ ...mesa!, estado: 'libre' })
      setItems([])
      await issueTicketAndPrint(orden.id)
    } catch (err: any) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------------------
  // Cerrar orden manualmente (sin cobrar)
  // --------------------------------------------------------------
  const cerrarOrden = async () => {
    if (!orden?.id) return
    if (!confirm('¿Cerrar orden sin cobrar?')) return
    setSaving(true)
    try {
      await supabase.from('ordenes').update({ estado: 'cerrada' }).eq('id', orden.id)
      await supabase.from('mesas').update({ estado: 'libre' }).eq('id', mesaId)
      setOrden(null)
      setMesa({ ...mesa!, estado: 'libre' })
      setItems([])
    } catch (err: any) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------------------
  // Render principal
  // --------------------------------------------------------------
  if (loading) return <div style={{ padding: 12 }}>Cargando mesa…</div>
  if (!mesa) return <div style={{ padding: 12 }}>{errorMsg || 'Mesa no encontrada'}</div>

  return (
    <div style={styles.wrap}>
      {/* Encabezado */}
      <div style={styles.topBar}>
        <div>
          <h3 style={{ margin: 0 }}>Mesa {mesa.numero}</h3>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {mesa.nombre || 'Sin nombre'} · Estado: {mesa.estado}{' '}
            {orden?.id ? `· Orden ${orden.id.slice(0, 8)}` : ''}
          </div>
        </div>

        {/* Acciones */}
        <div style={{ display: 'flex', gap: 8 }}>
          {!orden ? (
            <button style={styles.btnPrimary} onClick={abrirMesa}>
              Abrir mesa
            </button>
          ) : (
            <>
              <select value={metodo} onChange={e => setMetodo(e.target.value as Metodo)} style={styles.select}>
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="transferencia">Transferencia</option>
                <option value="qr">QR</option>
              </select>
              <button style={styles.btnPrimary} onClick={cobrar}>
                Cobrar ${totals.total.toFixed(2)}
              </button>
              <button style={styles.btnDanger} onClick={cerrarOrden}>
                Cerrar orden
              </button>
            </>
          )}
        </div>
      </div>

      {/* Cuerpo */}
      <div style={styles.body}>
        {/* Izquierda: productos */}
        <div className='main-product-grid' style={styles.leftCol}>
          <ProductGrid onAdd={onAddProduct} />
        </div>

        {/* Derecha: ítems agregados */}
        <div className='mesa-aside-right' style={styles.rightCol}>
          {!orden ? (
            <div style={{ color: '#6b7280' }}>Abrí la mesa para comenzar.</div>
          ) : items.length === 0 ? (
            <div style={{ color: '#9ca3af' }}>No hay ítems cargados.</div>
          ) : (
            <>
              <h4 style={{ margin: '4px 0' }}>Ítems agregados</h4>
              {items.map(it => (
                <div key={it.id} style={styles.itemRow}>
                  <span>
                    {it.cantidad} × {it.nombre}
                  </span>
                  <span>${(it.cantidad * it.precio_unit).toFixed(2)}</span>
                  <button onClick={() => removeItem(it.id)} style={styles.removeBtn}>✕</button>
                </div>
              ))}
              <hr />
              <div style={{ textAlign: 'right', fontSize: 14 }}>
                Subtotal: ${totals.subtotal.toFixed(2)} <br />
                IVA: ${totals.iva.toFixed(2)} <br />
                <strong>Total: ${totals.total.toFixed(2)}</strong>
              </div>
            </>
          )}
        </div>
      </div>

      <TicketPreview ticket={lastTicket} />
    </div>
  )
}

// --------------------------------------------------------------
// Estilos inline
// --------------------------------------------------------------
const styles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: 12 },
  topBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  body: { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, minHeight: '70vh' },
  leftCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8 },
  rightCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, minHeight: 300 },
  btnPrimary: { padding: '8px 12px', borderRadius: 8, background: '#111827', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 },
  btnDanger: { padding: '8px 12px', borderRadius: 8, background: '#dc2626', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 },
  select: { padding: '8px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: '#fff' },
  itemRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid #f3f4f6' },
  removeBtn: { background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 14 },
}
