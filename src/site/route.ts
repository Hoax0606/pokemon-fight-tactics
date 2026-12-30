import { TYPES } from '../data/synergies'
import { UNITS } from '../data/units'
import type { TypeId, UnitDef } from '../game/types'

export type Route = { page: 'pokemon'; id?: string } | { page: 'synergy'; id?: TypeId } | { page: 'items' } | { page: 'credits' }

/** 주소의 # 뒤를 읽는다. 모르는 주소는 포켓몬 목록이다. */
export function routeOf(hash: string): Route {
  const [, page, id] = hash.split('/')
  if (page === 'items' || page === 'credits') return { page }
  if (page === 'synergy') {
    const type = TYPES.find((t) => t === id)
    return type ? { page, id: type } : { page }
  }
  return UNITS.some((u) => u.id === id) ? { page: 'pokemon', id } : { page: 'pokemon' }
}

export interface Look {
  cost: number | null
  type: TypeId | null
  find: string
}
export const ALL: Look = { cost: null, type: null, find: '' }

export function findUnits({ cost, type, find }: Look): UnitDef[] {
  const word = find.trim().toLowerCase()
  return UNITS.filter((u) => (!cost || u.cost === cost) && (!type || u.types.includes(type)) && [u.skill.name, ...u.names].some((n) => n.toLowerCase().includes(word)))
}
