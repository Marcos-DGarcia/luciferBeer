// src/components/pos/MesaDetail.tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import ProductGrid from '@/components/pos/ProductGrid'
import '@/components/pos/fullscreenButton' // mantiene tu import en minúscula

type Mesa = { id: string; numero: number; nombre: string | null; estado: string }
type Orden = {
  id: string
  mesa_id: string | null
  estado: string
  abierta_por: string | null
  abierta_en: string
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
  impreso_en: string | null
}
type Producto = {
  id: string
  nombre: string
  precio: number
  tasa_iva: number
  impresora_destino: string
  tipo: 'preparado' | 'stockeado' | string
}
type Metodo = 'efectivo' | 'tarjeta' | 'transferencia' | 'qr'

const isUUID = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s)

export default function MesaDetail({ mesaId }: { mesaId: string }) {
  const router = useRouter()
  const [mesa, setMesa] = useState<Mesa | null>(null)
  const [orden, setOrden] = useState<Orden | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [metodo, setMetodo] = useState<Metodo>('efectivo')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Realtime channel
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const load = async (silent = false) => {
    if (!mesaId) {
      setErrorMsg('Falta el id de la mesa.')
      setMesa(null); setOrden(null); setItems([]); setLoading(false)
      return
    }
    if (!isUUID(mesaId)) {
      setErrorMsg(`Parámetro inválido: "${mesaId}" no es un UUID.`)
      setMesa(null); setOrden(null); setItems([]); setLoading(false)
      return
    }

    if (!silent) setLoading(true)
    setErrorMsg(null)

    // 1) Mesa
    const { data: m, error: mErr } = await supabase
      .from('mesas')
      .select('id,numero,nombre,estado')
      .eq('id', mesaId)
      .limit(1)
      .single()

    if (mErr) {
      console.error('mesas error', mErr)
      setMesa(null); setOrden(null); setItems([])
      setErrorMsg(`Error cargando mesa: ${mErr.message}`)
      if (!silent) setLoading(false)
      return
    }

    // 2) Orden abierta / en_preparacion
    const { data: ord, error: oErr } = await supabase
      .from('ordenes')
      .select('id,mesa_id,estado,abierta_por,abierta_en,descuento_pct,descuento_monto,observaciones')
      .eq('mesa_id', m.id)
      .in('estado', ['abierta', 'en_preparacion'])
      .order('abierta_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (oErr) {
      console.error('ordenes error', oErr)
      setErrorMsg(prev => prev ?? `Error cargando orden: ${oErr.message}`)
    }

    // 3) Ítems
    let its: Item[] = []
    if (ord?.id) {
      const { data: list, error: itErr } = await supabase
        .from('orden_items')
        .select('id,orden_id,producto_id,nombre,cantidad,precio_unit,tasa_iva,descuento,notas,destino,estado,impreso_en')
        .eq('orden_id', ord.id)
        .order('id', { ascending: true })
      if (itErr) {
        console.error('orden_items error', itErr)
        setErrorMsg(prev => prev ?? `Error cargando ítems: ${itErr.message}`)
      }
      its = (list as any) || []
    }

    setMesa(m as any)
    setOrden((ord as any) || null)
    setItems(its)
    if (!silent) setLoading(false)
  }

  const subscribeRealtime = async (ordId?: string | null) => {
    // limpiar suscripción previa
    if (channelRef.current) {
      await channelRef.current.unsubscribe()
      channelRef.current = null
    }

    const ch = supabase.channel(`mesa-${mesaId}`)
    channelRef.current = ch

    // cambios en la mesa
    ch.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'mesas', filter: `id=eq.${mesaId}` },
      () => load(true)
    )

    // cambios en la orden e items
    if (ordId) {
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ordenes', filter: `id=eq.${ordId}` },
        () => load(true)
      )
      ch.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orden_items', filter: `orden_id=eq.${ordId}` },
        () => load(true)
      )
    }

    await ch.subscribe()
  }

  // Primer load + suscripción inicial
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!mesaId || !isUUID(mesaId)) { setLoading(false); return }
      await load(false)                        // spinner solo primera vez
      if (!cancelled) await subscribeRealtime(orden?.id)
    })()
    return () => {
      cancelled = true
      if (channelRef.current) channelRef.current.unsubscribe()
      channelRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mesaId])

  // Re-suscribirse si cambia la orden (abrir/cerrar)
  useEffect(() => {
    ;(async () => {
      await subscribeRealtime(orden?.id)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orden?.id])

  const totals = useMemo(() => {
    const clamp = (n: number) => Math.round(n * 100) / 100
    let subtotal = 0, iva = 0
    for (const it of items) {
      const base = it.cantidad * it.precio_unit
      const descLinea = Math.min(Math.max(it.descuento || 0, 0), base)
      const neto = base - descLinea
      subtotal += neto
      iva += neto * (it.tasa_iva / 100)
    }
    subtotal = clamp(subtotal); iva = clamp(iva)
    const totalItems = clamp(subtotal + iva)
    const dPct = Math.max(0, orden?.descuento_pct || 0)
    const dMonto = Math.max(0, orden?.descuento_monto || 0)
    const descuentoOrden = clamp(totalItems * (dPct / 100) + dMonto)
    const totalFinal = clamp(Math.max(0, totalItems - descuentoOrden))
    return { subtotal, iva, totalItems, descuentoOrden, totalFinal }
  }, [items, orden?.descuento_pct, orden?.descuento_monto])

  const abrirMesa = async () => {
    if (!mesa) return
    if (mesa.estado === 'bloqueada') return alert('Mesa bloqueada')
    setSaving(true)
    try {
      const { data: authData, error: authErr } = await supabase.auth.getUser()
      if (authErr || !authData?.user) throw new Error('No hay usuario')
      const userId = authData.user.id

      const { data: ord, error: ordErr } = await supabase
        .from('ordenes')
        .insert({
          mesa_id: mesa.id,
          estado: 'abierta',
          abierta_por: userId,
          descuento_pct: 0,
          descuento_monto: 0,
          observaciones: null,
        })
        .select('id,mesa_id,estado,abierta_por,abierta_en,descuento_pct,descuento_monto,observaciones')
        .single()
      if (ordErr) throw new Error(ordErr.message)

      const { error: mErr } = await supabase.from('mesas').update({ estado: 'ocupada' }).eq('id', mesa.id)
      if (mErr) throw new Error(mErr.message)

      setOrden(ord as any)
      setItems([])
      setMesa({ ...mesa, estado: 'ocupada' })
    } catch (e: any) {
      alert(e?.message || 'Error abriendo mesa')
    } finally {
      setSaving(false)
    }
  }

  const onAddProduct = async (p: Producto, qty: number) => {
    if (!orden?.id) return alert('Primero abrí la mesa')
    try {
      const payload = {
        orden_id: orden.id,
        producto_id: p.id,
        nombre: p.nombre,
        cantidad: qty,
        precio_unit: Number(p.precio || 0),
        tasa_iva: Number(p.tasa_iva || 0),
        descuento: 0,
        notas: null,
        destino: p.impresora_destino || 'CAJA',
        estado: 'pendiente' as const,
      }
      const { data, error } = await supabase.from('orden_items').insert(payload).select().single()
      if (error) throw new Error(error.message)
      setItems(prev => [...prev, data as any])
    } catch (e: any) {
      alert(e?.message || 'No se pudo agregar el ítem')
    }
  }

  const setQty = async (id: string, qty: number) => {
    if (qty < 1) qty = 1
    const prev = items
    setItems(items.map(i => (i.id === id ? { ...i, cantidad: qty } : i)))
    const { error } = await supabase.from('orden_items').update({ cantidad: qty }).eq('id', id)
    if (error) { setItems(prev); alert('Error actualizando cantidad') }
  }

  const setNota = async (id: string, notas: string) => {
    const prev = items
    setItems(items.map(i => (i.id === id ? { ...i, notas } : i)))
    const { error } = await supabase.from('orden_items').update({ notas }).eq('id', id)
    if (error) { setItems(prev); alert('Error guardando nota') }
  }

  const setDescLinea = async (id: string, descuento: number) => {
    descuento = Math.max(0, Number(descuento) || 0)
    const prev = items
    setItems(items.map(i => (i.id === id ? { ...i, descuento } : i)))
    const { error } = await supabase.from('orden_items').update({ descuento }).eq('id', id)
    if (error) { setItems(prev); alert('Error guardando descuento de línea') }
  }

  const removeItem = async (id: string) => {
    const prev = items
    setItems(items.filter(i => i.id !== id))
    const { error } = await supabase.from('orden_items').delete().eq('id', id)
    if (error) { setItems(prev); alert('Error eliminando item') }
  }

  const setDescuentosOrden = async (pct: number, monto: number) => {
    if (!orden?.id) return
    pct = Math.max(0, Number(pct) || 0)
    monto = Math.max(0, Number(monto) || 0)
    const prev = orden
    setOrden({ ...(prev as Orden), descuento_pct: pct, descuento_monto: monto })
    const { error } = await supabase.from('ordenes')
      .update({ descuento_pct: pct, descuento_monto: monto })
      .eq('id', orden.id)
    if (error) { setOrden(prev); alert('Error guardando descuentos de orden') }
  }

  const imprimirComanda = async () => {
    if (!orden?.id) return
    const { error } = await supabase
      .from('orden_items')
      .update({ estado: 'en_preparacion', impreso_en: new Date().toISOString() })
      .eq('orden_id', orden.id)
      .is('impreso_en', null)
    if (error) return alert('No se pudo emitir comanda')
    await supabase.from('ordenes').update({ estado: 'en_preparacion' }).eq('id', orden.id)
    load(true)
  }

  const cobrar = async () => {
    if (!orden?.id) return
    if (items.length === 0) return alert('No hay ítems en la orden')
    setSaving(true)
    try {
      const { data: authData, error: authErr } = await supabase.auth.getUser()
      if (authErr || !authData?.user) throw new Error('Sin usuario')
      const userId = authData.user.id

      const { error: pErr } = await supabase
        .from('pagos')
        .insert({ orden_id: orden.id, metodo, monto: totals.totalFinal })
      if (pErr) throw new Error(`Pago: ${pErr.message}`)

      // Descontar stock para productos stockeados
      const ids = Array.from(new Set(items.map(i => i.producto_id)))
      const { data: prods, error: prodErr } = await supabase
        .from('productos').select('id,tipo').in('id', ids)
      if (prodErr) throw new Error(prodErr.message)

      const qtyByProd = new Map<string, number>()
      for (const it of items) {
        qtyByProd.set(it.producto_id, (qtyByProd.get(it.producto_id) || 0) + Number(it.cantidad || 0))
      }

      for (const p of prods || []) {
        if ((p.tipo || '').toLowerCase() === 'stockeado') {
          const cantidad = qtyByProd.get(p.id) || 0
          if (cantidad > 0) {
            const { error: rpcErr } = await supabase.rpc('stock_mover', {
              p_producto_id: p.id,
              p_tipo: 'out',
              p_cantidad: cantidad,
              p_motivo: 'POS mesa',
              p_ref_tipo: 'orden',
              p_ref_id: orden.id,
            })
            if (rpcErr) throw new Error(`Stock: ${rpcErr.message}`)
          }
        }
      }

      const { error: oErr } = await supabase
        .from('ordenes')
        .update({ estado: 'cerrada', cerrada_por: userId, cerrada_en: new Date().toISOString() })
        .eq('id', orden.id)
      if (oErr) throw new Error(`Orden: ${oErr.message}`)

      const { error: mErr } = await supabase.from('mesas').update({ estado: 'libre' }).eq('id', mesaId)
      if (mErr) throw new Error(`Mesa: ${mErr.message}`)

      alert('Mesa cobrada y cerrada')
      router.push('/mesas')
    } catch (e: any) {
      alert(e?.message || 'Error al cobrar')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div style={{ padding: 12 }}>Cargando mesa…</div>
  if (!mesa) return <div style={{ padding: 12 }}>{errorMsg || 'Mesa no encontrada'}</div>

  return (
    <div style={styles.wrap}>
      <div style={styles.topBar}>
        <div>
          <h3 style={{ margin: 0 }}>Mesa {mesa.numero}</h3>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {mesa.nombre || 'Sin nombre'} · Estado: {mesa.estado}{' '}
            {orden?.id ? `· Orden ${orden.id.slice(0, 8)}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!orden ? (
            <button style={styles.btnPrimary} onClick={abrirMesa} disabled={saving || mesa.estado === 'bloqueada'}>
              Abrir mesa
            </button>
          ) : (
            <>
              <button style={styles.btn} onClick={imprimirComanda} disabled={saving}>Comanda (stub)</button>
              <select value={metodo} onChange={(e) => setMetodo(e.target.value as Metodo)} style={styles.select}>
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="qr">QR</option>
                <option value="transferencia">Transferencia</option>
              </select>
              <button style={styles.btnPrimary} onClick={cobrar} disabled={saving}>
                Cobrar ${totals.totalFinal.toFixed(2)}
              </button>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <div style={{ marginTop: 8, color: '#b91c1c', background: '#fee2e2', border: '1px solid #fecaca', padding: 8, borderRadius: 6 }}>
          {errorMsg}
        </div>
      )}

      <div style={styles.body}>
        <div style={styles.leftCol}>
          <ProductGrid onAdd={onAddProduct} />
        </div>
        <div style={styles.rightCol}>
          {!orden ? (
            <div style={{ color: '#6b7280' }}>Abrí la mesa para comenzar a cargar ítems.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map(it => {
                const base = it.cantidad * it.precio_unit
                const descLinea = Math.min(Math.max(it.descuento || 0, 0), base)
                const neto = base - descLinea
                const iva = neto * (it.tasa_iva / 100)
                const total = neto + iva
                return (
                  <div key={it.id} style={styles.itemRow}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{it.nombre}</div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>
                        ${it.precio_unit.toFixed(2)} · IVA {it.tasa_iva}% {it.destino ? `· ${it.destino}` : ''} · {it.estado}
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
                        <button style={styles.qtyBtn} onClick={() => setQty(it.id, it.cantidad - 1)}>-</button>
                        <input type="number" min={1} value={it.cantidad} onChange={e => setQty(it.id, Number(e.target.value || 1))} style={styles.qtyInput}/>
                        <button style={styles.qtyBtn} onClick={() => setQty(it.id, it.cantidad + 1)}>+</button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                        <input placeholder="Nota (opcional)" value={it.notas || ''} onChange={e => setNota(it.id, e.target.value)} style={styles.textInput}/>
                        <input type="number" min={0} step="0.01" placeholder="Desc. línea $" value={it.descuento ?? 0} onChange={e => setDescLinea(it.id, Number(e.target.value || 0))} style={styles.textInput}/>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>Base: ${base.toFixed(2)}</div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>Desc.: -${descLinea.toFixed(2)}</div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>Neto: ${neto.toFixed(2)}</div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>IVA: ${iva.toFixed(2)}</div>
                      <div style={{ fontWeight: 700, marginTop: 4 }}>Total: ${total.toFixed(2)}</div>
                      <button style={styles.removeBtn} onClick={() => removeItem(it.id)}>Quitar</button>
                    </div>
                  </div>
                )
              })}
              <div style={{ marginTop: 8, borderTop: '1px solid #e5e7eb', paddingTop: 8 }}>
                <div>Subtotal: ${totals.subtotal.toFixed(2)}</div>
                <div>IVA: ${totals.iva.toFixed(2)}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                  <div>
                    <label style={styles.label}>Desc. orden %</label>
                    <input type="number" min={0} step="0.01" value={orden?.descuento_pct || 0}
                      onChange={e => setDescuentosOrden(Number(e.target.value || 0), orden?.descuento_monto || 0)} style={styles.textInput}/>
                  </div>
                  <div>
                    <label style={styles.label}>Desc. orden $</label>
                    <input type="number" min={0} step="0.01" value={orden?.descuento_monto || 0}
                      onChange={e => setDescuentosOrden(orden?.descuento_pct || 0, Number(e.target.value || 0))} style={styles.textInput}/>
                  </div>
                </div>
                <div style={{ marginTop: 6 }}>Descuento aplicado: ${totals.descuentoOrden.toFixed(2)}</div>
                <div style={{ fontWeight: 600, fontSize: 16, marginTop: 4 }}>Total: ${totals.totalFinal.toFixed(2)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: 12 },
  topBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  body: { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, minHeight: '70vh' },
  leftCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, overflow: 'auto' },
  rightCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, minHeight: 300 },
  btn: { padding: '8px 12px', borderRadius: 8, background: '#fff', color: '#111827', border: '1px solid #d1d5db', cursor: 'pointer' },
  btnPrimary: { padding: '8px 12px', borderRadius: 8, background: '#111827', color: '#fff', border: '1px solid #111827', cursor: 'pointer', fontWeight: 700 },
  select: { padding: '6px 8px', border: '1px solid #e5e7eb', borderRadius: 6 },
  itemRow: { display: 'grid', gridTemplateColumns: '1fr 160px', gap: 8, border: '1px solid #e5e7eb', borderRadius: 8, padding: 8 },
  qtyBtn: { padding: '4px 8px', border: '1px solid #d1d5db', background: '#fff', borderRadius: 6, cursor: 'pointer' },
  qtyInput: { width: 70, padding: '6px 8px', border: '1px solid #e5e7eb', borderRadius: 6, textAlign: 'right' as const },
  textInput: { padding: '6px 8px', border: '1px solid #e5e7eb', borderRadius: 6, width: '100%' },
  removeBtn: { marginTop: 6, padding: '4px 8px', border: '1px solid #ef4444', color: '#ef4444', background: '#fff', borderRadius: 6, cursor: 'pointer' },
  label: { fontSize: 12, color: '#6b7280' },
}
