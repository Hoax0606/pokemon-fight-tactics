import { CONFIG, roundKind } from '../data/config'
import { ITEM, VITAMINS } from '../data/items'
import { UNITS, unitDef, wildTeam } from '../data/units'
import { simulate } from './battle/sim'
import { gainXp, income, lossDamage, nextStreak } from './economy'
import { combine, equip } from './items'
import { drawOrbs, fillOrbs, landOrbs, noRoom, openOrb, pickUp, settled } from './orbs'
import { Rng } from './rng'
import { type Pool, newPool, rollShop } from './shop'
import { afterCommand, afterFight, afterMerge, newTally } from './tally'
import type { Command, Fight, Gift, MatchState, Outcome, Player, Side, Unit, VitaminId } from './types'
import { addUnit, buyCount, copies, freeSpot, maxed, mergeAll, moveUnit, samePos, sellPrice } from './units'

const reject = (reason: string): Outcome => ({ ok: false, reason })

/** 이름이 7개면 0번이 사람, 8개면 모두 AI다. */
export function createMatch(seed: number, aiNames: string[]): MatchState {
  const rng = new Rng(seed)
  const names = aiNames.length === 7 ? [null, ...aiNames] : aiNames
  let pool = newPool()
  const players = names.map((ai, id): Player => {
    const first = rng.pick(UNITS.filter((u) => u.cost === 1 && pool[u.id] > 0)).id
    const rolled = rollShop(1, { ...pool, [first]: pool[first] - 1 }, [], rng)
    pool = rolled.pool
    return {
      id, human: ai === null, ai, hp: CONFIG.startHp, gold: income(1, 0, 0), level: 1, xp: 0, streak: 0,
      units: [{ uid: id + 1, defId: first, star: 1, items: [], pos: { zone: 'bench', slot: 0 } }],
      items: [], shop: rolled.shop, locked: false, met: [], place: null,
      ...(ai === null && { did: newTally() }),
    }
  })
  return { version: 3, rng: rng.seed, nextUid: names.length + 1, round: 1, phase: 'prep', players, pool, fights: [] }
}

