// src/components/pos/FullscreenButton.tsx
'use client'

import { useCallback } from 'react'

export default function FullscreenButton() {
  const toggle = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }, [])

  return (
    <button onClick={toggle} style={styles.btn} title="Pantalla completa">
      ⛶
    </button>
  )
}

const styles: Record<string, React.CSSProperties> = {
  btn: {
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #d1d5db',
    background: '#fff',
    cursor: 'pointer',
  },
}
