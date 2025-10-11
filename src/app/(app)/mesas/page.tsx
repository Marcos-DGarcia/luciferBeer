// src/app/(app)/mesas/page.tsx
import { redirect } from 'next/navigation'
import { getSessionAndProfile } from '@/lib/session'
import MesaGrid from '@/components/pos/MesaGrid'
import FullscreenButton from '@/components/pos/fullscreenButton'

export default async function MesasPage() {
  const { session } = await getSessionAndProfile()
  if (!session) redirect('/login')

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Mesas</h1>
        <div style={styles.headerActions}>
          <FullscreenButton />
        </div>
      </header>
      <MesaGrid />
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { padding: 16 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { margin: 0, fontSize: 22 },
  headerActions: { display: 'flex', gap: 8 },
}