/** 플레이어의 명령을 처리한다. 입력 상태는 바꾸지 않는다. */
export function apply(state: MatchState, playerId: number, cmd: Command): Outcome {
  const me = state.players[playerId]
  if (state.phase === 'over' || !me || me.place !== null) return reject('이미 끝난 판입니다')
  const done = (patch: Partial<Player>, rest: Partial<MatchState> = {}): Outcome => {
    const next = { ...me, ...patch }
    if (me.did) next.did = afterCommand(me.did, me, next, cmd)
    return { ok: true, state: { ...state, ...rest, players: state.players.map((p) => (p === me ? next : p)) } }
  }
  const fighting = state.phase === 'battle'
  const LOCKED = '전투 중에는 보드를 바꿀 수 없습니다'

  switch (cmd.t) {
    case 'buy': {
      const defId = me.shop[cmd.slot]
      if (!defId) return reject('빈 상점 칸입니다')
      const { cost } = unitDef(defId)
      if (me.gold < cost) return reject('골드가 부족합니다')
      // 벤치가 가득 차도 같은 카드를 함께 사서 합쳐지면 한 번에 산다.
      const same = me.shop.flatMap((id, i) => (id === defId && i !== cmd.slot ? [i] : []))
      const n = buyCount(me.units, defId, same.length + 1, fighting)
      if (!n) return reject('벤치가 가득 찼습니다')
      if (me.gold < cost * n) return reject('골드가 부족합니다')
      const added = addUnit(me.units, defId, state.nextUid, fighting, n)!
      const bought = [cmd.slot, ...same.slice(0, n - 1)]
      // 이 카드로 3성이 되면 상점에 남은 같은 카드는 풀로 돌려놓는다.
      const full = maxed(added.units).has(defId)
      const shop = me.shop.map((id, i) => (bought.includes(i) || (full && id === defId) ? null : id))
      const returned = me.shop.filter((id) => id === defId).length - shop.filter((id) => id === defId).length - n
      return done(
        {
          gold: me.gold - cost * n,
          units: added.units,
          items: [...me.items, ...added.spareItems],
          shop,
        },
        { nextUid: state.nextUid + n, pool: { ...state.pool, [defId]: state.pool[defId] + returned } },
      )
    }
    case 'sell': {
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (!unit) return reject('없는 유닛입니다')
      if (fighting && unit.pos.zone === 'board') return reject(LOCKED)
      return done(
        {
          gold: me.gold + sellPrice(unit),
          units: me.units.filter((u) => u !== unit),
          items: [...me.items, ...unit.items],
        },
        { pool: { ...state.pool, [unit.defId]: state.pool[unit.defId] + copies(unit) } },
      )
    }
    case 'move': {
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (fighting && (cmd.to.zone === 'board' || unit?.pos.zone === 'board')) return reject(LOCKED)
      if (unit && samePos(unit.pos, cmd.to)) return done({})
      const units = moveUnit(me.units, cmd.uid, cmd.to, me.level)
      return typeof units === 'string' ? reject(units) : done({ units })
    }
    case 'reroll': {
      if (me.gold < CONFIG.rerollCost) return reject('골드가 부족합니다')
      const rng = new Rng(state.rng)
      const { shop, pool } = rollShop(me.level, state.pool, me.shop, rng, maxed(me.units))
      return done({ gold: me.gold - CONFIG.rerollCost, shop, locked: false }, { pool, rng: rng.seed })
    }
    case 'buyXp':
      if (me.level >= CONFIG.maxLevel) return reject('이미 최대 레벨입니다')
      if (me.gold < CONFIG.xpCost) return reject('골드가 부족합니다')
      return done({ gold: me.gold - CONFIG.xpCost, ...gainXp(me.level, me.xp, CONFIG.xpGain) })
    case 'toggleLock':
      return done({ locked: !me.locked })
    case 'combine': {
      const [a, b] = [me.items[cmd.a], me.items[cmd.b]]
      const made = cmd.a !== cmd.b && a && b ? combine(a, b) : null
      if (!made) return reject('합칠 수 없는 아이템입니다')
      return done({ items: [...me.items.filter((_, i) => i !== cmd.a && i !== cmd.b), made] })
    }
    case 'pick': {
      const item = me.offer?.[cmd.index]
      if (!item) return reject('고를 수 없는 아이템입니다')
      return done({ items: [...me.items, item], offer: undefined })
    }
    case 'collect': {
      const orb = me.orbs?.find((o) => o.id === cmd.id)
      if (!orb) return reject('이미 주운 구체입니다')
      if (noRoom(me, orb, fighting)) return reject('벤치에 자리가 없습니다')
      const pool = { ...state.pool }
      const { player, nextUid } = pickUp(me, orb, pool, state.nextUid, fighting)
      return done(player, { pool, nextUid })
    }
    case 'unequip': {
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (fighting && unit?.pos.zone === 'board') return reject(LOCKED)
      if (!me.removers || !unit?.items.length) return reject('뺄 아이템이 없습니다')
      return done({
        removers: me.removers - 1,
        items: [...me.items, ...unit.items],
        units: me.units.map((u) => (u === unit ? { ...u, items: [] } : u)),
      })
    }
    case 'equip': {
      const item = me.items[cmd.item]
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (!item || !unit) return reject('장착할 수 없습니다')
      const items = equip(unit.items, item)
      if (!items) return reject(`아이템은 ${CONFIG.maxItems}개까지 들 수 있습니다`)
      const patch: Partial<Player> = {
        items: me.items.filter((_, i) => i !== cmd.item),
        units: me.units.map((u) => (u === unit ? { ...u, items } : u)),
      }
      const old = fighting && unit.pos.zone === 'board' && cmd.at !== undefined && !state.paid ? state.fights.find((f) => f.a === me.id) : undefined
      if (!old) return done(patch)
      // 싸우는 유닛에게 주면 그때부터의 전투를 다시 계산한다. 이미 떨어진 구체는 그대로다.
      const gift = { t: Math.floor(cmd.at!) + CONFIG.giftTicks, uid: unit.uid, items }
      const fight = fightOf(old, old.seed, old.teams, me.human, [...old.gifts, gift])
      if (old.b === null && me.orbs) patch.orbs = landOrbs(me.orbs, fight.result, state.round, gift.t)
      return done(patch, { fights: state.fights.map((f) => (f === old ? fight : f)) })
    }
  }
}

