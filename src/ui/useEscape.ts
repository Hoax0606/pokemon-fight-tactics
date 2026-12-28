import { useEffect, useRef } from 'react'

/** 떠 있는 동안(on) Esc 로 닫는다. 마우스로 띄웠으면 초점이 다른 곳에 있으므로 창 전체에서 듣는다. */
export function useEscape(on: boolean, close: () => void) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    if (!on) return
    // 그릴 때마다 새로 달면, 같은 Esc 를 먼저 받은 곳이 화면을 다시 그리는 사이에 떨어져 못 듣는다.
    const key = (e: KeyboardEvent) => e.key === 'Escape' && latest.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [on])
}
