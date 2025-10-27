'use client'
import Link from 'next/link'
import Image from 'next/image'
import logo from '@/assets/logo-lucifer-beer.png'
import { usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'

export default function Sidebar({ rol, nombre }: { rol: string; nombre: string }) {
  const pathname = usePathname()

  const base = [
    { href: '/operaciones', label: 'Operaciones', roles: ['operaciones','admin'] },
    { href: '/ventas',      label: 'Ventas',      roles: ['operaciones','admin'] },
    { href: '/mesas',       label: 'Mesas',       roles: ['operaciones','admin'] },
    { href: '/stocks',      label: 'Stock',       roles: ['operaciones','admin'] },
    { href: '/menu',        label: 'Menú',        roles: ['operaciones','admin'] },
    { href: '/indicadores', label: 'Indicadores', roles: ['indicadores','admin','operaciones'] },
  ]
  const items = base.filter(i => i.roles.includes(rol))

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + '/')

  const logout = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const NavItem = ({ href, label }: { href: string; label: string }) => (
    <Link
      href={href}
      style={{
        display: 'block',
        padding: '10px 12px',
        borderRadius: 10,
        textDecoration: 'none',
        color: isActive(href) ? '#0f172a' : '#334155',
        background: isActive(href) ? '#e2e8f0' : 'transparent',
      }}
    >
      {label}
    </Link>
  )

  return (
    <aside className='side-navbar' style={{ background: '#fff', borderRight: '1px solid #e2e8f0', padding: 16 }}>
      <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
        <div style={{ paddingBottom: '25px'}}>
          <Image
            src={logo}
            alt="Lucifer Beer"
            width={180}
            height={125}
            style={{ display: 'block', textAlign: 'center', margin: '0 auto' }}
            priority={true} 
          />
        <div className='logo-text'>Lucifer Beer</div>
        </div>
        <div style={{ fontSize: 12, color: '#64748b' }}>Hola, {nombre}</div>
      </div>
      <nav style={{ display: 'grid', gap: 6 }}>
        {items.map(i => <NavItem key={i.href} {...i} />)}
      </nav>
      <div style={{ marginTop: 16, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
        <button
          onClick={logout}
          style={{
            width: '100%',
            padding: 10,
            borderRadius: 10,
            background: '#ef4444',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Salir
        </button>
      </div>
    </aside>
  )
}
