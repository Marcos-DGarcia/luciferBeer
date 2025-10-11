'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type Categoria = { id: string; nombre: string }
type Producto = {
  id: string
  nombre: string
  categoria_id: string | null
  precio: number | null
  tasa_iva: number | null
  costo: number | null
  unidad: string | null
  tipo: string | null        // p.ej. "preparado" | "stockeado"
  sku: string | null
  activo: boolean | null
  stock_actual: number | null
  stock_minimo: number | null
  foto_url?: string | null   // opcional
}

const currency = (n: number | null | undefined) =>
  typeof n === 'number' && isFinite(n)
    ? n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '-'

export default function StocksPage() {
  const [loading, setLoading] = useState(true)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [rows, setRows] = useState<Producto[]>([])
  const [q, setQ] = useState('')
  const [catFilter, setCatFilter] = useState<string>('todos')
  const [soloBajo, setSoloBajo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)


  // Drawer/Modal estados
  const [editing, setEditing] = useState<Producto | null>(null)
  const [imgFile, setImgFile] = useState<File | null>(null)
  const [imgUrlInput, setImgUrlInput] = useState<string>('')

  const [movProducto, setMovProducto] = useState<Producto | null>(null)
  const [movTipo, setMovTipo] = useState<'entrada' | 'salida' | 'ajuste'>('entrada')
  const [movCant, setMovCant] = useState<number>(0)
  const [movMotivo, setMovMotivo] = useState<string>('')

  // Bulk precios
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkPct, setBulkPct] = useState<number>(0)
  const [bulkRedondeo, setBulkRedondeo] = useState<1 | 10 | 100>(1)

  // Sidebar: recordar colapso
  useEffect(() => {
    const pref = typeof window !== 'undefined' ? localStorage.getItem('sb_collapsed') : null
    if (pref === '1') document.body.classList.add('collapse-sidebar')
  }, [])
  const toggleSidebar = () => {
    const collapsed = document.body.classList.toggle('collapse-sidebar')
    localStorage.setItem('sb_collapsed', collapsed ? '1' : '0')
  }

  const load = async () => {
    setLoading(true); setError(null)
    try {
      const [{ data: cats, error: e1 }, { data: prods, error: e2 }] = await Promise.all([
        supabase.from('categorias').select('*').order('nombre'),
        supabase.from('productos').select('*').order('nombre'),
      ])
      if (e1) throw e1
      if (e2) throw e2
      setCategorias(cats || [])
      setRows((prods || []) as any)
    } catch (e: any) {
      setError(e?.message || 'Error cargando stock')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter(p => {
      if (catFilter !== 'todos' && p.categoria_id !== catFilter) return false
      if (soloBajo) {
        const stock = p.stock_actual ?? 0
        const min = p.stock_minimo ?? -1
        if (!(stock <= min)) return false
      }
      if (!term) return true
      const hay = [p.nombre, p.sku].map(x => (x || '').toLowerCase()).some(s => s.includes(term))
      return hay
    })
  }, [rows, q, catFilter, soloBajo])

  const catNombre = (id: string | null) => categorias.find(c => c.id === id)?.nombre || '—'

  // ---- IMAGENES ----
  const computePublicUrl = (path: string) =>
    supabase.storage.from('productos').getPublicUrl(path).data.publicUrl

  const uploadImageIfAny = async (productId: string): Promise<string | null> => {
    if (imgFile) {
      const ext = (imgFile.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `${productId}/${Date.now()}.${ext}`
      const up = await supabase.storage.from('productos').upload(path, imgFile, { upsert: true })
      if (up.error) throw up.error
      return computePublicUrl(path)
    }
    if (imgUrlInput?.trim()) return imgUrlInput.trim()
    return null
  }

  // --- CRUD producto
  const onSaveProducto = async (data: Partial<Producto> & { id?: string }) => {
    setError(null)
    try {
      if (data.id) {
        let foto_url = data.foto_url ?? null
        const maybeUrl = await uploadImageIfAny(data.id)
        if (maybeUrl) foto_url = maybeUrl

        const { error } = await supabase.from('productos').update({
          nombre: data.nombre,
          categoria_id: data.categoria_id || null,
          precio: data.precio ?? null,
          tasa_iva: data.tasa_iva ?? null,
          costo: data.costo ?? null,
          unidad: data.unidad ?? null,
          tipo: data.tipo ?? null,
          sku: data.sku ?? null,
          activo: data.activo ?? true,
          stock_actual: data.stock_actual ?? null,
          stock_minimo: data.stock_minimo ?? null,
          foto_url,
        }).eq('id', data.id)
        if (error) throw error
      } else {
        const ins = await supabase.from('productos').insert([{
          nombre: data.nombre || '',
          categoria_id: data.categoria_id || null,
          precio: data.precio ?? 0,
          tasa_iva: data.tasa_iva ?? 21,
          costo: data.costo ?? 0,
          unidad: data.unidad ?? 'unidad',
          tipo: data.tipo ?? 'preparado',
          sku: data.sku ?? null,
          activo: data.activo ?? true,
          stock_actual: data.stock_actual ?? 0,
          stock_minimo: data.stock_minimo ?? 0,
        }]).select('id').single()
        if (ins.error) throw ins.error
        const newId = ins.data.id
        const foto_url = await uploadImageIfAny(newId)
        if (foto_url) {
          const { error: e2 } = await supabase.from('productos').update({ foto_url }).eq('id', newId)
          if (e2) throw e2
        }
      }

      setEditing(null)
      setImgFile(null); setImgUrlInput('')
      await load()
    } catch (e: any) {
      setError(e?.message || 'Error guardando producto')
    }
  }

  const onToggleActivo = async (p: Producto) => {
    const { error } = await supabase.from('productos').update({ activo: !(p.activo ?? true) }).eq('id', p.id)
    if (error) return setError(error.message)
    await load()
  }
  const onDeleteProducto = async (p: Producto) => {
  if (!confirm(`¿Eliminar "${p.nombre}"? Esta acción no se puede deshacer.`)) return
  try {
    setDeletingId(p.id)
    const { error } = await supabase.from('productos').delete().eq('id', p.id)
    if (error) {
      // 23503 = violación de FK (referencias en ventas/recetas/menú)
      // @ts-ignore
      if (error.code === '23503') {
        setError('No se puede eliminar: el producto tiene referencias (ventas/recetas/menú). Usá "Desactivar".')
      } else {
        setError(error.message)
      }
      return
    }
    await load()
  } finally {
    setDeletingId(null)
  }
}


  // --- Movimientos
  const onMoverStock = async () => {
    try {
      if (!movProducto) return
      if (movCant <= 0 && movTipo !== 'ajuste') return setError('Cantidad debe ser > 0')
      if (movTipo === 'ajuste' && movCant < 0) return setError('Ajuste no puede ser negativo')

      const { error } = await supabase.rpc('stock_mover', {
        p_producto_id: movProducto.id,
        p_tipo: movTipo,
        p_cantidad: movCant,
        p_motivo: movMotivo || null,
      })
      if (error) throw error

      setMovProducto(null); setMovCant(0); setMovMotivo('')
      await load()
    } catch (e: any) {
      setError(e?.message || 'Error moviendo stock')
    }
  }

  // --- Bulk precios
  const onBulkPrecios = async () => {
    try {
      const sobre = filtered
      if (!sobre.length) return setBulkOpen(false)
      const factor = 1 + (bulkPct / 100)
      const updates = sobre.map(p => ({
        id: p.id,
        precio: redondear((p.precio ?? 0) * factor, bulkRedondeo),
      }))
      const chunk = 200
      for (let i = 0; i < updates.length; i += chunk) {
        const slice = updates.slice(i, i + chunk)
        const { error } = await supabase.from('productos').upsert(slice, { onConflict: 'id' })
        if (error) throw error
      }
      setBulkOpen(false)
      await load()
    } catch (e: any) {
      setError(e?.message || 'Error actualizando precios')
    }
  }

  const imgPreview = imgFile ? URL.createObjectURL(imgFile) : (imgUrlInput || editing?.foto_url || '')

  return (
    <div style={{ padding: 8 }}>
      <header style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '8px 0 12px' }}>
        <h1 style={{ fontSize: 18, fontWeight: 700, marginRight: 8 }}>Stock</h1>

        <input
          placeholder="Buscar por nombre / SKU"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: '1 1 260px', minWidth: 240, padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}
        />

        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}>
          <option value="todos">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted)', fontSize: 13 }}>
          <input type="checkbox" checked={soloBajo} onChange={(e) => setSoloBajo(e.target.checked)} />
          Solo bajo stock
        </label>

        <button onClick={() => { setEditing({} as any); setImgFile(null); setImgUrlInput('') }} style={btnPrimary}>Nuevo</button>
        <button onClick={() => setBulkOpen(true)} style={btnGhost}>Precios %</button>
        <button onClick={toggleSidebar} style={btnGhost}>Pantalla completa</button>
      </header>

      {error && <p style={{ color: '#dc2626', marginBottom: 8 }}>{error}</p>}

      {loading ? (
        <p style={{ color: 'var(--muted)' }}>Cargando…</p>
      ) : (
        <div style={{ overflow: 'auto', maxHeight: 'calc(100dvh - 180px)', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--card)' }}>
          <table>
            <thead>
              <tr>
                <th>Foto</th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Stock</th>
                <th>Mín.</th>
                <th>Unidad</th>
                <th>Precio</th>
                <th>Costo</th>
                <th>IVA</th>
                <th>Margen</th>
                <th>SKU</th>
                <th>Tipo</th>
                <th>Activo</th>
                <th style={{ width: 240 }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const margen = p.precio && p.costo ? ((p.precio - p.costo) / Math.max(p.costo, 0.00001)) * 100 : null
                const bajo = (p.stock_actual ?? 0) <= (p.stock_minimo ?? -1)
                return (
                  <tr key={p.id} style={{ background: bajo ? '#fff7ed' : undefined }}>
                    <td>
                      {p.foto_url ? (
                        <img src={p.foto_url} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }} />
                      ) : <span style={{ color: 'var(--muted)' }}>—</span>}
                    </td>
                    <td>{p.nombre}</td>
                    <td>{catNombre(p.categoria_id)}</td>
                    <td>{p.stock_actual ?? 0}</td>
                    <td>{p.stock_minimo ?? 0}</td>
                    <td>{p.unidad || 'unidad'}</td>
                    <td>${currency(p.precio)}</td>
                    <td>${currency(p.costo)}</td>
                    <td>{p.tasa_iva ?? 21}%</td>
                    <td>{margen != null && isFinite(margen) ? `${margen.toFixed(0)}%` : '—'}</td>
                    <td>{p.sku || '—'}</td>
                    <td>{p.tipo || '—'}</td>
                    <td>{p.activo === false ? 'No' : 'Sí'}</td>
                    <td style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                      <button style={btnSmall} onClick={()=>setEditing(p)}>Editar</button>
                      <button style={btnSmall} onClick={()=>{ setMovProducto(p); setMovTipo('entrada'); setMovCant(0); setMovMotivo(''); }}>Stock</button>
                      <button style={btnSmall} onClick={()=>onToggleActivo(p)}>{p.activo === false ? 'Activar' : 'Desactivar'}</button>
                      <button style={btnDanger} onClick={()=>onDeleteProducto(p)} disabled={deletingId===p.id}>
                        {deletingId===p.id ? 'Eliminando…' : 'Eliminar'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Drawer Producto */}
      {editing && (
        <div style={drawerBackdrop}>
          <div style={drawerPanel}>
            <h3 style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>{editing.id ? 'Editar producto' : 'Nuevo producto'}</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {imgPreview ? (
                <img src={imgPreview} alt="" style={{ width: 160, height: 120, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }} />
              ) : null}

              <FileInput label="Foto (subir, opcional)" onChange={setImgFile} />
              <Input label="URL de imagen (opcional)" value={imgUrlInput} onChange={setImgUrlInput} />

              <Input label="Nombre" value={editing.nombre || ''} onChange={(v) => setEditing({ ...editing, nombre: v })} />
              <Select label="Categoría" value={editing.categoria_id || ''} onChange={(v) => setEditing({ ...editing, categoria_id: v || null })} options={[{ value: '', label: '(sin categoría)' }, ...categorias.map(c => ({ value: c.id, label: c.nombre }))]} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Input label="Precio" type="number" step="0.01" value={toNum(editing.precio)} onChange={(v) => setEditing({ ...editing, precio: toNum(v) })} />
                <Input label="Costo" type="number" step="0.01" value={toNum(editing.costo)} onChange={(v) => setEditing({ ...editing, costo: toNum(v) })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Input label="Stock" type="number" step="0.01" value={toNum(editing.stock_actual)} onChange={(v) => setEditing({ ...editing, stock_actual: toNum(v) })} />
                <Input label="Stock mínimo" type="number" step="0.01" value={toNum(editing.stock_minimo)} onChange={(v) => setEditing({ ...editing, stock_minimo: toNum(v) })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Input label="Unidad" value={editing.unidad || 'unidad'} onChange={(v) => setEditing({ ...editing, unidad: v })} />
                <Input label="SKU" value={editing.sku || ''} onChange={(v) => setEditing({ ...editing, sku: v })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Input label="IVA (%)" type="number" step="0.01" value={toNum(editing.tasa_iva)} onChange={(v) => setEditing({ ...editing, tasa_iva: toNum(v) })} />
                <Input label="Tipo (preparado/stockeado)" value={editing.tipo || ''} onChange={(v) => setEditing({ ...editing, tipo: v })} />
              </div>

              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={editing.activo !== false} onChange={(e) => setEditing({ ...editing, activo: e.target.checked })} />
                Activo
              </label>
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
              <button style={btnGhost} onClick={() => { setEditing(null); setImgFile(null); setImgUrlInput('') }}>Cancelar</button>
              <button style={btnPrimary} onClick={() => onSaveProducto(editing)}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Movimiento */}
      {movProducto && (
        <div style={drawerBackdrop}>
          <div style={modalPanel}>
            <h3 style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Movimiento de stock — {movProducto.nombre}</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              <Select label="Tipo" value={movTipo} onChange={(v) => setMovTipo(v as any)} options={[
                { value: 'entrada', label: 'Entrada (+)' },
                { value: 'salida', label: 'Salida (-)' },
                { value: 'ajuste', label: 'Ajuste (valor final)' },
              ]} />
              <Input label={movTipo === 'ajuste' ? 'Nuevo stock' : 'Cantidad'} type="number" step="0.01" value={movCant} onChange={(v) => setMovCant(toNum(v))} />
              <Input label="Motivo (opcional)" value={movMotivo} onChange={(v) => setMovMotivo(v)} />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
              <button style={btnGhost} onClick={() => setMovProducto(null)}>Cancelar</button>
              <button style={btnPrimary} onClick={onMoverStock}>Aplicar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bulk Precios */}
      {bulkOpen && (
        <div style={drawerBackdrop}>
          <div style={modalPanel}>
            <h3 style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Actualizar precios por %</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              <Input label="Porcentaje (ej. 12 para +12%)" type="number" step="0.01" value={bulkPct} onChange={(v) => setBulkPct(toNum(v))} />
              <Select
                label="Redondeo"
                value={String(bulkRedondeo)}
                onChange={(v) => setBulkRedondeo(Number(v) as any)}
                options={[{ value: '1', label: '$1' }, { value: '10', label: '$10' }, { value: '100', label: '$100' }]}
              />
              <p style={{ color: 'var(--muted)' }}>Se aplicará a los productos actualmente filtrados en la lista.</p>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
              <button style={btnGhost} onClick={() => setBulkOpen(false)}>Cancelar</button>
              <button style={btnPrimary} onClick={onBulkPrecios}>Actualizar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* --------- Inputs simples --------- */
function Input({ label, value, onChange, type = 'text', step }: { label: string; value: any; onChange: (v: any) => void; type?: string; step?: string }) {
  return (
    <label style={{ display: 'grid', gap: 6 }}>
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{label}</span>
      <input
        value={type === 'file' ? undefined : (value ?? '')}
        onChange={(e) => onChange(type === 'number' ? e.target.value : e.target.value)}
        type={type}
        step={step}
        style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}
      />
    </label>
  )
}

function FileInput({ label, onChange }: { label: string; onChange: (f: File | null) => void }) {
  return (
    <label style={{ display: 'grid', gap: 6 }}>
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{label}</span>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        style={{ padding: '6px 0' }}
      />
    </label>
  )
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string, label: string }[] }) {
  return (
    <label style={{ display: 'grid', gap: 6 }}>
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

const btnPrimary: React.CSSProperties = {
  padding: '8px 12px', background: 'var(--accent)', color: '#fff', border: '1px solid var(--accent)', borderRadius: 10, cursor: 'pointer'
}
const btnGhost: React.CSSProperties = {
  padding: '8px 12px', background: '#fff', color: 'var(--accent)', border: '1px solid var(--border)', borderRadius: 10, cursor: 'pointer'
}
const btnSmall: React.CSSProperties = {
  padding: '6px 10px', background: '#fff', color: 'var(--accent)', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer'
}
const drawerBackdrop: React.CSSProperties = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,.3)', display: 'grid', placeItems: 'center', zIndex: 50
}
const drawerPanel: React.CSSProperties = {
  width: 520, maxWidth: '90vw', background: '#fff', borderRadius: 16, padding: 16, boxShadow: '0 10px 30px rgba(0,0,0,.2)'
}
const btnDanger: React.CSSProperties = {
  padding:'6px 10px',
  background:'#fff',
  color:'#b91c1c',
  border:'1px solid #fecaca',
  borderRadius:8,
  cursor:'pointer'
}

const modalPanel = drawerPanel

/* --------- Utils num --------- */
const toNum = (v: any) => {
  if (typeof v === 'number') return v
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
function redondear(valor: number, base: 1 | 10 | 100) {
  if (!isFinite(valor)) return 0
  return Math.round(valor / base) * base
}
