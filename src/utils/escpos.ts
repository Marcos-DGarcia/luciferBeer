// src/utils/escpos.ts

/**
 * Convierte un JSON de ticket a bytes ESC/POS para impresión térmica.
 * Compatible con impresoras 80mm (Epson TM-T20, Hasar, XPrinter, etc.).
 */

export function ticketToEscPos(ticket: any): Uint8Array {
  const ESC = 0x1b
  const GS = 0x1d
  const bytes: number[] = []
  const enc = new TextEncoder()

  const push = (...arr: number[]) => bytes.push(...arr)
  const txt = (s: string) => push(...enc.encode(s))

  // 🔹 Inicialización
  push(ESC, 0x40) // Reset printer

  // 🔹 Encabezado centrado
  push(ESC, 0x61, 0x01) // Center alignment
  txt('LUCIFER BEER\n')
  txt('CUIT 00-00000000-0\n')
  txt('Av. Siempreviva 742\n')
  txt('-----------------------------\n')

  // 🔹 Info de la orden
  txt(`Orden ${ticket?.orden_id?.slice(0, 6) ?? 'XXXXXX'}  ${new Date().toLocaleString()}\n`)
  if (ticket?.mesa_id) txt(`Mesa: ${ticket.mesa_id}\n`)
  if (ticket?.mozo) txt(`Mozo: ${ticket.mozo}\n`)
  push(ESC, 0x61, 0x00) // Left alignment
  txt('-----------------------------\n')

  // 🔹 Líneas de detalle
  for (const l of ticket?.lineas ?? []) {
    const desc = (l.descripcion || '').slice(0, 28)
    const qty = l.cantidad ?? 1
    const pu = Number(l.precio_unitario || 0).toFixed(2)
    const total = Number(l.total || qty * pu).toFixed(2)

    txt(`${desc}\n`)
    txt(`${qty} x $${pu}           $${total}\n`)
  }

  txt('-----------------------------\n')

  // 🔹 Totales
  txt(`Bruto:             $${n2(ticket?.bruto)}\n`)
  if (ticket?.descuentos_linea > 0) txt(`Desc líneas:       -$${n2(ticket.descuentos_linea)}\n`)
  if (ticket?.descuento_orden > 0) txt(`Desc orden:        -$${n2(ticket.descuento_orden)}\n`)
  txt(`Neto:              $${n2(ticket?.neto)}\n`)
  txt(`IVA:               $${n2(ticket?.iva)}\n`)
  txt(`TOTAL:             $${n2(ticket?.total)}\n`)

  txt('\nGracias por su compra!\n\n')

  // 🔹 Avance + corte parcial
  push(0x0a, 0x0a, 0x0a)
  push(GS, 0x56, 0x42, 0x00) // Partial cut

  // 🔹 (Opcional) Abrir cajonera antes del corte
  // push(27, 112, 0, 50, 250)

  return new Uint8Array(bytes)
}

function n2(v: any) {
  const n = Number(v || 0)
  return n.toFixed(2)
}
