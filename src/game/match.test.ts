import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { UNITS, unitDef } from '../data/units'
import { advance, apply, createMatch, hpLoss } from './match'
import { Rng } from './rng'
import type { Command, MatchState, Player, Pos, Unit } from './types'
import { newPool } from './shop'
import { copies } from './units'

const AIS = ['1', '2', '3', '4', '5', '6', '7']
const A = UNITS[0].id
const make = (patch: Partial<Player> = {}): MatchState => {
  const s = createMatch(1, AIS)
  return { ...s, players: s.players.map((p) => (p.id === 0 ? { ...p, ...patch } : p)) }
}
const unit = (uid: number, pos: Pos, patch: Partial<Unit> = {}): Unit => ({ uid, defId: A, star: 1, items: [], pos, ...patch })
const bench = (slot: number): Pos => ({ zone: 'bench', slot })
const run = (s: MatchState, cmd: Command) => {
  const before = JSON.stringify(s)
  const r = apply(s, 0, cmd)
  expect(JSON.stringify(s)).toBe(before)
  return r
}
const ok = (s: MatchState, cmd: Command) => {
  const r = run(s, cmd)
  if (!r.ok) throw new Error(r.reason)
  return { s: r.state, me: r.state.players[0] }
}
const rejected = (s: MatchState, cmd: Command) => {
  const r = run(s, cmd)
  expect(r.ok, JSON.stringify(cmd)).toBe(false)
  if (!r.ok) expect(r.reason).toMatch(/[가-힣]/)
}

/** 풀, 상점, 보유 유닛을 계열별로 더한다. */
export const stock = (s: MatchState): Record<string, number> => {
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
  }
  return sum
}

test('새 판은 8명이 상점과 첫 수입을 받고 시작한다', () => {
  const s = createMatch(1, AIS)
  expect(s.players.map((p) => p.human)).toEqual([true, ...AIS.map(() => false)])
  for (const p of s.players) {
    expect(p).toMatchObject({ hp: CONFIG.startHp, level: 1, gold: CONFIG.incomeByRound[0], place: null })
    expect(p.shop.every(Boolean)).toBe(true)
  }
  expect(stock(s)).toEqual(newPool())
  expect(createMatch(1, AIS)).toEqual(s)
  expect(createMatch(1, [...AIS, '8']).players.some((p) => p.human)).toBe(false)
  expect(JSON.parse(JSON.stringify(s))).toEqual(s)
})

test('구매하면 골드를 내고 벤치에 유닛이 생기며 상점 칸이 빈다', () => {
  const s = make({ gold: 10, units: [] })
  const id = s.players[0].shop[2]!
  const { me } = ok(s, { t: 'buy', slot: 2 })
  expect(me.gold).toBe(10 - unitDef(id).cost)
  expect(me.shop[2]).toBeNull()
  expect(me.units).toMatchObject([{ defId: id, star: 1, pos: bench(0) }])
})

test('할 수 없는 명령은 이유와 함께 거절한다', () => {
  const poor = make({ gold: 0, units: [unit(50, bench(0))], items: ['hp', 'hp+atk'] })
  rejected(poor, { t: 'buy', slot: 0 })
  rejected(poor, { t: 'reroll' })
  rejected(poor, { t: 'buyXp' })
  rejected(poor, { t: 'sell', uid: 999 })
  rejected(poor, { t: 'move', uid: 999, to: bench(1) })
  rejected(poor, { t: 'combine', a: 0, b: 0 })
  rejected(poor, { t: 'combine', a: 0, b: 1 })
  rejected(poor, { t: 'combine', a: 0, b: 7 })
  rejected(poor, { t: 'equip', item: 9, uid: 50 })
  rejected(poor, { t: 'equip', item: 0, uid: 999 })
  const rich = make({ gold: 99, shop: [null, null, null, null, null] })
  rejected(rich, { t: 'buy', slot: 0 })
  rejected(rich, { t: 'buy', slot: 9 })
  rejected(make({ gold: 99, level: CONFIG.maxLevel }), { t: 'buyXp' })
  rejected(make({ gold: 99, place: 5 }), { t: 'reroll' })
  rejected({ ...make({ gold: 99 }), phase: 'over' }, { t: 'reroll' })
})

