// src/components/pos/ProductGrid.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { useCart } from './cartStore'

type Categoria = { id: string; nombre: string; orden: number | null }
type Producto = {
  id: string
  categoria_id: string | null
  nombre: string
  precio: number
  tasa_iva: number
  activo: boolean
  impresora_destino: 'BAR' | 'COCINA' | 'CAJA' | string
  tipo: 'preparado' | 'stockeado' | string
}

export default function ProductGrid({
  onAdd,
}: {
  onAdd?: (p: Producto, qty: number) => void
}) {
  const [loading, setLoading] = useState(true)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [search, setSearch] = useState('')
  const [catSel, setCatSel] = useState<string | null>(null)

  // Si NO me pasan onAdd, uso el carrito (venta directa)
  let addToCart: ((p: Producto, qty: number) => void) | null = null
  try {
    const { add } = useCart()
    addToCart = (p: Producto, qty: number) =>
      add(
        {
          producto_id: p.id,
          nombre: p.nombre,
          precio_unit: Number(p.precio || 0),
          tasa_iva: Number(p.tasa_iva || 0),
          destino: p.impresora_destino,
          tipo: p.tipo,
        },
        qty
      )
  } catch {
    // Estoy en contexto salón (sin CartProvider) y me pasaron onAdd
  }

  useEffect(() => {
    let isMounted = true
    const load = async () => {
      setLoading(true)
      const { data: cats } = await supabase
        .from('categorias')
        .select('id,nombre,orden')
        .order('orden', { ascending: true })
        .order('nombre', { ascending: true })

      const { data: prods } = await supabase
        .from('productos')
        .select('id,categoria_id,nombre,precio,tasa_iva,activo,impresora_destino,tipo')
        .eq('activo', true)
        .order('nombre', { ascending: true })

      if (isMounted) {
        setCategorias(cats || [])
        setProductos(prods || [])
        setLoading(false)
      }
    }
    load()
    return () => { isMounted = false }
  }, [])

  const filtered = useMemo(() => {
    let arr = productos
    if (catSel) arr = arr.filter(p => p.categoria_id === catSel)
    if (search) arr = arr.filter(p => p.nombre.toLowerCase().includes(search.toLowerCase()))
    return arr
  }, [productos, catSel, search])

  const addQty = (p: Producto, qty: number) => {
    if (onAdd) onAdd(p, qty)
    else if (addToCart) addToCart(p, qty)
    else alert('No hay manejador para agregar productos.')
  }

  return (
    <div>
      <div style={styles.toolbar}>
        <input
          placeholder="Buscar producto..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={styles.search}
        />
      </div>

      {loading ? (
        <div style={{ padding: 12 }}>Cargando productos…</div>
      ) : (
        <div  style={{ display: 'flex', gap: 16 }}>
          <aside style={styles.aside}>
            <strong>Categorías</strong>
            <ul style={{ listStyle: 'none', padding: 0, marginTop: 8 }}>
              <li
                onClick={() => setCatSel(null)}
                style={{ ...styles.catItem, fontWeight: !catSel ? 700 : 400, cursor: 'pointer' }}
              >
                Todas
              </li>
              {categorias.map(c => (
                <li
                  key={c.id}
                  onClick={() => setCatSel(c.id)}
                  style={{ ...styles.catItem, fontWeight: catSel === c.id ? 700 : 400, cursor: 'pointer' }}
                >
                  {c.nombre}
                </li>
              ))}
            </ul>
          </aside>
          <section style={styles.grid}>
            {filtered.map(p => (
              <div key={p.id} className='card-main-product' style={styles.card}>
                <div style={{ fontWeight: 600 }}>{p.nombre}</div>
                <div style={{ fontSize: 12, color: '#4b5563' }}>
                  IVA {Number(p.tasa_iva || 0)}% · {p.tipo?.toUpperCase()}
                </div>
                <div style={{ marginTop: 6 }}>${Number(p.precio || 0).toFixed(2)}</div>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <button style={styles.btn} onClick={() => addQty(p, 1)}>+1</button>
                  <button style={styles.btn} onClick={() => addQty(p, 5)}>+5</button>
                </div>
              </div>
            ))}
            {!filtered.length && <div style={{ padding: 12 }}>Sin resultados</div>}
          </section>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  toolbar: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 },
  search: { padding: '8px 10px', border: '1px solid #e5e7eb', borderRadius: 6, width: '100%' },
  aside: { minWidth: 180, borderRight: '1px solid #e5e7eb', paddingRight: 8 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8, width: '100%' },
  card: {
    textAlign: 'left',
    padding: 10,
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    background: '#fff',
    display: 'flex',
    flexDirection: 'column',
  },
  btn: {
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #d1d5db',
    background: '#fff',
    cursor: 'pointer',
  },
  catItem: { padding: '6px 8px', borderRadius: 6 },
}
