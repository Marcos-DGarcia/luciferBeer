// src/utils/print.ts
'use client'

import { POS_CONFIG } from '@/config/pos'
import { ensureQZ, printRaw } from '@/lib/qz' // si después usás QZ Tray
import { ticketToEscPos } from '@/utils/escpos' // builder desde JSON a ESC/POS

let printingLock = false

/**
 * Genera el ticket (pide al backend el JSON) e imprime
 * según el modo elegido en POS_CONFIG.
 */
export async function issueTicketAndPrint(
  ordenId: string,
  setLastTicket?: (t: any) => void
) {
  if (printingLock) return
  printingLock = true
  try {
    // 1) Generar/actualizar ticket en el backend
    const res = await fetch(`/api/tickets/${ordenId}`, { method: 'POST' })
    const ticket = await res.json()
    if (!res.ok) throw new Error(ticket?.error || 'No se pudo generar el ticket')

    // Guardamos en estado si se pasa el setter (para renderizar TicketPreview)
    setLastTicket?.(ticket)

    // 2) Imprimir según el modo configurado
    if (POS_CONFIG.printMode === 'browser') {
      // Delay para asegurar render antes de print()
      await new Promise((r) => setTimeout(r, 500))
      window.print()
    } else if (POS_CONFIG.printMode === 'qz') {
      await ensureQZ()
      const bytes = ticketToEscPos(ticket)
      await printRaw({
        printerName: POS_CONFIG.qz.printerName,
        data: bytes,
      })
    }

    return ticket
  } finally {
    printingLock = false
  }
}
