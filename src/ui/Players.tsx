import { CONFIG } from '../data/config'
import type { Player } from '../game/types'

export const nameOf = (p: Player) => p.ai ?? '나'
const streakText = (n: number) => (Math.abs(n) < 2 ? '' : `${Math.abs(n)}${n > 0 ? '연승' : '연패'}`)

interface Props {
  players: Player[]
  viewing: number
  /** 없으면 지금은 구경할 수 없다. */
  onView?: (id: number) => void
}

export function Players({ players, viewing, onView }: Props) {
  const rows = [...players].sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.hp - a.hp || a.id - b.id)
  return (
    <section className="panel players" aria-label="플레이어">
      <h2>플레이어</h2>
      <ol>
        {rows.map((p) => (
          <li key={p.id}>
            <button
              data-me={p.human}
              data-out={p.place !== null}
              aria-pressed={viewing === p.id}
              disabled={!onView || p.place !== null}
              title={onView ? `${nameOf(p)}의 보드 보기` : '전투가 끝나면 볼 수 있습니다'}
              onClick={() => onView?.(p.id)}
            >
              <b>{nameOf(p)}</b>
              <span className="meta">{p.place !== null ? `${p.place}위 탈락` : `Lv.${p.level} ${streakText(p.streak)}`}</span>
              <span className="hp-bar">
                <i style={{ width: `${(p.hp / CONFIG.startHp) * 100}%` }} />
              </span>
              <span className="hp" aria-label={`체력 ${p.hp}`}>
                {p.hp}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
