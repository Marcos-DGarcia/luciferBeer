import { createSupabaseServer } from '@/lib/session'

export default async function MenuPage() {
  const supabase = await createSupabaseServer()
  const { data: categorias } = await supabase.from('categorias').select('*').order('orden')
  const { data: productos } = await supabase.from('productos').select('*').order('nombre')
  return (
    <div style={{ display:'grid', gap:12 }}>
      <h1 style={{ fontSize:22, fontWeight:700 }}>Menú</h1>
      <pre style={{ background:'#fff', padding:12, borderRadius:12 }}>{JSON.stringify({ categorias, productos }, null, 2)}</pre>
    </div>
  )
}