// src/app/(app)/ventas/page.tsx
import { redirect } from 'next/navigation'
import { getSessionAndProfile } from '@/lib/session'
import ProductGrid from '@/components/pos/ProductGrid'
import Cart from '@/components/pos/Cart'
import CheckoutDialog from '@/components/pos/CheckoutDialog'
import FullscreenButton from '@/components/pos/fullscreenButton'

export default async function VentasPage() {
  const { session } = await getSessionAndProfile()
  if (!session) redirect('/login')

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Venta directa (POS)</h1>
        <div style={styles.headerActions}>
          <FullscreenButton />
        </div>
      </header>

      <section style={styles.body}>
        <div style={styles.leftCol}>
          <ProductGrid />
        </div>
        <div style={styles.rightCol}>
          <Cart />
          <div style={{ marginTop: 12 }}>
            <CheckoutDialog />
          </div>
        </div>
      </section>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { padding: 16 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { margin: 0, fontSize: 22 },
  headerActions: { display: 'flex', gap: 8 },
  body: { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, minHeight: '70vh' },
  leftCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, overflow: 'auto' },
  rightCol: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, minHeight: 300 },
}
