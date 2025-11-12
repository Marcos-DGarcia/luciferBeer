// src/components/pos/cartStore.tsx
'use client'

import React, { createContext, useContext, useMemo, useReducer } from 'react'

export type CartItem = {
  producto_id: string
  nombre: string
  precio_unit: number
  tasa_iva: number // % (ej: 21)
  cantidad: number
  nota?: string
  descuento?: number // monto absoluto por línea
  destino?: 'BAR' | 'COCINA' | 'CAJA' | string
  tipo?: 'preparado' | 'stockeado' | string
}

type CartState = {
  items: CartItem[]
  descPct: number   // descuento a nivel orden (%)
  descMonto: number // descuento a nivel orden ($)
}

type Action =
  | { type: 'ADD'; item: Omit<CartItem, 'cantidad'>; qty?: number }
  | { type: 'INC'; producto_id: string; delta?: number }
  | { type: 'SET_QTY'; producto_id: string; qty: number }
  | { type: 'SET_NOTA'; producto_id: string; nota: string }
  | { type: 'SET_DESC_LINEA'; producto_id: string; descuento: number }
  | { type: 'REMOVE'; producto_id: string }
  | { type: 'CLEAR' }
  | { type: 'SET_DESC_ORDEN_PCT'; value: number }
  | { type: 'SET_DESC_ORDEN_MONTO'; value: number }

const initial: CartState = { items: [], descPct: 0, descMonto: 0 }

function reducer(state: CartState, action: Action): CartState {
  switch (action.type) {
    case 'ADD': {
      const qty = action.qty ?? 1
      const idx = state.items.findIndex(i => i.producto_id === action.item.producto_id)
      if (idx >= 0) {
        const next = [...state.items]
        next[idx] = { ...next[idx], cantidad: next[idx].cantidad + qty }
        return { ...state, items: next }
      }
      return { ...state, items: [...state.items, { ...action.item, cantidad: qty, descuento: 0 }] }
    }
    case 'INC': {
      const delta = action.delta ?? 1
      const next = state.items.map(i => (i.producto_id === action.producto_id ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i))
      return { ...state, items: next }
    }
    case 'SET_QTY': {
      const next = state.items.map(i => (i.producto_id === action.producto_id ? { ...i, cantidad: Math.max(1, action.qty) } : i))
      return { ...state, items: next }
    }
    case 'SET_NOTA': {
      const next = state.items.map(i => (i.producto_id === action.producto_id ? { ...i, nota: action.nota } : i))
      return { ...state, items: next }
    }
    case 'SET_DESC_LINEA': {
      const next = state.items.map(i => (i.producto_id === action.producto_id ? { ...i, descuento: Math.max(0, action.descuento) } : i))
      return { ...state, items: next }
    }
    case 'REMOVE': {
      return { ...state, items: state.items.filter(i => i.producto_id !== action.producto_id) }
    }
    case 'CLEAR':
      return { ...initial }
    case 'SET_DESC_ORDEN_PCT':
      return { ...state, descPct: Math.max(0, action.value) }
    case 'SET_DESC_ORDEN_MONTO':
      return { ...state, descMonto: Math.max(0, action.value) }
    default:
      return state
  }
}

const CartCtx = createContext<{
  state: CartState
  add: (item: Omit<CartItem, 'cantidad'>, qty?: number) => void
  inc: (producto_id: string, delta?: number) => void
  setQty: (producto_id: string, qty: number) => void
  setNota: (producto_id: string, nota: string) => void
  setDescLinea: (producto_id: string, descuento: number) => void
  remove: (producto_id: string) => void
  clear: () => void
  setDescOrdenPct: (v: number) => void
  setDescOrdenMonto: (v: number) => void
  totals: {
    subtotal: number
    iva: number
    totalItems: number
    descuentoOrden: number
    totalFinal: number
  }
} | null>(null)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial)

  const totals = useMemo(() => {
    const clamp = (n: number) => Math.round(n * 100) / 100
    let subtotal = 0
    let iva = 0
    for (const it of state.items) {
      const base = it.cantidad * it.precio_unit
      const descLinea = Math.min(Math.max(it.descuento || 0, 0), base)
      const neto = base - descLinea
      subtotal += neto
      iva += neto * (it.tasa_iva / 100)
    }
    subtotal = clamp(subtotal)
    iva = clamp(iva)
    const totalItems = clamp(subtotal + iva)
    const descuentoOrden = clamp((totalItems * (state.descPct / 100)) + state.descMonto)
    const totalFinal = clamp(Math.max(0, totalItems - descuentoOrden))
    return { subtotal, iva, totalItems, descuentoOrden, totalFinal }
  }, [state.items, state.descPct, state.descMonto])

  const value = {
    state,
    add: (item: Omit<CartItem, 'cantidad'>, qty?: number) => dispatch({ type: 'ADD', item, qty }),
    inc: (producto_id: string, delta?: number) => dispatch({ type: 'INC', producto_id, delta }),
    setQty: (producto_id: string, qty: number) => dispatch({ type: 'SET_QTY', producto_id, qty }),
    setNota: (producto_id: string, nota: string) => dispatch({ type: 'SET_NOTA', producto_id, nota }),
    setDescLinea: (producto_id: string, descuento: number) => dispatch({ type: 'SET_DESC_LINEA', producto_id, descuento }),
    remove: (producto_id: string) => dispatch({ type: 'REMOVE', producto_id }),
    clear: () => dispatch({ type: 'CLEAR' }),
    setDescOrdenPct: (v: number) => dispatch({ type: 'SET_DESC_ORDEN_PCT', value: v }),
    setDescOrdenMonto: (v: number) => dispatch({ type: 'SET_DESC_ORDEN_MONTO', value: v }),
    totals,
  }

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>
}

export function useCart() {
  const ctx = useContext(CartCtx)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
