import { useEffect, useRef } from 'react'

/** 탈락한 순간. 남은 판은 뒤에서 이어진다. */
export function Knocked({ place, onLeave, onWatch }: { place: number; onLeave: () => void; onWatch: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  return (
    <section className="knocked" aria-labelledby="knocked-title" data-top={place <= 4}>
      <h2 ref={title} id="knocked-title" tabIndex={-1}>
        <small>최종 순위</small>
        {place}위
      </h2>
      <nav>
        <button className="again" onClick={onLeave}>
          나가기
        </button>
        <button onClick={onWatch}>관전하기</button>
      </nav>
    </section>
  )
}