/** 레벨보다 적게 배치했으면 벤치 왼쪽부터 채운다. 근접은 앞줄, 원거리는 뒷줄부터 놓는다. */
export function fillBoard(p: Player): Unit[] {
  let units = p.units
  const slot = (u: Unit) => (u.pos.zone === 'bench' ? u.pos.slot : -1)
  const waiting = units.filter((u) => u.pos.zone === 'bench').sort((a, b) => slot(a) - slot(b))
  for (const u of waiting) {
    if (units.filter((x) => x.pos.zone === 'board').length >= p.level) break
    const to = freeSpot(units, u)!
    units = units.map((x) => (x === u ? { ...x, pos: to } : x))
  }
  return units
}

type Pair = Pick<Fight, 'a' | 'b' | 'ghost'>

/** 여덟 전투를 한꺼번에 계산하면 화면이 멈춘다. 결과는 처음 볼 때 계산하고, 씨앗이 같으니 언제 계산해도 같다. */
function fightOf({ a, b, ghost }: Pair, seed: number, teams: Fight['teams'], record: boolean, gifts: Gift[] = []): Fight {
  let result: Fight['result'] | undefined
  return {
    a, b, ghost, seed, teams, gifts,
    get result() {
      return (result ??= simulate({ units: teams.a }, { units: teams.b }, seed, record, gifts))
    },
  }
}

/** 저장했던 전투를 되살린다. */
export const reviveFight = (f: Fight, human: boolean): Fight => fightOf(f, f.seed, f.teams, human, f.gifts)

/** 기록하지 않은 전투를 같은 씨앗으로 다시 계산해 사건까지 얻는다. */
export const replay = ({ teams, seed, gifts }: Fight): Fight['result'] => simulate({ units: teams.a }, { units: teams.b }, seed, true, gifts)

/** 되도록 피하는 최근 상대의 수. 롤토체스는 7명이면 4명, 6명이면 3명이다. 나머지는 거기에 맞춰 이었다. [임시] */
const avoided = (alive: number) => Math.max(0, alive - 3)

/** 최근 상대를 가장 적게 다시 만나는 짝짓기를 모두 찾는다. 홀수면 한 명이 다른 생존자의 복제와 싸운다. */
function pairings(players: Player[]): Pair[][] {
  const recent = new Map(players.map((p) => [p.id, avoided(players.length) ? (p.met ?? []).slice(-avoided(players.length)) : []]))
  const again = (a: number, b: number) => Number(recent.get(a)!.includes(b))
  let best: Pair[][] = []
  let least = Infinity
  const walk = (left: number[], pairs: Pair[], repeats: number) => {
    if (repeats > least) return
    if (!left.length) {
      if (repeats < least) [best, least] = [[], repeats]
      best.push(pairs)
      return
    }
    const [a, ...rest] = left
    for (const b of rest) walk(rest.filter((id) => id !== b), [...pairs, { a, b, ghost: false }], repeats + (again(a, b) || again(b, a)))
  }
  const ids = players.map((p) => p.id)
  if (ids.length % 2 === 0) walk(ids, [], 0)
  else
    for (const odd of ids)
      for (const copy of ids) if (copy !== odd) walk(ids.filter((id) => id !== odd), [{ a: odd, b: copy, ghost: true }], again(odd, copy))
  return best
}

/** 다음 대전에서 만날 수 있는 사람들 */
export function nextFoes(players: Player[], id: number): number[] {
  const found = new Set<number>()
  for (const pairs of pairings(players.filter((p) => p.place === null)))
    for (const { a, b, ghost } of pairs) {
      if (a === id) found.add(b!)
      if (b === id && !ghost) found.add(a)
    }
  return [...found]
}

/** 사람은 늘 앞(a)에 선다. 사람의 번호가 가장 작아서 저절로 그렇게 된다. */
const pairUp = (players: Player[], rng: Rng): Pair[] => rng.pick(pairings(players))

