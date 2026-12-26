import { type CSSProperties, useState } from 'react'
import { TYPE_COLORS } from '../board/art'
import { CONFIG } from '../data/config'
import { SYNERGIES } from '../data/synergies'
import { countTypes, tiersUp } from '../game/synergy'
import type { TypeId, Unit } from '../game/types'
import { TypeIcon } from './bits'

/** 레벨이 오르면 한 번 번쩍이며 알린다. */
export function LevelUp({ level }: { level: number }) {
  const [seen, setSeen] = useState(level)
  const [up, setUp] = useState<number | null>(null)
  if (seen !== level) {
    setSeen(level)
    setUp(level > seen ? level : null)
  }
  if (up === null) return null
  return (
    <div key={up} className="level-up" role="status" onAnimationEnd={(e) => e.target === e.currentTarget && setUp(null)}>
      <i />
      <p>
        레벨 업! <b>{up}</b>
        <small>{up}마리까지 배치{CONFIG.odds[up - 1][4] > CONFIG.odds[up - 2][4] ? ` · 5코스트 ${CONFIG.odds[up - 1][4]}%` : ''}</small>
      </p>
    </div>
  )
}

/** 한 타입의 마지막 단계를 맞추면 알린다. */
export function TopSynergy({ units }: { units: Unit[] }) {
  const [seen, setSeen] = useState(units)
  const [top, setTop] = useState<TypeId | null>(null)
  if (seen !== units) {
    setSeen(units)
    const [up] = tiersUp(countTypes(seen), countTypes(units)).filter((t) => t.top)
    if (up) setTop(up.type)
  }
  if (!top) return null
  const { name, tiers } = SYNERGIES[top]
  return (
    <div key={top} className="level-up top-synergy" role="status" style={{ '--ray': TYPE_COLORS[top] } as CSSProperties} onAnimationEnd={(e) => e.target === e.currentTarget && setTop(null)}>
      <i />
      <p>
        <TypeIcon type={top} />
        <b>
          {name} {tiers.at(-1)}
        </b>
        <small>최고 시너지 완성!</small>
      </p>
    </div>
  )
}
