import { Fragment } from 'react'
import { unitDef } from '../data/units'
import { skillText } from '../game/skillText'
import type { StartStats, Unit } from '../game/types'
import { unitStats } from '../game/units'
import { TypeIcon } from './bits'

/** 설명 속의 숫자를 도드라지게 한다. 별마다 다른 "a/b/c" 는 지금 별의 것만 밝게 한다. */
export const marked = (text: string, star = 0) =>
  // 비율과 뒤의 값 "316%(180)" 은 다른 줄로 갈라지지 않는다.
  text.replace(/%\(/g, '%\u2060(').split(/(\d[\d.]*%?(?:\/\d[\d.]*%?){2}|\d[\d.]*(?:%|초|칸|마리|번)?)/).map((part, i) =>
    i % 2 === 0 ? part
    : !part.includes('/') ? <b key={i} className="num">{part}</b>
    : <span key={i} className="by-star">{part.split('/').map((n, k) => <Fragment key={k}>{k > 0 && '/'}{k === star - 1 ? <b className="num">{n}</b> : n}</Fragment>)}</span>,
  )

/** 기술 이름, 기력, 설명 */
export function SkillBox({ unit, by, stats }: { unit: Pick<Unit, 'defId' | 'star' | 'items'>; by?: string; stats?: StartStats }) {
  const def = unitDef(unit.defId)
  const whole: Unit = { uid: -1, pos: { zone: 'bench', slot: 0 }, ...unit }
  const s = stats ?? { ...unitStats(whole), skillPower: 1 }
  return (
    <div className="skill">
      <h3>
        <i className="skill-icon"><TypeIcon type={def.types[0]} /></i>
        <span>
          {def.skill.name}
          <small>{by && `${by} · `}기력 {s.manaMax}</small>
        </span>
      </h3>
      <p>{marked(skillText(whole, s), unit.star)}</p>
    </div>
  )
}
