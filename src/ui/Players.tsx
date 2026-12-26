import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import type { Player } from '../game/types'
import { Portrait } from './bits'
import { PixelIcon } from './PixelIcon'

export const nameOf = (p: Player) => p.ai ?? '나'
const streakText = (n: number) => (Math.abs(n) < 2 ? '' : `${Math.abs(n)}${n > 0 ? '연승' : '연패'}`)

/** 얼굴로 쓸 대표 포켓몬. 보드에서 별과 코스트가 가장 높은 유닛이다. */
export const faceOf = (p: Player) =>
  p.units
    .filter((u) => u.pos.zone === 'board')
    .sort((a, b) => b.star - a.star || unitDef(b.defId).cost - unitDef(a.defId).cost || a.uid - b.uid)[0]

interface Props {
  players: Player[]
  viewing: number
  /** 지금 싸우는 상대 */
  foe: number | null
  /** 상대가 비어 그 사람의 복제와 싸운다. */
  ghost: boolean
  /** 다음 대전에서 만날 수 있는 사람들 */
  next: number[]
  onView: (id: number) => void
}

/** 목록에 보이는 순서. 체력이 많은 사람이 위, 탈락한 사람은 아래다. */
export const ranked = (players: Player[]) => [...players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.hp - a.hp || a.id - b.id)

export function Players({ players, viewing, foe, ghost, next, onView }: Props) {
  const rows = ranked(players)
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
                disabled={out}
                title={out ? undefined : `${nameOf(p)}의 보드 보기`}
                onClick={() => onView(p.id)}
              >
                {foe === p.id && (
                  <span className="versus-mark" role="img" aria-label={ghost ? '이 사람의 복제와 대전 중' : '나와 대전 중'}>
                    <PixelIcon name="swords" />
                  </span>
                )}
                <span className="who">
                  <b>{nameOf(p)}</b> <small>{out ? `${p.place}위 탈락` : foe === p.id && ghost ? '복제' : streakText(p.streak)}</small>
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
                {foe === null && next.includes(p.id) && <span className="next-mark" role="img" aria-label="다음 상대 후보" title="다음 상대 후보" />}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
