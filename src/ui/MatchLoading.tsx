import { useEffect, useRef } from 'react'
import { stageOf } from '../data/config'
import type { TrainerId } from '../data/trainers'
import type { MatchState } from '../game/types'
import { faceOf, nameOf } from './Players'
import type { Worn } from '../save/shop'
import { Badge, Face } from './Profile'
import { runScene } from './runScene'

/** 판에 들어갈 때 여덟 명의 트레이너를 보여 주고, 남은 사람의 포켓몬이 아래 도로를 함께 달린다. 그동안 뒤에서 보드를 그려 둔다. */
export function MatchLoading({ rejoined, match, cast, mine, ready, leaving }: { mine: Pick<Worn, 'face' | 'title'>;  rejoined: boolean; match: MatchState; cast: TrainerId[]; ready: boolean; leaving: boolean }) {
  const { stage, step } = stageOf(match.round)
  const canvas = useRef<HTMLCanvasElement>(null)
  const players = useRef(match.players)
  useEffect(() => {
    // 내 포켓몬이 맨 앞(오른쪽)에서 달린다.
    const runners = players.current.filter((p) => p.place === null).reverse().flatMap((p) => {
      const face = faceOf(p) ?? p.units[0]
      return face ? [[face.defId, face.star] as const] : []
    })
    try {
      return runScene(canvas.current!, runners, 90)
    } catch {
      // 장식이라 못 그려도 판에는 들어간다.
    }
  }, [])
  return (
    <section className="boot versus" data-leaving={leaving} aria-label="대전 준비">
      <canvas ref={canvas} aria-hidden="true" />
      <h1>
        AI 대전 {rejoined && <small>{stage}-{step} 다시 접속</small>}
      </h1>
      <ul>
        {match.players.map((p) => {
          const out = p.place !== null
          return (
            <li key={p.id} data-me={p.human} data-out={out}>
              <div>
                <Face look={cast[p.id]} icon={p.human ? mine.face : null} />
              </div>
              {p.human && <Badge title={mine.title} />}
              <b>{nameOf(p)}</b>
              {(out || match.round > 1) && <span>{out ? `${p.place}위 탈락` : `체력 ${p.hp} · Lv.${p.level}`}</span>}
            </li>
          )
        })}
      </ul>
      <div className="fill" aria-hidden="true">
        <i />
      </div>
      <p className="sr" role="status">{ready ? '곧 시작합니다' : '경기장을 준비하고 있습니다'}</p>
    </section>
  )
}
