import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import type { TypeId, Unit } from './types'

/** 보드에 있는 타입별 계열 수. 같은 계열은 여러 마리여도 1로 센다. [임시] */
export function countTypes(units: Unit[]): Partial<Record<TypeId, number>> {
  return typesOf(units.filter((u) => u.pos.zone === 'board').map((u) => u.defId))
}

/** 계열 이름만으로 센다. */
export function typesOf(defIds: string[]): Partial<Record<TypeId, number>> {
  const counts: Partial<Record<TypeId, number>> = {}
  for (const id of new Set(defIds)) for (const t of unitDef(id).types) counts[t] = (counts[t] ?? 0) + 1
  return counts
}

/** 0은 꺼짐, 1부터 단계 */
export function tierOf(type: TypeId, count: number): number {
  return SYNERGIES[type].tiers.filter((n) => count >= n).length
}

/** 앞보다 단계가 오른 타입. top 이면 그 타입의 마지막 단계다. */
export function tiersUp(before: Partial<Record<TypeId, number>>, now: Partial<Record<TypeId, number>>): { type: TypeId; tier: number; top: boolean }[] {
  return (Object.entries(now) as [TypeId, number][])
    .map(([type, count]) => ({ type, tier: tierOf(type, count), was: tierOf(type, before[type] ?? 0) }))
    .filter(({ tier, was }) => tier > was)
    .map(({ type, tier }) => ({ type, tier, top: tier === SYNERGIES[type].tiers.length }))
}
