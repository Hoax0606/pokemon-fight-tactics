import { type Ref, useImperativeHandle, useRef, useState } from 'react'
import { CONFIG } from '../data/config'

export interface TagApi {
  /** 머리 위 자리(화면 px) */
  move: (x: number, y: number) => void
  hit: (amount: number) => void
}

/** 트레이너 머리 위의 체력. 맞을 때마다 줄고, 잃은 만큼이 숫자로 뜬다. 같은 값을 플레이어 목록이 읽어 준다. */
export function TrainerTag({ hp, foe, ref }: { hp: number; foe: boolean; ref: Ref<TagApi> }) {
  const root = useRef<HTMLDivElement>(null)
  const [lost, setLost] = useState(0)
  // 정산이 끝나면 잃은 만큼이 hp 에 들어온다.
  const [seen, setSeen] = useState(hp)
  if (seen !== hp) {
    setSeen(hp)
    setLost(0)
  }
  useImperativeHandle(ref, () => ({
    move(x, y) {
      root.current!.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    },
    hit: (amount) => setLost((n) => n + amount),
  }), [])
  const left = Math.max(0, hp - lost)
  const width = `${(left / CONFIG.startHp) * 100}%`
  return (
    <div ref={root} className="trainer-tag" data-foe={foe} aria-hidden="true">
      <span className="tag-bar">
        <i className="ghost" style={{ width }} />
        <i style={{ width }} />
        <b>{left}</b>
      </span>
      {lost > 0 && (
        <strong key={lost}>-{lost}</strong>
      )}
    </div>
  )
}
