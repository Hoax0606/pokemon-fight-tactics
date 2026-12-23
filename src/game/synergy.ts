import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import type { TypeId, Unit } from './types'

/** 보드에 있는 타입별 계열 수. 같은 계열은 여러 마리여도 1로 센다. [임시] */
export function countTypes(units: Unit[]): Partial<Record<TypeId, number>> {
  const counts: Partial<Record<TypeId, number>> = {}
  const ids = new Set(units.filter((u) => u.pos.zone === 'board').map((u) => u.defId))
  for (const id of ids) for (const t of unitDef(id).types) counts[t] = (counts[t] ?? 0) + 1
  return counts
}

/** 0은 꺼짐, 1부터 단계 */
export function tierOf(type: TypeId, count: number): number {
  return SYNERGIES[type].tiers.filter((n) => count >= n).length
}
