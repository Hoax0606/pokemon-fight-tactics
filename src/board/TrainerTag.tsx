import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CONFIG } from '../data/config'

export interface TagApi {
  /** 머리 위 자리(화면 px) */
  move: (x: number, y: number) => void
}

/** 마지막으로 맞은 뒤 잃은 만큼을 보여 주는 시간(ms) */
const SHOW = 1600

/** 트레이너 머리 위의 체력. hp 가 줄면 잃은 만큼이 숫자로 뜬다. 같은 값을 플레이어 목록이 읽어 준다. */
export function TrainerTag({ hp, foe, ref }: { hp: number; foe: boolean; ref: Ref<TagApi> }) {
  const root = useRef<HTMLDivElement>(null)
  const [lost, setLost] = useState(0)
  const [seen, setSeen] = useState(hp)
  if (seen !== hp) {
    setSeen(hp)
    if (hp < seen) setLost(lost + seen - hp)
  }
  useEffect(() => {
    if (!lost) return
    const id = setTimeout(setLost, SHOW, 0)
    return () => clearTimeout(id)
  }, [lost])
  useImperativeHandle(ref, () => ({
    move(x, y) {
      root.current!.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    },
  }), [])
  const width = `${(hp / CONFIG.startHp) * 100}%`
  return (
    <div ref={root} className="trainer-tag" data-foe={foe} aria-hidden="true">
      <span className="tag-bar">
        <i className="ghost" style={{ width }} />
        <i style={{ width }} />
        <b>{hp}</b>
      </span>
      {lost > 0 && (
        <strong key={lost}>-{lost}</strong>
      )}
    </div>
  )
}
