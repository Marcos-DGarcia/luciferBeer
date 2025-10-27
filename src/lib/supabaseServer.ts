// src/lib/supabaseServer.ts
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export function createClient() {
  const getCookies = async () => await cookies() // Next 15: cookies() es async
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        async get(name: string) {
          const store = await getCookies()
          return store.get(name)?.value
        },
        async set(name: string, value: string, options: any) {
          const store = await getCookies()
          store.set(name, value, options)
        },
        async remove(name: string, options: any) {
          const store = await getCookies()
          // en Next 15 remove no existe; set con expirado = borrar
          store.set(name, '', { ...options, expires: new Date(0) })
        },
      },
    }
  )
}