test('벤치가 가득 차 살 수 없으면 골드를 쓰지 않는다', () => {
  const others = UNITS.slice(1, 1 + CONFIG.benchSize).map((u, i) => unit(50 + i, bench(i), { defId: u.id }))
  rejected(make({ gold: 50, units: others, shop: [A, null, null, null, null] }), { t: 'buy', slot: 0 })
})

test('리롤은 진열을 풀에 돌려놓고 새로 채우며 잠금을 푼다', () => {
  const s = make({ gold: 10, locked: true })
  const { s: next, me } = ok(s, { t: 'reroll' })
  expect(me.gold).toBe(10 - CONFIG.rerollCost)
  expect(me.locked).toBe(false)
  expect(stock(next)).toEqual(stock(s))
})

test('경험치를 사고 잠금을 바꾼다', () => {
  const { me } = ok(make({ gold: 10 }), { t: 'buyXp' })
  expect(me).toMatchObject({ gold: 10 - CONFIG.xpCost, level: 3, xp: 0 })
  expect(ok(make(), { t: 'toggleLock' }).me.locked).toBe(true)
})

test('판매하면 골드, 아이템, 풀이 돌아온다', () => {
  const s = make({ gold: 0, units: [unit(50, bench(0), { star: 2, items: ['hp', 'mana+mana'] })] })
  const { s: next, me } = ok(s, { t: 'sell', uid: 50 })
  expect(me).toMatchObject({ gold: 3, units: [], items: ['hp', 'mana+mana'] })
  expect(stock(next)).toEqual(stock(s))
})

test('아이템을 합치고 장착한다', () => {
  const s = make({ items: ['atk', 'def', 'hp'], units: [unit(50, bench(0))] })
  const { s: s2, me } = ok(s, { t: 'combine', a: 0, b: 2 })
  expect(me.items).toEqual(['def', 'hp+atk'])
  const { me: done } = ok(s2, { t: 'equip', item: 1, uid: 50 })
  expect(done.items).toEqual(['def'])
  expect(done.units[0].items).toEqual(['hp+atk'])
})

test('무작위 명령 5000개를 해도 골드는 음수가 아니고 유닛 총수가 같다', () => {
  const rng = new Rng(4)
  let s = createMatch(2, AIS)
  s = { ...s, players: s.players.map((p) => ({ ...p, gold: 400, items: ['hp', 'atk', 'def', 'mana'] })) }
  let done = 0
  for (let i = 0; i < 5000; i++) {
    const id = rng.int(8)
    const p = s.players[id]
    const uid = p.units.length ? rng.pick(p.units).uid : 0
    const to: Pos = rng.int(2) ? bench(rng.int(10)) : { zone: 'board', row: rng.int(5), col: rng.int(8) }
    const cmd = rng.pick<Command>([
      { t: 'buy', slot: rng.int(6) }, { t: 'buy', slot: rng.int(6) }, { t: 'reroll' }, { t: 'sell', uid },
      { t: 'move', uid, to }, { t: 'buyXp' }, { t: 'toggleLock' }, { t: 'equip', item: rng.int(4), uid },
      { t: 'combine', a: rng.int(4), b: rng.int(4) },
    ])
    const r = apply(s, id, cmd)
    if (r.ok) [s, done] = [r.state, done + 1]
  }
  expect(done).toBeGreaterThan(1000)
  expect(stock(s)).toEqual(newPool())
  for (const p of s.players) {
    expect(p.gold).toBeGreaterThanOrEqual(0)
    expect(p.units.filter((u) => u.pos.zone === 'board').length).toBeLessThanOrEqual(p.level)
    expect(new Set(p.units.map((u) => JSON.stringify(u.pos))).size).toBe(p.units.length)
  }
  const uids = s.players.flatMap((p) => p.units.map((u) => u.uid))
  expect(new Set(uids).size).toBe(uids.length)
})

