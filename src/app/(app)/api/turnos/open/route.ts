// src/app/api/turnos/open/route.ts
import { NextResponse } from 'next/server'
import { getSessionServer } from '@/lib/session'
import { createClient } from '@/lib/supabaseServer'

export async function POST(req: Request) {
  const { user } = await getSessionServer()
  if (!user) return NextResponse.json({ error: 'Auth requerida' }, { status: 401 })
  const { caja_inicial = 0 } = await req.json().catch(() => ({ caja_inicial: 0 }))
  const supabase = createClient()

  // ¿Ya hay turno abierto de este usuario?
  const { data: abierto } = await supabase
    .from('turnos')
    .select('id')
    .is('cierre_en', null)
    .eq('abierto_por', user.id)
    .maybeSingle()
  if (abierto) return NextResponse.json({ error: 'Ya tenés un turno abierto' }, { status: 400 })

  const { data, error } = await supabase
    .from('turnos')
    .insert([{ abierto_por: user.id, caja_inicial }])
    .select()
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json(data)
}
