import { CONFIG } from '../data/config'
import { UNITS } from '../data/units'
import type { Rng } from './rng'

export type Shop = (string | null)[]
export type Pool = Record<string, number>

export function newPool(): Pool {
  return Object.fromEntries(UNITS.map((u) => [u.id, CONFIG.poolByCost[u.cost - 1]]))
}

/** 전체 weight에 비례해 하나를 고른다. 합이 0이면 undefined. */
export function weighted<T>(xs: readonly T[], weight: (x: T) => number, rng: Rng): T | undefined {
  const sum = xs.reduce((s, x) => s + weight(x), 0)
  if (sum <= 0) return undefined
  let at = rng.float() * sum
  for (const x of xs) {
    at -= weight(x)
    if (at < 0) return x
  }
  return xs.findLast((x) => weight(x) > 0)
}

/** old를 풀에 돌려놓고 새로 진열한 칸을 풀에서 뺀다. done은 3성을 만들어 더 필요 없는 계열이다. */
export function rollShop(level: number, pool: Pool, old: Shop, rng: Rng, done: ReadonlySet<string> = new Set()): { shop: Shop; pool: Pool } {
  const left = { ...pool }
  for (const id of old) if (id) left[id]++
  const shop = Array.from({ length: CONFIG.shopSize }, () => {
    const stocked = UNITS.filter((u) => left[u.id] > 0 && !done.has(u.id))
    const costs = [...new Set(stocked.map((u) => u.cost))]
    const cost = weighted(costs, (c) => CONFIG.odds[level - 1][c - 1], rng)
    const def = weighted(stocked.filter((u) => u.cost === cost), (u) => left[u.id], rng)
    if (!def) return null
    left[def.id]--
    return def.id
  })
  return { shop, pool: left }
}
