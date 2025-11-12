// src/app/(app)/mesas/[id]/page.tsx
import { redirect, notFound } from 'next/navigation'
import { getSessionAndProfile } from '@/lib/session'
import MesaDetail from '@/components/pos/MesaDetail'
import FullscreenButton from '@/components/pos/fullscreenButton' // tu import en minúscula

type Params = { id?: string }

export default async function MesaDetailPage({ params }: { params: Params }) {
  const { session } = await getSessionAndProfile()
  if (!session) redirect('/login')

  const rawId = params?.id
  if (!rawId) return notFound()

  // por si el id viniera encodeado
  const id = decodeURIComponent(rawId)

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Mesa / Orden</h1>
        <div style={styles.headerActions}>
          <FullscreenButton />
        </div>
      </header>

      <MesaDetail mesaId={id} />
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { padding: 16 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { margin: 0, fontSize: 22 },
  headerActions: { display: 'flex', gap: 8 },
}
