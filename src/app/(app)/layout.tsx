// src/app/(app)/layout.tsx
import { redirect } from 'next/navigation'
import ClientProviders from '@/components/ClientProviders'
import Sidebar from '@/components/Sidebar'
import { getSessionAndProfile } from '@/lib/session'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { session, profile } = await getSessionAndProfile() // 👈 await
  if (!session) redirect('/login')

  const rol = profile?.rol ?? 'operaciones'
  const nombre = profile?.nombre ?? (session.user.email ?? 'Usuario')

  return (
    <ClientProviders>
      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', minHeight: '100vh' }}>
        <Sidebar rol={rol} nombre={nombre} />
        <div style={{ background: '#f8fafc' }}>{children}</div>
      </div>
    </ClientProviders>
  )
}
