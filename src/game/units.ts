import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import { itemStats } from './items'
import type { ItemId, Pos, Star, Stats, Unit } from './types'

export const copies = (u: Unit): number => CONFIG.starCopies[u.star - 1]
export const sellPrice = (u: Unit): number => unitDef(u.defId).cost * copies(u)

/** 별에 따른 HP, 공격, 기술 위력 배율 */
export const starScale = (star: Star): number =>
  star === 1 ? 1 : star === 2 ? CONFIG.starMult : CONFIG.starMult * CONFIG.starMult

/** 별과 아이템까지 반영해 전투를 시작할 때의 능력치 */
export function unitStats({ defId, star, items }: Unit): Stats {
  const { stats } = unitDef(defId)
  const item = itemStats(items)
  const scale = starScale(star)
  return {
    ...stats,
    hp: stats.hp * scale + item.hp,
    atk: stats.atk * scale + item.atk,
    def: stats.def + item.def,
    spAtk: stats.spAtk + item.spAtk,
    spDef: stats.spDef + item.spDef,
    atkSpeed: stats.atkSpeed * (1 + item.atkSpeed),
    manaStart: Math.min(stats.manaMax, stats.manaStart + item.mana),
  }
}

/** 하나 더 얻으면 승급하는지 */
export const nearMerge = (units: Unit[], defId: string): boolean =>
  units.filter((u) => u.defId === defId && u.star === 1).length === 2

export const samePos = (a: Pos, b: Pos): boolean =>
  a.zone === 'bench'
    ? b.zone === 'bench' && a.slot === b.slot
    : b.zone === 'board' && a.row === b.row && a.col === b.col

export function freeSlot(units: Unit[]): number | null {
  for (let slot = 0; slot < CONFIG.benchSize; slot++)
    if (!units.some((u) => samePos(u.pos, { zone: 'bench', slot }))) return slot
  return null
}

/** 유닛을 벤치에 넣고 가능한 만큼 승급한다. 넣을 자리가 없으면 null. */
export function addUnit(
  units: Unit[],
  defId: string,
  uid: number,
): { units: Unit[]; spareItems: ItemId[] } | null {
  const slot = freeSlot(units)
  // 벤치가 가득 차면 -1번 칸에 잠시 두고, 승급으로 사라질 때만 받는다.
  let all: Unit[] = [...units, { uid, defId, star: 1, items: [], pos: { zone: 'bench', slot: slot ?? -1 } }]
  const spareItems: ItemId[] = []
  for (const star of [1, 2] as Star[]) {
    const same = all.filter((u) => u.defId === defId && u.star === star)
    if (same.length < 3) break
    const keep = same.find((u) => u.pos.zone === 'board') ?? same[0]
    const used = [keep, ...same.filter((u) => u !== keep)].slice(0, 3)
    const items = used.flatMap((u) => u.items)
    spareItems.push(...items.slice(CONFIG.maxItems))
    const merged: Unit = { ...keep, star: (star + 1) as Star, items: items.slice(0, CONFIG.maxItems) }
    all = all.filter((u) => u === keep || !used.includes(u)).map((u) => (u === keep ? merged : u))
  }
  if (slot === null && all.some((u) => u.uid === uid)) return null
  return { units: all, spareItems }
}

const within = (n: number, size: number) => Number.isInteger(n) && n >= 0 && n < size

/** 옮긴 결과를 돌려준다. 문자열이면 거절한 이유다. */
export function moveUnit(units: Unit[], uid: number, to: Pos, level: number): Unit[] | string {
  const unit = units.find((u) => u.uid === uid)
  if (!unit) return '없는 유닛입니다'
  const valid =
    to.zone === 'bench'
      ? within(to.slot, CONFIG.benchSize)
      : within(to.row, CONFIG.boardRows) && within(to.col, CONFIG.boardCols)
  if (!valid) return '놓을 수 없는 자리입니다'
  const other = units.find((u) => samePos(u.pos, to))
  const onBoard = units.filter((u) => u.pos.zone === 'board').length
  if (to.zone === 'board' && unit.pos.zone === 'bench' && !other && onBoard >= level)
    return `레벨 ${level}에는 ${level}마리까지 배치할 수 있습니다`
  return units.map((u) => (u === unit ? { ...u, pos: to } : u === other ? { ...u, pos: unit.pos } : u))
}
