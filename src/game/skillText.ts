import { unitDef } from '../data/units'
import type { StartStats, Unit } from './types'
import { skillOf, starScale, unitStats } from './units'

/** 별과 아이템을 반영한 기술 설명. 시너지까지 반영하려면 그 능력치를 넘긴다. */
export function skillText(unit: Unit, { atk, spAtk, skillPower = 1 }: Pick<StartStats, 'atk' | 'spAtk'> & { skillPower?: number } = unitStats(unit)): string {
  const def = unitDef(unit.defId)
  return skillOf(unit).text.replace(/\{([ps])(\d+)\}/g, (_, kind, n) =>
    String(Math.round(Number(n) * skillPower * (kind === 'p' ? atk / def.stats.atk : (spAtk / 100) * starScale(unit.star, def.cost)))),
  )
}
