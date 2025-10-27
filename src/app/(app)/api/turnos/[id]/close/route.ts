// src/app/api/turnos/[id]/close/route.ts
import { NextResponse } from 'next/server'
import { getSessionServer } from '@/lib/session'
import { createClient } from '@/lib/supabaseServer'

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { user } = await getSessionServer()
  if (!user) return NextResponse.json({ error: 'Auth requerida' }, { status: 401 })
  const { caja_final = 0, motivo_ajuste = null } = await req.json().catch(()=>({}))
  const supabase = createClient()
  const turnoId = params.id

  // Traer turno
  const { data: t, error: et } = await supabase
    .from('turnos')
    .select('*')
    .eq('id', turnoId)
    .single()
  if (et || !t) return NextResponse.json({ error: et?.message || 'Turno no existe' }, { status: 404 })
  if (t.cierre_en) return NextResponse.json({ error: 'Turno ya cerrado' }, { status: 400 })

  // Totales del turno desde la vista
  const { data: tot, error: ev } = await supabase
    .from('v_turno_totales')
    .select('*')
    .eq('turno_id', turnoId)
    .single()
  if (ev) return NextResponse.json({ error: ev.message }, { status: 400 })

  const efectivo_teorico = Number(tot?.efectivo_teorico ?? (t.caja_inicial || 0))
  const cajaFinalReal = Number(caja_final || 0)
  const ajuste = Number((cajaFinalReal - efectivo_teorico).toFixed(2))

  // Cerrar turno
  const { data: cerrado, error: ec } = await supabase
    .from('turnos')
    .update({
      cierre_por: user.id,
      cierre_en: new Date().toISOString(),
      caja_final: cajaFinalReal
    })
    .eq('id', turnoId)
    .select()
    .single()
  if (ec) return NextResponse.json({ error: ec.message }, { status: 400 })

  // Registrar ajuste (solo si distinto de 0)
  if (ajuste !== 0) {
    await supabase.from('turno_ajustes').insert([{
      turno_id: turnoId,
      monto: ajuste,
      motivo: motivo_ajuste,
      creado_por: user.id
    }])
  }

  return NextResponse.json({
    turno: cerrado,
    resumen: {
      total_general: Number(tot?.total_general || 0),
      efectivo: Number(tot?.total_efectivo || 0),
      tarjeta: Number(tot?.total_tarjeta || 0),
      transferencia: Number(tot?.total_transferencia || 0),
      qr: Number(tot?.total_qr || 0),
      efectivo_teorico,
      caja_final_real: cajaFinalReal,
      ajuste
    }
  })
}
