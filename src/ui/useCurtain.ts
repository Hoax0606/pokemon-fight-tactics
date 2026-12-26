import { useCallback, useEffect, useState } from 'react'

/** 화면을 가렸다가 lift 를 부르면 서서히 걷는다. styles.css 의 .boot 와 시간을 맞춘다. */
export function useCurtain(closed = true) {
  const [curtain, setCurtain] = useState<'closed' | 'leaving' | 'gone'>(closed ? 'closed' : 'gone')
  useEffect(() => {
    if (curtain !== 'leaving') return
    const id = setTimeout(setCurtain, 450, 'gone')
    return () => clearTimeout(id)
  }, [curtain])
  const lift = useCallback(() => setCurtain((c) => (c === 'closed' ? 'leaving' : c)), [])
  return [curtain, lift] as const
}
