import { type CSSProperties, useState } from 'react'
import { TYPE_COLORS } from '../board/art'
import { SYNERGIES } from '../data/synergies'
import { countTypes, tierOf } from '../game/synergy'
import type { TypeId, Unit } from '../game/types'

export function Synergies({ units }: { units: Unit[] }) {
  const [open, setOpen] = useState<TypeId | null>(null)
  const rows = (Object.entries(countTypes(units)) as [TypeId, number][])
    .map(([type, count]) => ({ type, count, tier: tierOf(type, count) }))
    .sort((a, b) => b.tier - a.tier || b.count - a.count)
  const detail = rows.find((r) => r.type === open)
  return (
    <section className="synergies" aria-label="시너지">
      {rows.length === 0 && <p className="hint">유닛을 보드에 올리면 같은 타입끼리 효과가 켜집니다.</p>}
      <ul>
        {rows.map(({ type, count, tier }) => {
          const { name, tiers } = SYNERGIES[type]
          return (
            <li key={type}>
              <button
                className="synergy"
                data-on={tier > 0}
                aria-describedby={open === type ? 'synergy-detail' : undefined}
                onMouseEnter={() => setOpen(type)}
                onMouseLeave={() => setOpen(null)}
                onFocus={() => setOpen(type)}
                onBlur={() => setOpen(null)}
              >
                <i className="hex" style={{ '--type': TYPE_COLORS[type] } as CSSProperties}>
                  {count}
                </i>
                <b>{name}</b>
                <span className="steps" aria-label={tier > 0 ? `${tier}단계` : '꺼짐'}>
                  {tiers.map((n, i) => (
                    <span key={n} data-on={tier === i + 1}>
                      {n}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {detail && (
        <div className="popover" id="synergy-detail" role="tooltip">
          <h3>
            {SYNERGIES[detail.type].name} <span>{detail.count}종 배치</span>
          </h3>
          <ol>
            {SYNERGIES[detail.type].tiers.map((n, i) => (
              <li key={n} data-on={detail.tier === i + 1}>
                <b>{n}</b>
                <span>{SYNERGIES[detail.type].text[i]}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
