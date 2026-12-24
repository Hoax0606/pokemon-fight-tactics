import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import type { Player } from '../game/types'
import { Portrait } from './bits'

export const nameOf = (p: Player) => p.ai ?? '나'
const streakText = (n: number) => (Math.abs(n) < 2 ? '' : `${Math.abs(n)}${n > 0 ? '연승' : '연패'}`)

/** 얼굴로 쓸 대표 포켓몬. 보드에서 별과 코스트가 가장 높은 유닛이다. */
const faceOf = (p: Player) =>
  p.units
    .filter((u) => u.pos.zone === 'board')
    .sort((a, b) => b.star - a.star || unitDef(b.defId).cost - unitDef(a.defId).cost || a.uid - b.uid)[0]

interface Props {
  players: Player[]
  viewing: number
  /** 지금 싸우는 상대 */
  foe: number | null
  /** 없으면 지금은 구경할 수 없다. */
  onView?: (id: number) => void
}

/** 롤토체스처럼 체력이 많은 순서로 세운다. */
export function Players({ players, viewing, foe, onView }: Props) {
  const rows = [...players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.hp - a.hp || a.id - b.id)
  return (
    <section className="players" aria-label="플레이어">
      <ol>
        {rows.map((p) => {
          const face = faceOf(p)
          const out = p.place !== null
          return (
            <li key={p.id}>
              <button
                data-me={p.human}
                data-out={out}
                data-foe={foe === p.id}
                aria-pressed={viewing === p.id}
                disabled={!onView || out}
                title={out ? undefined : onView ? `${nameOf(p)}의 보드 보기` : '전투가 끝나면 볼 수 있습니다'}
                onClick={() => onView?.(p.id)}
              >
                <span className="who">
                  <b>{nameOf(p)}</b> <small>{out ? `${p.place}위 탈락` : foe === p.id ? '대전 중' : streakText(p.streak)}</small>
                </span>
                <span className="hp" aria-label={`체력 ${p.hp}`}>
                  {p.hp}
                </span>
                <span className="hp-bar">
                  <i style={{ width: `${(p.hp / CONFIG.startHp) * 100}%` }} />
                </span>
                <span className="face">
                  {face && <Portrait defId={face.defId} star={face.star} />}
                </span>
                <span className="lv" aria-label={`레벨 ${p.level}`}>
                  {p.level}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
