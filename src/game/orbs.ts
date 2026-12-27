import { CONFIG, roundKind, stageOf } from '../data/config'
import { VITAMINS } from '../data/items'
import { ORB_LOOT, ORB_SETS } from '../data/orbs'
import { UNITS, unitDef, wildTeam } from '../data/units'
import { COLS, toBattleHex } from './hex'
import { combine } from './items'
import type { Rng } from './rng'
import { type Pool, weighted } from './shop'
import type { BoardPos, Hex, Orb, OrbLook, OrbSlot, Player } from './types'
import { addUnit, maxed } from './units'

/** 이 스테이지에 남은 야생 라운드마다 나올 구체. 모두에게 같다. */
export function drawOrbs(round: number, rng: Rng): OrbSlot[][] {
  const { stage, step, size } = stageOf(round)
  const { items, grey = 0, blue = 0, gold = 0 } = weighted(ORB_SETS[Math.min(stage, ORB_SETS.length) - 1], (s) => s.weight, rng)!
  const many = (kind: OrbSlot, n: number) => Array<OrbSlot>(n).fill(kind)
  const rounds: OrbSlot[][] = Array.from({ length: stage === 1 ? size - step + 1 : 1 }, () => [])
  ;[...many('item', items), ...many('gold', gold), ...many('blue', blue), ...many('grey', grey)].forEach((o, i) => rounds[i % rounds.length].push(o))
  return rounds
}

/** 한 사람 몫의 구체를 채운다. 포켓몬은 여기서 풀에서 빠지고, 남은 카드가 없으면 그 값만큼 골드가 든다. */
export function fillOrbs(slots: OrbSlot[], round: number, p: Player, pool: Pool, rng: Rng): Orb[] {
  const done = maxed(p.units)
  const next = round + 1
  const taken = roundKind(next) === 'wild' ? wildTeam(next).map((u) => toBattleHex(u.pos as BoardPos, 'b')) : []
  const free: Hex[] = Array.from({ length: CONFIG.boardRows * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS })).filter(
    (h) => !taken.some((t) => t.r === h.r && t.c === h.c),
  )
  return slots.map((slot, i) => {
    const look: OrbLook = slot === 'item' ? 'blue' : slot
    const orb: Orb = { id: i + 1, look, at: free.splice(rng.int(free.length), 1)[0], gold: 0, units: [], items: [], removers: 0 }
    if (slot === 'item') return { ...orb, items: [rng.pick(VITAMINS)] }
    const { stage } = stageOf(round)
    const { loot } = ORB_LOOT[look].findLast((t) => stage >= t.from)!
    const { gold = 0, units = [], items = 0, made = 0, removers = 0 } = weighted(loot, (l) => l.weight, rng)!
    orb.gold = gold
    orb.removers = removers
    for (const cost of units) {
      const def = weighted(UNITS.filter((u) => u.cost === cost && !done.has(u.id)), (u) => pool[u.id], rng)
      if (!def) orb.gold += cost
      else {
        pool[def.id]--
        orb.units.push(def.id)
      }
    }
    for (let n = 0; n < items; n++) orb.items.push(rng.pick(VITAMINS))
    for (let n = 0; n < made; n++) orb.items.push(combine(rng.pick(VITAMINS), rng.pick(VITAMINS))!)
    return orb
  })
}

/** 구체를 줍는다. 벤치에 자리가 없거나 이미 3성인 포켓몬은 풀로 돌아가고 그 값만큼 골드를 받는다. sold는 골드로 받은 것이 orb.units의 몇 번째인지다. 풀은 그 자리에서 고친다. */
export function openOrb(p: Player, orb: Orb, pool: Pool, nextUid: number): { player: Player; nextUid: number; sold: number[] } {
  const sold: number[] = []
  let { gold, units, items } = p
  gold += orb.gold
  if (orb.items.length) items = [...items, ...orb.items]
  for (const [i, id] of orb.units.entries()) {
    const added = maxed(units).has(id) ? null : addUnit(units, id, nextUid)
    if (added) {
      units = added.units
      items = [...items, ...added.spareItems]
      nextUid++
    } else {
      sold.push(i)
      gold += unitDef(id).cost
      pool[id]++
    }
  }
  // 3성이 된 포켓몬은 상점에서도 거둔다.
  const full = maxed(units)
  const shop = p.shop.map((id) => {
    if (!id || !full.has(id)) return id
    pool[id]++
    return null
  })
  const player: Player = { ...p, gold, units, items, shop, orbs: p.orbs!.filter((o) => o !== orb) }
  if (orb.removers) player.removers = (p.removers ?? 0) + orb.removers
  return { player, nextUid, sold }
}
