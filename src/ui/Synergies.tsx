import { type CSSProperties, useState } from 'react'
import { TYPE_COLORS } from '../board/art'
import { SYNERGIES } from '../data/synergies'
import { UNITS } from '../data/units'
import { countTypes, tierOf } from '../game/synergy'
import type { TypeId, Unit } from '../game/types'
import { Portrait, TypeIcon } from './bits'

export function Synergies({ units, onPoint }: { units: Unit[]; onPoint: (type: TypeId | null) => void }) {
  const [open, setShown] = useState<TypeId | null>(null)
  const setOpen = (type: TypeId | null) => {
    setShown(type)
    onPoint(type)
  }
  const rows = (Object.entries(countTypes(units)) as [TypeId, number][])
    .map(([type, count]) => ({ type, count, tier: tierOf(type, count) }))
    .sort((a, b) => b.tier - a.tier || b.count - a.count)
  const detail = rows.find((r) => r.type === open)
  return (
    <section className="synergies" aria-label="시너지" onMouseLeave={() => setOpen(null)} onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}>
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
                onFocus={() => setOpen(type)}
                onBlur={() => setOpen(null)}
              >
                <i className="hex" style={{ '--type': TYPE_COLORS[type] } as CSSProperties}>
                  <TypeIcon type={type} />
                </i>
                <span className="count">{count}</span>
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
            <TypeIcon type={detail.type} /> {SYNERGIES[detail.type].name} <span>{detail.count}종 배치</span>
          </h3>
          <ol>
            {SYNERGIES[detail.type].tiers.map((n, i) => (
              <li key={n} data-on={detail.tier === i + 1}>
                <b>{n}</b>
                <span>{SYNERGIES[detail.type].text[i]}</span>
              </li>
            ))}
          </ol>
          <ul className="members" aria-label="이 타입의 포켓몬">
            {UNITS.filter((u) => u.types.includes(detail.type)).map((u) => {
              const mine = units.find((x) => x.defId === u.id && x.pos.zone === 'board')
              const name = u.names[(mine?.star ?? 1) - 1]
              return (
                <li key={u.id} className={`cost-${u.cost}`} data-on={!!mine} data-name={`${name} · ${u.cost}코스트`} aria-label={`${name}, ${u.cost}코스트${mine ? ', 배치함' : ''}`}>
                  <Portrait defId={u.id} star={mine?.star ?? 1} />
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
