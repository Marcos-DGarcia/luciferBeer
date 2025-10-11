'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const r = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      // Sincroniza cookies en el servidor (Next 15: para que tu layout protegido “vea” la sesión)
      await fetch('/auth/callback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ event: 'SIGNED_IN', session: data.session }),
      })

      // Redirige por rol
      const { data: perfil } = await supabase.from('profiles').select('rol').single()
      const rol = perfil?.rol || 'operaciones'
      r.replace(rol === 'admin' || rol === 'indicadores' ? '/indicadores' : '/operaciones')
    } catch (err: any) {
      const msg = /invalid login/i.test(err?.message)
        ? 'Email o contraseña incorrectos'
        : err?.message || 'Error al iniciar sesión'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#f8fafc' }}>
      <form onSubmit={signIn} style={{ width: 360, background: '#fff', padding: 24, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,.06)' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Ingresar</h1>
        <p style={{ color: '#64748b', marginBottom: 12 }}>luciferBeer POS</p>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          required
          style={{ width: '100%', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, marginBottom: 8 }}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          autoComplete="current-password"
          required
          style={{ width: '100%', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, marginBottom: 8 }}
        />

        {error && <p style={{ color: '#dc2626', fontSize: 12, margin: '6px 0' }}>{error}</p>}

        <button
          disabled={loading || !email || !password}
          style={{ width: '100%', padding: 10, background: '#111827', color: '#fff', borderRadius: 10, border: 'none', cursor: 'pointer' }}
        >
          {loading ? 'Ingresando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
