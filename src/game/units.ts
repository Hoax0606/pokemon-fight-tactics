import { CONFIG } from '../data/config'
import { madeItem } from '../data/items'
import { unitDef } from '../data/units'
import { equip, itemMult, itemStats } from './items'
import type { Cost, ItemId, Pos, Skill, Star, Stats, Unit } from './types'

export const copies = (u: Unit): number => CONFIG.starCopies[u.star - 1]
/** 롤토체스처럼 산 값을 돌려주되, 2코스트부터는 별을 올린 유닛에서 1골드를 뺀다 (2026-12-26 확인) */
export function sellPrice(u: Unit): number {
  const { cost } = unitDef(u.defId)
  return cost * copies(u) - (cost > 1 && u.star > 1 ? 1 : 0)
}

/** 별에 따른 HP, 공격, 기술 위력 배율 */
export const starScale = (star: Star, cost: Cost): number =>
  star === 1 ? CONFIG.star1Mult[cost - 1] : star === 2 ? CONFIG.starMult : CONFIG.star3Mult[cost - 1]

/** 이 별에서 쓰는 기술 */
export function skillOf({ defId, star }: Pick<Unit, 'defId' | 'star'>): Skill {
  const { skill, ultimate } = unitDef(defId)
  return star === 3 && ultimate ? ultimate : skill
}

/** 별과 아이템까지 반영해 전투를 시작할 때의 능력치 */
export function unitStats({ defId, star, items }: Pick<Unit, 'defId' | 'star' | 'items'>): Stats {
  const { stats, cost } = unitDef(defId)
  const item = itemStats(items)
  const mult = itemMult(items, star)
  const scale = starScale(star, cost)
  const manaMax = skillOf({ defId, star }).mana
  return {
    ...stats,
    manaMax,
    hp: (stats.hp * scale + item.hp) * mult('hp'),
    atk: (stats.atk * scale + item.atk) * mult('atk'),
    def: (stats.def + item.def) * mult('def'),
    spAtk: (stats.spAtk + item.spAtk) * mult('spAtk'),
    spDef: (stats.spDef + item.spDef) * mult('spDef'),
    atkSpeed: stats.atkSpeed * (1 + item.atkSpeed) * mult('atkSpeed'),
    manaStart: Math.min(manaMax, stats.manaStart + item.mana),
    crit: Math.min(1, stats.crit + item.crit),
    critMult: items.reduce((sum, i) => sum + (madeItem(i)?.critMult ?? 0), stats.critMult),
  }
}

/** 하나 더 얻으면 몇 성이 되는지. 승급하지 않으면 null. 전투 중이라 아직 합치지 않은 것도 합쳐서 본다. */
export function upgradeTo(units: Unit[], defId: string): Star | null {
  const merged = mergeAll(units).units
  const count = (star: Star) => merged.filter((u) => u.defId === defId && u.star === star).length
  return count(1) !== 2 ? null : count(2) === 2 ? 3 : 2
}

export const samePos = (a: Pos, b: Pos): boolean =>
  a.zone === 'bench'
    ? b.zone === 'bench' && a.slot === b.slot
    : b.zone === 'board' && a.row === b.row && a.col === b.col

export function freeSlot(units: Unit[]): number | null {
  for (let slot = 0; slot < CONFIG.benchSize; slot++)
    if (!units.some((u) => samePos(u.pos, { zone: 'bench', slot }))) return slot
  return null
}

/** 같은 계열, 같은 별이 셋이면 하나로 합친다. 들고 있던 재료끼리도 완성품이 된다. 더 합칠 것이 없을 때까지 한다. */
export function mergeAll(units: Unit[]): { units: Unit[]; spareItems: ItemId[] } {
  let all = units
  const spareItems: ItemId[] = []
  for (const defId of new Set(units.map((u) => u.defId)))
    for (const star of [1, 2] as Star[])
      for (;;) {
        const same = all.filter((u) => u.defId === defId && u.star === star)
        if (same.length < 3) break
        const keep = same.find((u) => u.pos.zone === 'board') ?? same[0]
        const used = [keep, ...same.filter((u) => u !== keep)].slice(0, 3)
        // 하나씩 들려 주는 것과 같다. 재료끼리는 합쳐지고, 들 자리가 없으면 돌려준다.
        let items: ItemId[] = []
        for (const item of used.flatMap((u) => u.items)) {
          const next = equip(items, item)
          if (next) items = next
          else spareItems.push(item)
        }
        const merged: Unit = { ...keep, star: (star + 1) as Star, items }
        all = all.filter((u) => u === keep || !used.includes(u)).map((u) => (u === keep ? merged : u))
      }
  return { units: all, spareItems }
}

/** 유닛 n장을 벤치에 넣고 승급한다. 번호는 uid 부터 차례로 붙는다. 전투 중(fighting)에는 보드를 건드리지 않고 벤치끼리만 합친다. 넣을 자리가 없으면 null. */
export function addUnit(
  units: Unit[],
  defId: string,
  uid: number,
  fighting = false,
  n = 1,
): { units: Unit[]; spareItems: ItemId[] } | null {
  // 벤치가 가득 차면 -1번 칸에 잠시 두고, 승급으로 사라질 때만 받는다.
  const all = [...units]
  for (let i = 0; i < n; i++) all.push({ uid: uid + i, defId, star: 1, items: [], pos: { zone: 'bench', slot: freeSlot(all) ?? -1 } })
  const board = fighting ? all.filter((u) => u.pos.zone === 'board') : []
  const merged = mergeAll(all.filter((u) => !board.includes(u)))
  merged.units = [...board, ...merged.units]
  return merged.units.some((u) => u.pos.zone === 'bench' && u.pos.slot < 0) ? null : merged
}

/** 상점에 같은 카드가 offered 장일 때 한 번에 사는 수. 보통 1이고, 벤치가 가득 차면 합쳐져 들어갈 만큼이다. 살 수 없으면 0 */
export function buyCount(units: Unit[], defId: string, offered: number, fighting: boolean): number {
  for (let n = 1; n <= offered; n++) if (addUnit(units, defId, -n, fighting, n)) return n
  return 0
}

/** 3성을 만들어 상점에 더 나올 필요가 없는 계열. 전투가 끝나면 합쳐질 것도 넣는다. */
export const maxed = (units: Unit[]): Set<string> => new Set(mergeAll(units).units.filter((u) => u.star === 3).map((u) => u.defId))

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

/** 보드와 벤치를 오갈 때 갈 첫 빈칸. 보드에서는 근거리는 앞줄, 원거리는 뒷줄부터 찾는다. */
export function freeSpot(units: Unit[], unit: Unit): Pos | undefined {
  const rows = Array.from({ length: CONFIG.boardRows }, (_, row) => row)
  if (unitDef(unit.defId).stats.range > 1) rows.reverse()
  const spots: Pos[] =
    unit.pos.zone === 'board'
      ? Array.from({ length: CONFIG.benchSize }, (_, slot) => ({ zone: 'bench', slot }))
      : rows.flatMap((row) => Array.from({ length: CONFIG.boardCols }, (_, col): Pos => ({ zone: 'board', row, col })))
  return spots.find((to) => !units.some((u) => samePos(u.pos, to)))
}