function startBattle(state: MatchState): MatchState {
  const rng = new Rng(state.rng)
  const players = state.players.map((p) => (p.place === null ? { ...p, units: fillBoard(p), ...(p.orbs && { orbs: p.orbs.map(settled) }) } : p))
  const fighting = players.filter((p) => p.place === null)
  const wild = roundKind(state.round) === 'wild'
  const pairs: Pair[] = wild
    ? fighting.map((p) => ({ a: p.id, b: null, ghost: false }))
    : pairUp(fighting, rng)
  const fights = pairs.map((pair): Fight => {
    const { units, human } = players[pair.a]
    return fightOf(pair, rng.int(0x7fffffff), { a: units, b: pair.b === null ? wildTeam(state.round) : players[pair.b].units }, human)
  })
  if (!wild) return { ...state, rng: rng.seed, phase: 'battle', players, fights }
  // 어느 야생 포켓몬이 어떤 색 구체를 지녔는지는 모두에게 같고, 쓰러뜨린 것만 떨어진다. 한 라운드의 야생은 한 가지라 몇 번째로 쓰러졌는지만 본다.
  const [now, ...later] = state.loot ?? drawOrbs(state.round, rng)
  const wilds = wildTeam(state.round).length
  const drops = now.map((slot) => ({ slot, from: rng.int(wilds) }))
  const pool = { ...state.pool }
  // 사람의 것은 싸우는 동안 바닥에 떨어지므로 미리 모두 채워 둔다. 싸우는 중에 아이템을 주어 더 쓰러뜨릴 수도 있다. AI 는 정산할 때 받는다.
  for (const [i, p] of players.entries()) {
    if (!p.human || p.place !== null) continue
    const left = p.orbs ?? []
    const after = Math.max(0, ...left.map((o) => o.id))
    const orbs = fillOrbs(now, state.round, p, pool, rng).map((o, n) => ({ ...o, id: after + o.id, nth: drops[n].from, t: Infinity }))
    players[i] = { ...p, orbs: landOrbs([...left, ...orbs], fights.find((f) => f.a === p.id)!.result, state.round) }
  }
  const begun: MatchState = { ...state, rng: rng.seed, phase: 'battle', players, fights, pool, drops }
  if (later.length) begun.loot = later
  else delete begun.loot
  return begun
}

/** 승부가 나면 이긴 사람에게 승리 골드를 먼저 준다. 다음 라운드의 이자는 이 골드까지 넣어 계산한다. */
export function payWins(state: MatchState): MatchState {
  if (state.phase !== 'battle' || state.paid) return state
  const won = (id: number) =>
    state.fights.some((f) => (f.a === id && f.result.winner === 'a') || (f.b === id && !f.ghost && f.result.winner === 'b'))
  const gold = roundKind(state.round) === 'pvp' ? CONFIG.winGold : 0
  return { ...state, paid: true, players: state.players.map((p) => (gold && won(p.id) ? { ...p, gold: p.gold + gold } : p)) }
}

/** 그 편이 이 전투에서 잃는 체력. 이겼으면 0, 비기면 둘 다 잃는다. */
export function hpLoss(round: number, { result }: Fight, side: Side): number {
  return result.winner === side ? 0 : lossDamage(round, result.survivors[side === 'a' ? 'b' : 'a'])
}

/** 이번 전투에서 저마다 잃는 체력. 복제의 주인은 잃지 않는다. */
export function hpLosses({ round, fights }: Pick<MatchState, 'round' | 'fights'>): Map<number, number> {
  const lost = new Map<number, number>()
  for (const f of fights) {
    lost.set(f.a, hpLoss(round, f, 'a'))
    if (f.b !== null && !f.ghost) lost.set(f.b, hpLoss(round, f, 'b'))
  }
  return lost
}

