import { redirect } from 'next/navigation'
import { getSessionAndProfile } from '@/lib/session'

export default async function Home() {
  const { session, profile } = await getSessionAndProfile()
  if (!session) redirect('/login')

  const rol = profile?.rol || 'operaciones'
  if (rol === 'indicadores' || rol === 'admin') redirect('/indicadores')
  redirect('/operaciones')
}