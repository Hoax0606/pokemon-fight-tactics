import { stageOf } from '../data/config'
import { unitDef } from '../data/units'
import type { MatchState } from '../game/types'
import { Portrait } from './bits'
import { faceOf, nameOf } from './Players'

/** 판에 들어갈 때 여덟 명을 보여 준다. 그동안 뒤에서 보드를 그려 둔다. */
export function MatchLoading({ rejoined, match, ready, leaving }: { rejoined: boolean; match: MatchState; ready: boolean; leaving: boolean }) {
  const { stage, step } = stageOf(match.round)
  return (
    <section className="boot versus" data-leaving={leaving} aria-label="대전 준비">
      <h1>
        AI 대전 {rejoined && <small>{stage}-{step} 다시 접속</small>}
      </h1>
      <ul>
        {match.players.map((p) => {
          const face = faceOf(p) ?? p.units[0]
          const out = p.place !== null
          // AI 는 기다릴 것이 없다. 온라인 대전이 생기면 사람마다 상태를 받는다.
          const set = !p.human || ready
          return (
            <li key={p.id} data-me={p.human} data-out={out}>
              <div>{face && <Portrait defId={face.defId} star={face.star} />}</div>
              <b>{nameOf(p)}</b>
              <span>{out ? `${p.place}위 탈락` : match.round > 1 ? `체력 ${p.hp} · 레벨 ${p.level}` : face && unitDef(face.defId).names[face.star - 1]}</span>
              {!out && <small data-set={set}>{set ? '준비 완료' : '불러오는 중'}</small>}
            </li>
          )
        })}
      </ul>
      <p role="status">{ready ? '곧 시작합니다' : '경기장을 준비하고 있습니다'}</p>
    </section>
  )
}
