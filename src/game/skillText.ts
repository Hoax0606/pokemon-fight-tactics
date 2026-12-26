import { UNITS, unitDef } from '../data/units'
import type { Star, StartStats, Unit } from './types'
import { skillOf, starScale, unitStats } from './units'

const STARS: Star[] = [1, 2, 3]

/**
 * 기술 설명. 능력치의 몇 %인지 별마다 적고, 괄호 안에 지금 유닛의 값을 적는다.
 * 물리는 공격력 자체가 별을 따라 오르므로 대개 한 값이다. 시너지까지 반영하려면 그 능력치를 넘긴다.
 */
export function skillText(unit: Unit, { atk, spAtk, skillPower = 1 }: Pick<StartStats, 'atk' | 'spAtk'> & { skillPower?: number } = unitStats(unit)): string {
  const def = unitDef(unit.defId)
  const stars = UNITS.includes(def) ? STARS : [unit.star]
  return skillOf(unit).text.replace(/\{([ps])(\d+)(?:\|(\d+))?\}/g, (_, kind, base, top = base) => {
    /** 능력치 1에 곱하는 값 */
    const rate = (star: Star) => (star === 3 ? top : base) * (kind === 'p' ? 1 / def.stats.atk : starScale(star, def.cost) / 100)
    const list = [...new Set(stars.map((star) => Math.round(rate(star) * 100)))]
    const all = list.length > 1 ? stars.map((star) => Math.round(rate(star) * 100)) : list
    const now = Math.round(rate(unit.star) * (kind === 'p' ? atk : spAtk) * skillPower)
    return `${kind === 'p' ? '공격력' : '특수공격력'}의 ${all.map((n) => `${n}%`).join('/')}(${now})`
  })
}
