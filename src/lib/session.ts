// src/lib/session.ts
import { cookies } from 'next/headers'
import { createServerClient, type CookieOptions } from '@supabase/ssr'

/**
 * Cliente SSR de Supabase para Next 15.
 * Nota: cookies() es async, por eso las ops de cookies también.
 */
export async function createSupabaseServer() {
  const jar = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string): string | undefined {
          return jar.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions): void {
          try {
            // en Next 15 se usa set() para escribir/actualizar
            ;(jar as any).set?.(name, value, options)
          } catch {/* noop */}
        },
        remove(name: string, options: CookieOptions): void {
          try {
            // no hay remove: se hace set con expiración pasada
            ;(jar as any).set?.(name, '', { ...options, maxAge: 0 })
          } catch {/* noop */}
        },
      },
    }
  )
}

/** === Helper que esperan tus rutas === */
export async function getSessionServer() {
  const supabase = await createSupabaseServer()
  const { data: { session } } = await supabase.auth.getSession()
  return { supabase, session, user: session?.user ?? null }
}

/** Opcional: si además necesitás el perfil */
export async function getSessionAndProfile() {
  const { supabase, session, user } = await getSessionServer()
  if (!user) return { supabase, session: null as any, profile: null as any }

  const { data: profile } = await supabase
    .from('profiles')
    .select('nombre, rol')
    .eq('user_id', user.id)
    .maybeSingle()

  return { supabase, session, user, profile }
}
