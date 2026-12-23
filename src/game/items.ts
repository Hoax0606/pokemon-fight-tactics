import { CONFIG } from '../data/config'
import { VITAMINS, VITAMIN_STATS } from '../data/items'
import type { ItemId, VitaminId } from './types'

export const isVitamin = (i: ItemId): i is VitaminId => VITAMINS.includes(i as VitaminId)

/** 합칠 수 없으면 null */
export function combine(a: ItemId, b: ItemId): ItemId | null {
  if (!isVitamin(a) || !isVitamin(b)) return null
  return VITAMINS.indexOf(a) <= VITAMINS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`
}

/** 재료를 들고 있으면 합치고, 아니면 빈 칸에 넣는다. 넣을 수 없으면 null. */
export function equip(items: ItemId[], item: ItemId): ItemId[] | null {
  const i = isVitamin(item) ? items.findIndex(isVitamin) : -1
  if (i >= 0) return items.with(i, combine(items[i], item)!)
  return items.length < CONFIG.maxItems ? [...items, item] : null
}

export function itemStats(items: ItemId[]): Record<VitaminId, number> {
  const sum: Record<VitaminId, number> = { hp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, atkSpeed: 0, mana: 0 }
  for (const v of items.flatMap((i) => i.split('+') as VitaminId[])) sum[v] += VITAMIN_STATS[v]
  return sum
}
