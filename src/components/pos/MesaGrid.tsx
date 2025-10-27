'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type Mesa = { id: string; numero: number; nombre: string | null; estado: string }

export default function MesaGrid() {
  const [mesas, setMesas] = useState<Mesa[]>([])
  const [loading, setLoading] = useState(true)
  const [closingMesa, setClosingMesa] = useState<Mesa | null>(null)
  const [saving, setSaving] = useState(false)

  const loadMesas = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('mesas')
      .select('id,numero,nombre,estado')
      .order('numero', { ascending: true })
    if (error) console.error('Error cargando mesas:', error)
    setMesas(data || [])
    setLoading(false)
  }

  useEffect(() => {
    let mounted = true
    loadMesas()
    return () => { mounted = false }
  }, [])

  const cerrarMesa = async (mesa: Mesa) => {
    if (!mesa) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('mesas')
        .update({ estado: 'libre' })
        .eq('id', mesa.id)
      if (error) throw new Error(error.message)
      alert(`Mesa ${mesa.numero} cerrada correctamente`)
      setClosingMesa(null)
      await loadMesas()
    } catch (err: any) {
      alert(err.message || 'Error al cerrar mesa')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div style={{ padding: 12 }}>Cargando mesas…</div>

  return (
    <>
      <div  style={styles.grid}>
        {mesas.map(m => (
          <div key={m.id} className='main-mesa-card' style={styles.card}>
            <Link href={`/mesas/${m.id}`} style={styles.linkArea}>
              <div style={{ fontWeight: 700 }}>Mesa {m.numero}</div>
              <div style={{ fontSize: 12, color: '#4b5563' }}>{m.nombre || 'Sin nombre'}</div>
              <div style={{ marginTop: 6 }}>
                <EstadoPill estado={m.estado} />
              </div>
            </Link>

            {/* Botón cerrar mesa solo si está ocupada */}
            {m.estado === 'ocupada' && (
              <button
                style={styles.btnDanger}
                onClick={() => setClosingMesa(m)}
                disabled={saving}
              >
                Cerrar mesa
              </button>
            )}
          </div>
        ))}
        {!mesas.length && <div style={{ padding: 12 }}>No hay mesas cargadas</div>}
      </div>

      {/* Modal de confirmación */}
      {closingMesa && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalBox}>
            <h3>¿Cerrar mesa {closingMesa.numero}?</h3>
            <p style={{ marginBottom: 12 }}>
              Esto liberará la mesa sin cobrar ninguna orden.  
              ¿Estás seguro de continuar?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button style={styles.btn} onClick={() => setClosingMesa(null)}>Cancelar</button>
              <button
                style={styles.btnDanger}
                onClick={() => cerrarMesa(closingMesa)}
                disabled={saving}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function EstadoPill({ estado }: { estado: string }) {
  const color =
    estado === 'libre' ? '#10b981' :
    estado === 'ocupada' ? '#ef4444' :
    estado === 'cerrando' ? '#f59e0b' :
    '#6b7280'
  return (
    <span style={{
      padding: '2px 8px',
      borderRadius: 999,
      background: color,
      color: '#fff',
      fontSize: 12
    }}>
      {estado}
    </span>
  )
}

const styles: Record<string, React.CSSProperties> = {
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: 10
  },
  card: {
    textDecoration: 'none',
    color: 'inherit',
    padding: 12,
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    background: '#fff',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: 120
  },
  linkArea: {
    textDecoration: 'none',
    color: 'inherit',
    flexGrow: 1
  },
  btn: {
    padding: '6px 10px',
    borderRadius: 8,
    background: '#fff',
    color: '#111827',
    border: '1px solid #d1d5db',
    cursor: 'pointer'
  },
  btnDanger: {
    padding: '6px 10px',
    borderRadius: 8,
    background: '#b91c1c',
    color: '#fff',
    border: '1px solid #b91c1c',
    cursor: 'pointer',
    fontWeight: 700,
    marginTop: 8
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999
  },
  modalBox: {
    background: '#fff',
    padding: 20,
    borderRadius: 10,
    minWidth: 280,
    maxWidth: 400,
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
  }
}
