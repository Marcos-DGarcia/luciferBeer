// src/components/pos/MesaGrid.tsx
'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type Mesa = { id: string; numero: number; nombre: string | null; estado: string }

export default function MesaGrid() {
  const [mesas, setMesas] = useState<Mesa[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      const { data } = await supabase.from('mesas').select('id,numero,nombre,estado').order('numero', { ascending: true })
      if (mounted) {
        setMesas(data || [])
        setLoading(false)
      }
    }
    load()
    return () => {
      mounted = false
    }
  }, [])

  if (loading) return <div style={{ padding: 12 }}>Cargando mesas…</div>

  return (
    <div style={styles.grid}>
      {mesas.map(m => (
        <Link key={m.id} href={`/mesas/${m.id}`} style={styles.card}>
          <div style={{ fontWeight: 700 }}>Mesa {m.numero}</div>
          <div style={{ fontSize: 12, color: '#4b5563' }}>{m.nombre || 'Sin nombre'}</div>
          <div style={{ marginTop: 6 }}>
            <EstadoPill estado={m.estado} />
          </div>
        </Link>
      ))}
      {!mesas.length && <div style={{ padding: 12 }}>No hay mesas cargadas</div>}
    </div>
  )
}

function EstadoPill({ estado }: { estado: string }) {
  const color =
    estado === 'libre' ? '#10b981' :
    estado === 'ocupada' ? '#ef4444' :
    estado === 'cerrando' ? '#f59e0b' :
    '#6b7280'
  return (
    <span style={{ padding: '2px 8px', borderRadius: 999, background: color, color: '#fff', fontSize: 12 }}>
      {estado}
    </span>
  )
}

const styles: Record<string, React.CSSProperties> = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 },
  card: {
    textDecoration: 'none',
    color: 'inherit',
    padding: 12,
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    background: '#fff',
    display: 'flex',
    flexDirection: 'column',
  },
}