/** 전투 결과를 적용한다. */
function settle(before: MatchState): MatchState {
  const { paid: _, drops = [], ...state } = payWins(before)
  const rng = new Rng(state.rng)
  const pvp = roundKind(state.round) === 'pvp'
  const players = state.players.map((p) => ({ ...p }))
  /** 저마다 쓰러뜨린 야생 포켓몬의 수 */
  const beaten = new Map<number, number>()
  const lost = hpLosses(state)

  for (const fight of state.fights) {
    const { a, b, ghost, result } = fight
    const sides: [number, Side, number | null][] = [[a, 'a', b]]
    if (b !== null && !ghost) sides.push([b, 'b', a])
    for (const [id, side, foe] of sides) {
      const p = players[id]
      const won = result.winner === side
      p.hp = Math.max(0, p.hp - lost.get(id)!)
      if (p.human) p.history = [...(p.history ?? []), { round: state.round, foe, won }]
      if (pvp) {
        p.streak = nextStreak(p.streak, won)
        if (foe !== null) p.met = [...(p.met ?? []), foe]
      } else beaten.set(id, wildTeam(state.round).length - result.survivors.b)
      if (p.did) p.did = afterFight(p.did, fight.teams[side], p, won, pvp)
    }
  }

  // 함께 탈락하면 전투 전 체력이 높은 쪽, 같으면 id가 작은 쪽이 앞선다.
  const pool: Pool = { ...state.pool }
  // 쓰러뜨리지 못한 야생 포켓몬의 구체는 사라진다.
  for (const p of players) {
    for (const o of p.orbs ?? []) if (o.t === Infinity) for (const id of o.units) pool[id]++
    if (p.orbs) p.orbs = p.orbs.filter((o) => o.t !== Infinity)
  }
  const survivors = players.filter((p) => p.place === null && p.hp > 0)
  players
    .filter((p) => p.place === null && p.hp <= 0)
    .sort((x, y) => state.players[y.id].hp - state.players[x.id].hp || x.id - y.id)
    .forEach((p, i) => {
      p.place = survivors.length + 1 + i
      for (const u of p.units) pool[u.defId] += copies(u)
      for (const id of p.shop) if (id) pool[id]++
      for (const o of p.orbs ?? []) for (const id of o.units) pool[id]++
      p.last = { round: state.round, units: p.units }
      p.orbs = []
      p.units = []
      p.shop = p.shop.map(() => null)
    })

  const over = survivors.length <= 1
  if (over) survivors.sort((x, y) => y.hp - x.hp || x.id - y.id).forEach((p, i) => (p.place = i + 1))
  if (!pvp && !over)
    for (const p of survivors) if (!p.human) p.orbs = fillOrbs(drops.filter((d) => d.from < (beaten.get(p.id) ?? 0)).map((d) => d.slot), state.round, p, pool, rng)
  const done: MatchState = { ...state, rng: rng.seed, players, pool, fights: [] }
  if (over) return { ...done, phase: 'over' }
  return nextRound(gather(done))
}

/** AI 는 구체를 바로 모두 줍는다. 사람의 것은 주울 때까지 바닥에 남는다. */
function gather(state: MatchState): MatchState {
  const pool = { ...state.pool }
  let { nextUid } = state
  const players = state.players.map((p) => {
    if (!p.human) for (const orb of p.orbs ?? []) ({ player: p, nextUid } = openOrb(p, orb, pool, nextUid))
    return p
  })
  return { ...state, players, pool, nextUid }
}

function offerItems(rng: Rng): VitaminId[] {
  const left = [...VITAMINS]
  return Array.from({ length: CONFIG.offerSize }, () => left.splice(rng.int(left.length), 1)[0])
}

function nextRound(state: MatchState): MatchState {
  const rng = new Rng(state.rng)
  const round = state.round + 1
  let pool = state.pool
  const players = state.players.map((p) => {
    if (p.place !== null) return p
    const eggs = roundKind(state.round) === 'item' ? 0 : p.units.filter((u) => u.pos.zone === 'board').flatMap((u) => u.items).filter((i) => i === 'hp+hp').length
    // 골드 수입처럼 아이템 라운드에 들어갈 때는 주지 않고, 나온 다음 라운드에 준다.
    const auto = roundKind(round) === 'item' ? 0 : CONFIG.autoXp
    const { level, xp } = gainXp(p.level, p.xp, auto + eggs * ITEM.eggXp)
    // 전투 중에 산 유닛은 여기서 보드의 유닛과 합쳐진다.
    const { units, spareItems } = mergeAll(p.units)
    let shop = p.shop
    if (!p.locked) ({ shop, pool } = rollShop(level, pool, p.shop, rng, maxed(units)))
    // 아이템 라운드에 고르지 않았으면 첫 번째를 준다.
    const items = [...p.items, ...spareItems, ...(p.offer?.slice(0, 1) ?? [])]
    const next: Player = { ...p, level, xp, units, items, shop, locked: false, gold: p.gold + income(round, p.gold, p.streak) }
    delete next.offer
    if (p.did) next.did = afterMerge(p.did, p, { units, items: [...p.items, ...spareItems] })
    if (roundKind(round) === 'item') {
      next.offer = offerItems(rng)
      next.removers = (p.removers ?? 0) + 1
    }
    return next
  })
  return { ...state, rng: rng.seed, round, phase: 'prep', players, pool, fights: [] }
}

/** 준비 단계면 전투를 시작하고, 전투 단계면 결과를 적용해 다음 라운드로 간다. */
export function advance(state: MatchState): MatchState {
  if (state.phase === 'over') return state
  if (state.phase === 'battle') return settle(state)
  return roundKind(state.round) === 'item' ? nextRound(state) : startBattle(state)
}
