import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { TYPE_COLORS } from '../board/art'
import { SYNERGIES } from '../data/synergies'
import { UNITS } from '../data/units'
import { countTypes, tierOf } from '../game/synergy'
import type { TypeId, Unit } from '../game/types'
import { Portrait, TypeIcon } from './bits'
import { useEscape } from './useEscape'

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/** 단계 색. 첫 단계는 동, 최고 바로 아래는 금, 그 사이는 은이다. */
const rankOf = (tier: number, last: number) => (tier === last ? 'top' : tier === last - 1 && tier > 1 ? 'gold' : tier > 1 ? 'silver' : 'bronze')

/** 수나 단계가 오른 줄만 튄다. 순서가 바뀌며 옮겨진 줄과, 다른 사람의 것으로 바뀐 줄(quiet)은 그대로다. */
function useRise(count: number, tier: number, quiet: boolean) {
  const row = useRef<HTMLButtonElement>(null)
  const hex = useRef<HTMLElement>(null)
  const number = useRef<HTMLSpanElement>(null)
  const last = useRef({ count: 0, tier: 0 })
  useLayoutEffect(() => {
    const was = last.current
    last.current = { count, tier }
    if (quiet || calm.matches) return
    const easing = 'cubic-bezier(0.23, 1, 0.32, 1)'
    if (count > was.count) number.current!.animate({ scale: [1.35, 1] }, { duration: 200, easing })
    if (tier <= was.tier) return
    // 단계 색 테두리가 왼쪽에서 오른쪽으로 한 번 지나간다.
    row.current!.animate({ opacity: [1, 1, 1], clipPath: ['inset(0 100% 0 0)', 'inset(0)', 'inset(0 0 0 100%)'] }, { duration: 900, easing: 'ease-in-out', pseudoElement: '::after' })
    hex.current!.animate({ scale: [1.5, 1], filter: ['brightness(2.2)', 'none'] }, { duration: 400, easing })
  }, [count, tier, quiet])
  return { row, hex, number }
}

function Row({ type, count, tier, quiet, open, setOpen }: { type: TypeId; count: number; tier: number; quiet: boolean; open: boolean; setOpen: (type: TypeId | null) => void }) {
  const { name, tiers } = SYNERGIES[type]
  const { row, hex, number } = useRise(count, tier, quiet)
  return (
    <li>
      <button ref={row} className="synergy" data-on={tier > 0} data-rank={rankOf(tier, tiers.length)} aria-describedby={open ? 'synergy-detail' : undefined} onMouseEnter={() => setOpen(type)} onFocus={() => setOpen(type)} onBlur={() => setOpen(null)}>
        <i ref={hex} className="hex" style={{ '--type': TYPE_COLORS[type] } as CSSProperties}>
          <TypeIcon type={type} />
        </i>
        <span ref={number} className="count">{count}</span>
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
}

export function Synergies({ of, units, onPoint }: { of: number; units: Unit[]; onPoint: (type: TypeId | null) => void }) {
  const [open, setShown] = useState<TypeId | null>(null)
  /** 방금까지 보여 주던 사람. 줄의 효과가 먼저 돌고 그다음에 바뀐다. */
  const last = useRef<number>(null)
  const quiet = last.current !== of
  useLayoutEffect(() => void (last.current = of), [of])
  const setOpen = (type: TypeId | null) => {
    setShown(type)
    onPoint(type)
  }
  const rows = (Object.entries(countTypes(units)) as [TypeId, number][])
    .map(([type, count]) => ({ type, count, tier: tierOf(type, count) }))
    .sort((a, b) => b.tier - a.tier || b.count - a.count)
  const detail = rows.find((r) => r.type === open)
  useEscape(!!detail, () => setOpen(null))
  return (
    <section className="synergies" aria-label="시너지" onMouseLeave={() => setOpen(null)}>
      <ul>
        {rows.map((r) => (
          <Row key={r.type} {...r} quiet={quiet} open={open === r.type} setOpen={setOpen} />
        ))}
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
            {UNITS.filter((u) => u.types.includes(detail.type)).sort((a, b) => a.cost - b.cost).map((u) => {
              const mine = units.find((x) => x.defId === u.id && x.pos.zone === 'board')
              const name = u.names[(mine?.star ?? 1) - 1]
              return (
                <li key={u.id} className={`cost-${u.cost}`} data-on={!!mine} data-name={`${name} · ${u.cost}코스트`} aria-label={`${name}, ${u.cost}코스트${mine ? ', 배치함' : ''}`}>
                  <Portrait defId={u.id} star={mine?.star ?? 1} />
                </li>
              )
            })}
          </ul>
          {/* 이름은 마우스를 올려야 뜨므로, 키보드로 열었으면 모두 적어 준다. */}
          <p className="member-names" aria-hidden="true">
            {UNITS.filter((u) => u.types.includes(detail.type)).sort((a, b) => a.cost - b.cost).map((u) => u.names[0]).join(' · ')}
          </p>
        </div>
      )}
    </section>
  )
}
