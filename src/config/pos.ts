// src/config/pos.ts
export type PrintMode = 'browser' | 'qz'

export const POS_CONFIG = {
  printMode: 'browser' as PrintMode, // 'browser' o 'qz'
  qz: {
    printerName: 'EPSON TM-T20III Receipt', // nombre exacto en Windows
  },
}

// 🔸 Por ahora mantenelo en 'browser' hasta que configuremos QZ o el ticket-server.
// 🔸 Después, cuando implementemos la parte física, lo cambiás a 'qz'.