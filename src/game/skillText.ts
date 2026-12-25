import { unitDef } from '../data/units'
import type { Unit } from './types'
import { skillOf, starScale, unitStats } from './units'

/** 별과 아이템을 반영한 기술 설명 */
export function skillText(unit: Unit): string {
  const def = unitDef(unit.defId)
  const { atk, spAtk } = unitStats(unit)
  return skillOf(unit).text.replace(/\{([ps])(\d+)\}/g, (_, kind, n) =>
    String(Math.round(Number(n) * (kind === 'p' ? atk / def.stats.atk : (spAtk / 100) * starScale(unit.star, def.cost)))),
  )
}
