import { ITEM, VITAMINS, madeItem } from '../data/items'
import { SYNERGIES } from '../data/synergies'
import { itemStats } from './items'
import type { ItemId, VitaminId } from './types'

const STAT: Record<VitaminId, string> = {
  hp: '체력', atk: '공격', def: '방어', spAtk: '특공', spDef: '특방', atkSpeed: '공격 속도', mana: '기력', crit: '급소',
}
const PERCENT: VitaminId[] = ['atkSpeed', 'crit']

/** 재료에서 온 능력치 */
export function itemStatText(item: ItemId): string {
  const sum = itemStats([item])
  return VITAMINS.filter((v) => sum[v])
    .map((v) => `${STAT[v]} +${PERCENT.includes(v) ? `${Math.round(sum[v] * 100)}%` : sum[v]}`)
    .join(', ')
}

/** 완성품이 더 하는 일. 재료면 없다. */
export function itemEffect(item: ItemId): string | null {
  const made = madeItem(item)
  if (!made) return null
  return made.text + (made.type ? ` ${SYNERGIES[made.type].name} 타입이 지니면 주는 피해 +${ITEM.typeBoost * 100}%.` : '')
}

export const itemText = (item: ItemId): string => [itemStatText(item), itemEffect(item)].filter(Boolean).join('. ')
