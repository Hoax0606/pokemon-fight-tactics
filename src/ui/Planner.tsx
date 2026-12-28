import { useState } from 'react'
import { CONFIG } from '../data/config'
import { SYNERGIES } from '../data/synergies'
import { UNITS, unitDef } from '../data/units'
import { tierOf, typesOf } from '../game/synergy'
import type { TypeId } from '../game/types'
import type { Plans } from '../save/save'
import { LobbyDialog } from './LobbyDialog'
import { Portrait, TypeIcon } from './bits'

interface Props {
  plans: Plans
  onChange: (p: Plans) => void
  onClose: () => void
}

/** 팀을 미리 짜 보는 창. 고른 팀의 포켓몬은 상점 카드에 표시된다. */
export function Planner({ plans, onChange, onClose }: Props) {
  const [type, setType] = useState<TypeId | null>(null)
  /** 설명을 볼 시너지 */
  const [read, setRead] = useState<TypeId | null>(null)
  const team = plans.teams[plans.active]
  const full = team.length >= CONFIG.maxLevel
  const put = (next: string[]) => onChange({ ...plans, teams: plans.teams.map((t, i) => (i === plans.active ? next : t)) })
  const toggle = (id: string) => (team.includes(id) ? put(team.filter((x) => x !== id)) : full || put([...team, id]))
  const rows = (Object.entries(typesOf(team)) as [TypeId, number][])
    .map(([t, count]) => ({ type: t, count, tier: tierOf(t, count) }))
    .sort((a, b) => b.tier - a.tier || b.count - a.count)
  const told = rows.find((r) => r.type === read)
  return (
    <LobbyDialog title="팀 짜기" className="planner" onClose={onClose}>
      <div className="plan-tabs" role="group" aria-label="저장한 팀">
        {plans.teams.map((t, i) => (
          <button key={i} aria-pressed={plans.active === i} onClick={() => onChange({ ...plans, active: i })}>
            팀 {i + 1} <small>{t.length}/{CONFIG.maxLevel}</small>
          </button>
        ))}
        <button disabled={!team.length} onClick={() => put([])}>
          비우기
        </button>
      </div>
      <ul className="plan-team" aria-label="고른 포켓몬">
        {Array.from({ length: CONFIG.maxLevel }, (_, i) => {
          const id = team[i]
          return (
            <li key={id ?? i}>
              {id ? (
                <button className={`cost-${unitDef(id).cost}`} aria-label={`${unitDef(id).names[0]} 빼기`} title={`${unitDef(id).names[0]} 빼기`} onClick={() => toggle(id)}>
                  <Portrait defId={id} star={1} />
                </button>
              ) : (
                <i role="img" aria-label="빈 칸" />
              )}
            </li>
          )
        })}
      </ul>
      <ul className="plan-types" aria-label="켜지는 시너지" aria-live="polite">
        {rows.map((r) => {
          const { name, tiers } = SYNERGIES[r.type]
          const next = tiers[r.tier]
          return (
            <li key={r.type} data-on={r.tier > 0} tabIndex={0} aria-describedby={read === r.type ? 'plan-told' : undefined} onMouseEnter={() => setRead(r.type)} onFocus={() => setRead(r.type)} onMouseLeave={() => setRead(null)} onBlur={() => setRead(null)}>
              <TypeIcon type={r.type} /> {name} <b>{r.count}{next && `/${next}`}</b>
            </li>
          )
        })}
      </ul>
      <p id="plan-told" className="plan-told">{told && `${SYNERGIES[told.type].tiers[Math.max(0, told.tier - 1)]}종: ${SYNERGIES[told.type].text[Math.max(0, told.tier - 1)]}`}</p>
      <div className="plan-filter" role="group" aria-label="타입으로 거르기">
        {(Object.keys(SYNERGIES) as TypeId[]).map((t) => (
          <button key={t} aria-pressed={type === t} aria-label={SYNERGIES[t].name} title={SYNERGIES[t].name} onClick={() => setType(type === t ? null : t)}>
            <TypeIcon type={t} />
          </button>
        ))}
      </div>
      <div className="plan-pool">
        {[1, 2, 3, 4, 5].map((cost) => (
          <ul key={cost} className={`cost-${cost}`} data-cost={cost} aria-label={`${cost}코스트`}>
            {UNITS.filter((u) => u.cost === cost).map((u) => {
              const on = team.includes(u.id)
              return (
                <li key={u.id} data-dim={type !== null && !u.types.includes(type)}>
                  <button
                    aria-pressed={on}
                    aria-disabled={full && !on}
                    aria-label={`${u.names[0]}, ${cost}코스트, ${u.types.map((t) => SYNERGIES[t].name).join(' ')}`}
                    title={`${u.names[0]} · ${u.types.map((t) => SYNERGIES[t].name).join(' · ')}`}
                    onClick={() => toggle(u.id)}
                  >
                    <Portrait defId={u.id} star={1} />
                  </button>
                </li>
              )
            })}
          </ul>
        ))}
      </div>
    </LobbyDialog>
  )
}