test('구매로 승급할 때 넘친 아이템은 가방으로 돌아온다', () => {
  const s = make({
    gold: 10, items: [], shop: [A, null, null, null, null],
    units: [unit(50, bench(0), { items: ['hp+hp', 'atk+atk'] }), unit(51, bench(1), { items: ['def+def', 'hp+atk'] })],
  })
  const { me } = ok(s, { t: 'buy', slot: 0 })
  expect(me.units).toMatchObject([{ star: 2, items: ['hp+hp', 'atk+atk', 'def+def'] }])
  expect(me.items).toEqual(['hp+atk'])
})

test('전투를 시작할 때는 아무 전투도 계산하지 않고, 결과를 처음 볼 때 한 번만 계산한다', () => {
  const s = advance(createMatch(3, ['불씨', '물결', '새싹', '번개', '바위', '달빛', '이빨']))
  expect(s.fights).toHaveLength(8)
  for (const f of s.fights) {
    expect(Object.getOwnPropertyDescriptor(f, 'result')?.get).toBeTypeOf('function')
    expect(f.result).toBe(f.result)
  }
})

test('전투 끝에 보여 줄 체력 손실은 실제로 깎이는 값과 같다', () => {
  let s = createMatch(3, AIS)
  s = { ...s, round: 5, players: s.players.map((p) => ({ ...p, units: p.id < 5 ? [unit(100 + p.id, { zone: 'board', row: 0, col: 3 })] : [] })) }
  const battle = advance(s)
  const after = advance(battle)
  let lost = 0
  for (const f of battle.fights) {
    const sides = f.b === null || f.ghost ? (['a'] as const) : (['a', 'b'] as const)
    for (const side of sides) {
      const id = f[side]!
      expect(battle.players[id].hp - after.players[id].hp).toBe(hpLoss(battle.round, f, side))
      lost += hpLoss(battle.round, f, side)
    }
  }
  expect(lost).toBeGreaterThan(0)
})

test('벤치가 가득 차도 상점의 같은 카드를 함께 사서 별이 오르면 한 번에 산다', () => {
  // 보드와 벤치에 2성 둘, 1성 하나. 두 장을 더하면 3성이 된다.
  const others = UNITS.slice(1, CONFIG.benchSize - 1).map((u, i) => unit(50 + i, bench(i), { defId: u.id }))
  const mine = [unit(1, { zone: 'board', row: 0, col: 0 }, { star: 2 }), unit(2, bench(7), { star: 2 }), unit(3, bench(8))]
  const s = make({ gold: 50, units: [...mine, ...others], shop: [A, null, A, null, null] })
  expect(s.players[0].units.filter((u) => u.pos.zone === 'bench')).toHaveLength(CONFIG.benchSize)
  const { s: after, me } = ok(s, { t: 'buy', slot: 2 })
  expect(me.gold).toBe(50 - 2 * unitDef(A).cost)
  expect(me.shop.filter(Boolean)).toEqual([])
  expect(me.units.filter((u) => u.defId === A)).toMatchObject([{ uid: 1, star: 3 }])
  expect(new Set(me.units.map((u) => u.uid)).size).toBe(me.units.length)
  expect(stock(after)).toEqual(stock(s))
  // 한 장 값만 있거나 한 장만 있으면 사지 못하고, 자리가 있으면 한 장만 산다.
  rejected(make({ gold: unitDef(A).cost, units: [...mine, ...others], shop: [A, null, A, null, null] }), { t: 'buy', slot: 0 })
  rejected(make({ gold: 50, units: [...mine, ...others], shop: [A, null, null, null, null] }), { t: 'buy', slot: 0 })
  expect(ok(make({ gold: 50, units: [...mine, ...others.slice(1)], shop: [A, null, A, null, null] }), { t: 'buy', slot: 0 }).me.shop[2]).toBe(A)
  // 새로 셋을 사도 놓을 자리가 없으면 사지 못한다.
  const full = UNITS.slice(1, 1 + CONFIG.benchSize).map((u, i) => unit(50 + i, bench(i), { defId: u.id }))
  rejected(make({ gold: 50, units: full, shop: [A, A, A, null, null] }), { t: 'buy', slot: 0 })
})
