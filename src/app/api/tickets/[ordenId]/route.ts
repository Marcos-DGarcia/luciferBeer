// src/app/api/tickets/[ordenId]/route.ts
import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type OrdenRow = {
  id: string
  mesa_id: string | null
  descuento_monto: number | null
  descuento_pct: number | null
  monto_total: number | null // si lo traés pre-calculado en DB
}

type ItemRow = {
  nombre: string
  cantidad: number
  precio_unit: number
  tasa_iva: number | null
  descuento: number | null // descuento a nivel línea (monto)
}

const N = (v: any, d = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : d
}
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ordenId: string }> }
) {
  try {
    const { ordenId } = await params
    const supabase = await createSupabaseServer()

    // 1) Traer orden
    const { data: orden, error: oErr } = await supabase
      .from('ordenes')
      .select('id, mesa_id, descuento_monto, descuento_pct, monto_total')
      .eq('id', ordenId)
      .maybeSingle<OrdenRow>()

    if (oErr || !orden) {
      console.error('Orden error:', oErr)
      return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 })
    }

    // 2) Traer ítems
    const { data: items, error: iErr } = await supabase
      .from('orden_items')
      .select('nombre, cantidad, precio_unit, tasa_iva, descuento')
      .eq('orden_id', ordenId)

    if (iErr) {
      console.error('Items error:', iErr)
      return NextResponse.json({ error: 'Error obteniendo ítems' }, { status: 500 })
    }

    const rows: ItemRow[] = (items ?? []) as any[]

    // 3) Calcular líneas con IVA por ítem
    const lineas = rows.map((it) => {
      const qty = N(it.cantidad, 0)
      const pu  = N(it.precio_unit, 0)
      const base = qty * pu
      const descLinea = N(it.descuento, 0) // monto
      const netoLinea = Math.max(0, base - descLinea)

      // IVA: usa tasa del ítem, fallback 21
      const ivaPct = N(it.tasa_iva, 21)
      const ivaLinea = netoLinea * (ivaPct / 100)
      const totalLinea = netoLinea + ivaLinea

      return {
        descripcion: it.nombre,
        cantidad: qty,
        precio_unitario: pu,
        bruto: r2(base),
        descuento: r2(descLinea),
        neto: r2(netoLinea),
        iva_pct: ivaPct,
        iva: r2(ivaLinea),
        total: r2(totalLinea),
      }
    })

    // 4) Totales
    const bruto = r2(lineas.reduce((a, l) => a + l.bruto, 0))
    const descuentos_linea = r2(lineas.reduce((a, l) => a + l.descuento, 0))

    const netoSinOrden = Math.max(0, bruto - descuentos_linea)
    const descOrdenMonto = N(orden.descuento_monto, 0)
    const descOrdenPct = N(orden.descuento_pct, 0) / 100
    const descuento_orden = r2(netoSinOrden * descOrdenPct + descOrdenMonto)

    const neto = r2(Math.max(0, netoSinOrden - descuento_orden))

    // Si los ítems ya tenían IVA por línea, los recomputo proporcionalmente
    // sobre el neto final (por simpleza usamos la suma de IVAs de línea)
    const iva = r2(lineas.reduce((a, l) => a + l.iva, 0))

    // Si DB ya trae monto_total, úsalo; si no, neto+iva
    const total = r2(N(orden.monto_total, NaN))
    const totalFinal = Number.isFinite(total) ? total : r2(neto + iva)

    const ticket = {
      orden_id: orden.id,
      mesa_id: orden.mesa_id,
      lineas,
      bruto,
      descuentos_linea,
      descuento_orden,
      neto,
      iva,
      total: totalFinal,
    }

    return NextResponse.json(ticket)
  } catch (err: any) {
    console.error('Ticket API error:', err)
    return NextResponse.json({ error: err.message ?? String(err) }, { status: 500 })
  }
}
