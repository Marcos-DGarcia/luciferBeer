// src/app/layout.tsx  ← ROOT layout (obligatorio)
import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'LuciFer Beer',
  description: 'Bienvenido',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  )
}
