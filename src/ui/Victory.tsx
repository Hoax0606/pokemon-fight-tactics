import { useEffect, useRef, useState } from 'react'
import type { TrainerId } from '../data/trainers'
import type { Unit } from '../game/types'
import { victoryScene } from './victoryScene'

/** 우승한 순간. 싸우던 보드 위에 우승한 팀이 모이고, 확인을 누르면 판에서 나가 순위표를 본다. */
export function Victory({ units, trainer, shinies, onDone }: { units: Unit[]; trainer: TrainerId; shinies: ReadonlySet<string>; onDone: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  /** 뒤의 화면이 다시 그려져도 연출이 처음부터 다시 시작되지 않게, 뜬 순간의 팀을 쓴다. */
  const [team] = useState(units)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => title.current?.focus(), [])
  useEffect(() => {
    try {
      return victoryScene(canvas.current!, team, trainer, shinies)
    } catch {
      // 장식이라 못 그려도 확인은 누를 수 있다.
    }
  }, [team, trainer, shinies])
  return (
    <section className="victory" aria-labelledby="victory-title">
      <canvas ref={canvas} aria-hidden="true" />
      <h2 ref={title} id="victory-title" tabIndex={-1}>
        승리
      </h2>
      <button onClick={onDone}>확인</button>
    </section>
  )
}
