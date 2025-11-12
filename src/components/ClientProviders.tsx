'use client'
import { CartProvider } from '@/components/pos/cartStore'

export default function ClientProviders({ children }: { children: React.ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}
