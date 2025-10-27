// src/app/(app)/operaciones/caja/page.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type Turno = {
  id: string
  abierto_por: string | null
  abierto_en: string
  cierre_por: string | null
  cierre_en: string | null
  caja_inicial: number | null
  caja_final: number | null
}

type Pago = {
  id: string
  orden_id: string | null
  metodo: 'efectivo'|'tarjeta'|'transferencia'|'qr'|string
  monto: number
  creado_en: string
}

export default function CajaPage() {
  const [turno, setTurno] = useState<Turno | null>(null)
  const [pagos, setPagos] = useState<Pago[]>([])
  const [resumen, setResumen] = useState<any>(null)
  const [metodo, setMetodo] = useState('todos')
  const [buscar, setBuscar] = useState('')
  const [efectivoReal, setEfectivoReal] = useState('')

  // Cargar turno abierto + pagos + resumen
  useEffect(() => {
    (async () => {
      const { data: t } = await supabase
        .from('turnos')
        .select('*')
        .is('cierre_en', null)
        .order('abierto_en', { ascending: false })
        .maybeSingle()
      setTurno(t as any)

      if (t) {
        const { data: ps } = await supabase
          .from('pagos')
          .select('id, orden_id, metodo, monto, creado_en')
          .gte('creado_en', t.abierto_en)
          .order('creado_en', { ascending: false })
        setPagos((ps ?? []) as any)

        const { data: r } = await supabase
          .from('v_turno_totales')
          .select('*')
          .eq('turno_id', t.id)
          .single()
        setResumen(r)
      } else {
        setPagos([]); setResumen(null)
      }
    })()
  }, [])

  const filtrados = useMemo(() => {
    let rows = pagos
    if (metodo !== 'todos') rows = rows.filter(r => r.metodo === metodo)
    if (buscar.trim()) {
      const s = buscar.toLowerCase()
      rows = rows.filter(r => (r.orden_id || '').toLowerCase().includes(s) || r.id.toLowerCase().includes(s))
    }
    return rows
  }, [pagos, metodo, buscar])

  const abrirTurno = async () => {
    const caja_inicial = Number(prompt('Caja inicial (efectivo):', '0') || '0')
    const res = await fetch('/api/turnos/open', { method: 'POST', body: JSON.stringify({ caja_inicial }) })
    const json = await res.json()
    if (!res.ok) return alert(json.error || 'No se pudo abrir')
    location.reload()
  }

  const cerrarTurno = async () => {
    if (!turno) return
    const caja_final = Number(efectivoReal || '0')
    const res = await fetch(`/api/turnos/${turno.id}/close`, {
      method: 'POST',
      body: JSON.stringify({ caja_final, motivo_ajuste: null })
    })
    const json = await res.json()
    if (!res.ok) return alert(json.error || 'No se pudo cerrar')
    alert(`Cerrado. Ajuste: ${json.resumen.ajuste}`)
    location.reload()
  }

  const efvoTeorico = useMemo(
    () => (resumen ? Number(resumen.efectivo_teorico || 0).toFixed(2) : '0.00'),
    [resumen]
  )

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold title-op">Caja</h1>
        {turno ? (
          <span className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700">
            Turno abierto • {new Date(turno.abierto_en).toLocaleString()}
          </span>
        ) : (
          <button className="px-3 py-1 rounded-lg border" onClick={abrirTurno}>Abrir turno</button>
        )}
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card k="Efectivo" v={resumen?.total_efectivo} />
        <Card k="Tarjeta" v={resumen?.total_tarjeta} />
        <Card k="Transferencia" v={resumen?.total_transferencia} />
        <Card k="QR" v={resumen?.total_qr} />
        <div className="border rounded-xl p-3 col-span-2 md:col-span-4">
          <div className="flex items-center justify-between">
            <div className="font-medium">Total general</div>
            <div className="text-xl font-semibold">${Number(resumen?.total_general||0).toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex gap-2">
        <select className="border rounded-lg px-2" value={metodo} onChange={(e)=>setMetodo(e.target.value)}>
          <option value="todos">Todos</option>
          <option value="efectivo">Efectivo</option>
          <option value="tarjeta">Tarjeta</option>
          <option value="transferencia">Transferencia</option>
          <option value="qr">QR</option>
        </select>
        <input className="border rounded-lg px-2 flex-1"
               placeholder="Buscar pago/orden"
               value={buscar} onChange={(e)=>setBuscar(e.target.value)} />
      </div>

      {/* Tabla */}
      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50">
            <tr>
              <th className="text-left p-2">Fecha</th>
              <th className="text-left p-2">Orden</th>
              <th className="text-left p-2">Método</th>
              <th className="text-right p-2">Monto</th>
              <th className="text-left p-2">Pago ID</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map(p => (
              <tr key={p.id} className="border-t">
                <td className="p-2">{new Date(p.creado_en).toLocaleString()}</td>
                <td className="p-2">{p.orden_id?.slice(0,6) ?? '-'}</td>
                <td className="p-2 capitalize">{p.metodo}</td>
                <td className="p-2 text-right">${Number(p.monto).toFixed(2)}</td>
                <td className="p-2">{p.id.slice(0,8)}</td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr><td colSpan={5} className="p-4 text-center text-neutral-500">Sin pagos</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cierre */}
      {turno && (
        <div className="border rounded-xl p-4 space-y-2">
          <div className="text-sm text-neutral-600">
            Caja inicial: <strong>${Number(turno.caja_inicial||0).toFixed(2)}</strong> •
            Efvo teórico: <strong>${efvoTeorico}</strong>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="text-sm text-neutral-600">Efectivo contado (real)</label>
              <input className="border rounded-lg px-2 py-1 w-full" type="number" step="0.01"
                     value={efectivoReal} onChange={(e)=>setEfectivoReal(e.target.value)} />
            </div>
            <button className="px-4 py-2 rounded-lg border" onClick={cerrarTurno}>Cerrar turno</button>
          </div>
          <p className="text-xs text-neutral-500">Se guardará <em>caja_final</em> y, si hay diferencia, queda registrado el ajuste.</p>
        </div>
      )}
    </div>
  )
}

function Card({ k, v }: { k: string; v: number }) {
  return (
    <div className="border rounded-xl p-3">
      <div className="text-xs text-neutral-500 uppercase">{k}</div>
      <div className="text-lg font-semibold">${Number(v||0).toFixed(2)}</div>
    </div>
  )
}
