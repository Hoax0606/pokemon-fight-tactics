import type { ItemId, VitaminId } from '../game/types'

export const VITAMINS: VitaminId[] = ['hp', 'atk', 'def', 'spAtk', 'spDef', 'atkSpeed', 'mana']

/** atkSpeed는 비율, mana는 시작 기력이다. [임시] */
export const VITAMIN_STATS: Record<VitaminId, number> = {
  hp: 120,
  atk: 10,
  def: 12,
  spAtk: 20,
  spDef: 65,
  atkSpeed: 0.08,
  mana: 20,
}

export const ITEM_NAMES: Record<VitaminId, string> = {
  hp: '맥스업',
  atk: '타우린',
  def: '사포닌',
  spAtk: '리보플라빈',
  spDef: '키토산',
  atkSpeed: '알칼로이드',
  mana: '포인트업',
}

/** 완성품 이름은 두 재료 이름을 잇는다. [임시] */
export function itemName(item: ItemId): string {
  return (item.split('+') as VitaminId[]).map((v) => ITEM_NAMES[v]).join('+')
}
