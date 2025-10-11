// src/components/pos/Cart.tsx
'use client'

import { useCart } from './cartStore'

export default function Cart() {
  const {
    state: { items, descPct, descMonto },
    inc, setQty, setNota, setDescLinea, remove,
    setDescOrdenPct, setDescOrdenMonto,
    totals,
  } = useCart()

  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Carrito</h3>

      {items.length === 0 ? (
        <div style={{ fontSize: 13, color: '#6b7280' }}>Aún no agregaste productos.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map(it => {
            const base = it.cantidad * it.precio_unit
            const descLinea = Math.min(Math.max(it.descuento || 0, 0), base)
            const neto = base - descLinea
            const iva = neto * (it.tasa_iva / 100)
            const total = neto + iva

            return (
              <div key={it.producto_id} style={styles.itemRow}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{it.nombre}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>
                    ${it.precio_unit.toFixed(2)} · IVA {it.tasa_iva}% {it.destino ? `· ${it.destino}` : ''}
                  </div>

                  <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
                    <button style={styles.qtyBtn} onClick={() => inc(it.producto_id, -1)}>-</button>
                    <input
                      type="number"
                      min={1}
                      value={it.cantidad}
                      onChange={e => setQty(it.producto_id, Number(e.target.value || 1))}
                      style={styles.qtyInput}
                    />
                    <button style={styles.qtyBtn} onClick={() => inc(it.producto_id, +1)}>+</button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                    <input
                      placeholder="Nota (opcional)"
                      value={it.nota || ''}
                      onChange={e => setNota(it.producto_id, e.target.value)}
                      style={styles.textInput}
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Desc. línea $"
                      value={it.descuento ?? 0}
                      onChange={e => setDescLinea(it.producto_id, Number(e.target.value || 0))}
                      style={styles.textInput}
                    />
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Base: ${base.toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Desc.: -${descLinea.toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Neto: ${neto.toFixed(2)}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>IVA: ${iva.toFixed(2)}</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>Total: ${total.toFixed(2)}</div>
                  <button style={styles.removeBtn} onClick={() => remove(it.producto_id)}>Quitar</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div style={{ marginTop: 8, borderTop: '1px solid #e5e7eb', paddingTop: 8 }}>
        <div>Subtotal: ${totals.subtotal.toFixed(2)}</div>
        <div>IVA: ${totals.iva.toFixed(2)}</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
          <div>
            <label style={styles.label}>Desc. orden %</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={descPct}
              onChange={e => setDescOrdenPct(Number(e.target.value || 0))}
              style={styles.textInput}
            />
          </div>
          <div>
            <label style={styles.label}>Desc. orden $</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={descMonto}
              onChange={e => setDescOrdenMonto(Number(e.target.value || 0))}
              style={styles.textInput}
            />
          </div>
        </div>

        <div style={{ marginTop: 6 }}>Descuento aplicado: ${totals.descuentoOrden.toFixed(2)}</div>
        <div style={{ fontWeight: 600, fontSize: 16, marginTop: 4 }}>Total: ${totals.totalFinal.toFixed(2)}</div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  itemRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 160px',
    gap: 8,
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    padding: 8,
  },
  qtyBtn: {
    padding: '4px 8px',
    border: '1px solid #d1d5db',
    background: '#fff',
    borderRadius: 6,
    cursor: 'pointer',
  },
  qtyInput: {
    width: 70,
    padding: '6px 8px',
    border: '1px solid #e5e7eb',
    borderRadius: 6,
    textAlign: 'right' as const,
  },
  textInput: { padding: '6px 8px', border: '1px solid #e5e7eb', borderRadius: 6, width: '100%' },
  removeBtn: {
    marginTop: 6,
    padding: '4px 8px',
    border: '1px solid #ef4444',
    color: '#ef4444',
    background: '#fff',
    borderRadius: 6,
    cursor: 'pointer',
  },
  label: { fontSize: 12, color: '#6b7280' },
}
