// src/lib/session.ts
import { cookies } from 'next/headers'
import { createServerClient, type CookieOptions } from '@supabase/ssr'

/**
 * Crea un cliente SSR de Supabase (Next 15): cookies() es async.
 */
export async function createSupabaseServer() {
  const cookieStore = await cookies() // 👈 Next 15: async

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string): string | undefined {
          const v = cookieStore.get(name)?.value
          return v
        },
        set(name: string, value: string, options: CookieOptions): void {
          try {
            ;(cookieStore as any).set?.(name, value, options)
          } catch {
            /* noop en RSC */
          }
        },
        remove(name: string, options: CookieOptions): void {
          try {
            ;(cookieStore as any).set?.(name, '', { ...options, maxAge: 0 })
          } catch {
            /* noop en RSC */
          }
        },
      },
    }
  )
}

export async function getSession() {
  const supabase = await createSupabaseServer()
  const { data } = await supabase.auth.getSession()
  return { supabase, session: data.session }
}

export async function getSessionAndProfile() {
  const { supabase, session } = await getSession()
  if (!session) return { supabase, session: null as any, profile: null as any }

  const { data: profile } = await supabase
    .from('profiles')
    .select('nombre, rol')
    .eq('user_id', session.user.id)
    .maybeSingle()

  return { supabase, session, profile }
}
