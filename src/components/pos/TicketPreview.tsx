// src/components/pos/TicketPreview.tsx
'use client'

export default function TicketPreview({ ticket }: { ticket: any }) {
  if (!ticket) return null

  return (
    <div
      id="ticket-root"
      style={{
        display: 'none',
        fontFamily: 'monospace',
        fontSize: '12px',
        lineHeight: '1.4',
        padding: '10px',
        width: '280px',
        background: '#fff',
        color: '#000',
        position: 'absolute',
        top: 0,
        left: 0,
        zIndex: 9999,
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <strong>Lucifer Beer</strong>
        <br />
        <small>Ticket #{ticket.orden_id.slice(0, 8)}</small>
      </div>

      <hr />

      {ticket.lineas?.map((it: any, i: number) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{it.descripcion}</span>
          <span>
            {it.cantidad} × ${it.precio_unitario.toFixed(2)}
          </span>
        </div>
      ))}

      <hr />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Subtotal</span>
        <span>${ticket.neto.toFixed(2)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>IVA</span>
        <span>${ticket.iva.toFixed(2)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Descuento</span>
        <span>-${ticket.descuento_orden.toFixed(2)}</span>
      </div>

      <hr />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
        <span>Total</span>
        <span>${ticket.total.toFixed(2)}</span>
      </div>

      <hr />
      <div style={{ textAlign: 'center' }}>¡Gracias por su compra!</div>
    </div>
  
)
}


