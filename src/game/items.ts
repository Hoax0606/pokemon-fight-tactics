import { CONFIG } from '../data/config'
import { ITEM, type MadeItem, VITAMINS, VITAMIN_STATS, madeItem } from '../data/items'
import type { ItemId, Star, VitaminId } from './types'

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

/** 재료에서 온 능력치의 합 */
export function itemStats(items: ItemId[]): Record<VitaminId, number> {
  const sum: Record<VitaminId, number> = { hp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, atkSpeed: 0, mana: 0, crit: 0 }
  for (const v of items.flatMap((i) => i.split('+') as VitaminId[])) sum[v] += VITAMIN_STATS[v]
  return sum
}

/** 완성품이 능력치에 곱하는 배율. 진화의휘석은 다 진화하면 힘이 없다. */
export function itemMult(items: ItemId[], star: Star): (stat: keyof NonNullable<MadeItem['mult']>) => number {
  const made = items.map(madeItem)
  const evolving = star < 3 ? items.filter((i) => i === 'def+spDef').length * ITEM.eviolite : 0
  return (stat) => made.reduce((sum, m) => sum + (m?.mult?.[stat] ?? 0), 1 + (stat === 'def' || stat === 'spDef' ? evolving : 0))
}
