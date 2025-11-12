import { createSupabaseServer } from '@/lib/session'

export default async function Indicadores() {
  const supabase = await createSupabaseServer()
  const { data: ventas } = await supabase.from('v_ventas_diarias').select('*').order('dia', { ascending: false }).limit(14)
  const { data: top } = await supabase.from('v_top_productos').select('*').limit(10)
  return (
    <div style={{ display:'grid', gap:12 }}>
      <h1 style={{ fontSize:22, fontWeight:700 }}>Indicadores</h1>
      <div style={{ background:'#fff', padding:12, borderRadius:12 }}>
        <h2>Ventas (últimos días)</h2>
        <pre>{JSON.stringify(ventas, null, 2)}</pre>
      </div>
      <div style={{ background:'#fff', padding:12, borderRadius:12 }}>
        <h2>Top productos</h2>
        <pre>{JSON.stringify(top, null, 2)}</pre>
      </div>
    </div>
  )
}