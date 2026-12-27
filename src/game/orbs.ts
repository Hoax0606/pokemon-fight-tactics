import { CONFIG, roundKind, stageOf } from '../data/config'
import { VITAMINS } from '../data/items'
import { ORB_LOOT, ORB_SETS } from '../data/orbs'
import { UNITS, unitDef, wildTeam } from '../data/units'
import { COLS, toBattleHex } from './hex'
import { combine } from './items'
import type { Rng } from './rng'
import { type Pool, weighted } from './shop'
import type { BattleResult, BoardPos, Hex, Orb, OrbLook, OrbSlot, Player } from './types'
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

/** 한 전투에서 야생 포켓몬이 쓰러진 칸과 때. 먼저 쓰러진 것부터다. 되살아났으면 마지막에 쓰러진 때로 본다. */
export function deathsOf({ events, survivors }: BattleResult, wilds: number): { from: Hex; t: number }[] {
  const at = new Map<number, Hex>()
  const fallen = new Map<number, { from: Hex; t: number }>()
  for (const e of events) {
    if (e.k === 'spawn' && e.side === 'b' && !e.clone) at.set(e.id, e.at)
    else if (e.k === 'move' && at.has(e.id)) at.set(e.id, e.to)
    else if (e.k === 'death' && at.has(e.id)) fallen.set(e.id, { from: at.get(e.id)!, t: e.t })
    else if (e.k === 'revive') fallen.delete(e.id)
  }
  return [...fallen.values()].sort((a, b) => a.t - b.t).slice(0, wilds - survivors.b)
}

/** 바닥에 흩어지는 골드 더미의 수 */
const PILES = 5
const place = ({ r, c }: Hex) => ({ x: c + (r % 2 ? 0.5 : 0), y: r * 0.87 })
const gap = (a: Hex, b: Hex) => {
  const [x, y] = [place(a).x - place(b).x, place(a).y - place(b).y]
  return x * x + y * y
}

/** 한 사람 몫의 구체를 채운다. 포켓몬은 여기서 풀에서 빠지고, 남은 카드가 없으면 그 값만큼 골드가 든다. fell 은 구체마다 떨어뜨린 야생 포켓몬이다. */
export function fillOrbs(slots: OrbSlot[], round: number, p: Player, pool: Pool, rng: Rng, fell?: { from: Hex; t: number }[]): Orb[] {
  const done = maxed(p.units)
  const next = round + 1
  const taken = roundKind(next) === 'wild' ? wildTeam(next).map((u) => toBattleHex(u.pos as BoardPos, 'b')) : []
  const free: Hex[] = Array.from({ length: CONFIG.boardRows * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS })).filter(
    (h) => !taken.some((t) => t.r === h.r && t.c === h.c),
  )
  return slots.map((slot, i) => {
    const look: OrbLook = slot === 'item' ? 'blue' : slot
    const from = fell?.[i].from
    const spot = from ? free.reduce((best, h, n) => (gap(h, from) < gap(free[best], from) ? n : best), 0) : rng.int(free.length)
    const orb: Orb = { id: i + 1, look, at: free.splice(spot, 1)[0], ...fell?.[i], gold: 0, units: [], items: [], removers: 0 }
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
export function openOrb(p: Player, orb: Orb, pool: Pool, nextUid: number, fighting = false): { player: Player; nextUid: number; sold: number[] } {
  const sold: number[] = []
  let { gold, units, items } = p
  gold += orb.gold
  if (orb.items.length) items = [...items, ...orb.items]
  for (const [i, id] of orb.units.entries()) {
    const added = maxed(units).has(id) ? null : addUnit(units, id, nextUid, fighting)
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

/** 트레이너가 닿았다. 구체면 열려서 포켓몬은 벤치로 가고, 골드와 아이템은 그 둘레에 흩어진다. 흩어진 것이면 받는다. */
export function pickUp(p: Player, orb: Orb, pool: Pool, nextUid: number, fighting: boolean): { player: Player; nextUid: number } {
  if (orb.look === 'loose') return openOrb(p, orb, pool, nextUid, fighting)
  const opened = openOrb({ ...p, orbs: [] }, { ...orb, gold: 0, items: [], removers: 0 }, pool, nextUid, fighting)
  const piles = Math.min(PILES, orb.gold)
  const loose: Pick<Orb, 'gold' | 'items' | 'removers'>[] = [
    ...Array.from({ length: piles }, (_, i) => ({ gold: Math.floor((orb.gold + i) / piles), items: [], removers: 0 })),
    ...orb.items.map((item) => ({ gold: 0, items: [item], removers: 0 })),
    ...Array.from({ length: orb.removers }, () => ({ gold: 0, items: [], removers: 1 })),
  ]
  const first = Math.max(...p.orbs!.map((o) => o.id)) + 1
  const orbs = [...p.orbs!.filter((o) => o !== orb), ...loose.map((o, i): Orb => ({ id: first + i, look: 'loose', at: orb.at, units: [], ...o }))]
  return { ...opened, player: { ...opened.player, orbs } }
}
