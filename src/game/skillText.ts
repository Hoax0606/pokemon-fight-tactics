import { UNITS, unitDef } from '../data/units'
import type { Star, StartStats, Unit } from './types'
import { skillOf, starScale, unitStats } from './units'

const STARS: Star[] = [1, 2, 3]
const NAMES = { p: '공격력', s: '특수공격력', h: '최대 체력', d: '방어', r: '특수방어' }
const STATS = { p: 'atk', s: 'spAtk', h: 'hp', d: 'def', r: 'spDef' } as const

/**
 * 기술 설명. 능력치의 몇 %인지 별마다 적고, 괄호 안에 지금 유닛의 값을 적는다.
 * 공격력과 최대 체력은 스스로 별을 따라 오르므로 대개 한 값이다. 시너지까지 반영하려면 그 능력치를 넘긴다.
 */
export function skillText(unit: Unit, stats: Omit<StartStats, 'skillPower'> & { skillPower?: number } = unitStats(unit)): string {
  const def = unitDef(unit.defId)
  const stars = UNITS.includes(def) ? STARS : [unit.star]
  return skillOf(unit).text.replace(/\{([pshdr])(\d+)(?:\|(\d+))?\}/g, (_, kind: keyof typeof STATS, base, top = base) => {
    /** 능력치 1에 곱하는 값 */
    const rate = (star: Star) => (star === 3 ? top : base) * (kind === 'p' ? 1 / def.stats.atk : kind === 'h' ? 0.01 : starScale(star, def.cost) / 100)
    const list = [...new Set(stars.map((star) => Math.round(rate(star) * 100)))]
    const all = list.length > 1 ? stars.map((star) => Math.round(rate(star) * 100)) : list
    const now = Math.round(rate(unit.star) * stats[STATS[kind]] * (stats.skillPower ?? 1))
    return `${NAMES[kind]}의 ${all.map((n) => `${n}%`).join('/')}(${now})`
  })
}
