import { expect, test } from 'vitest'
import { BattlePlayer } from '../board/player'
import { CONFIG } from '../data/config'
import { UNITS, wildTeam } from '../data/units'
import { simulate } from './battle/sim'
import { advance, apply, createMatch, replay } from './match'
import { noRoom } from './orbs'
import { newPool } from './shop'
import type { ItemId, MatchState, Orb, Player, Unit } from './types'
import { copies } from './units'

const board = (n: number, cost = 2): Unit[] =>
  UNITS.filter((u) => u.cost === cost).slice(0, n).map((d, i) => ({ uid: 900 + i, defId: d.id, star: 1, items: [], pos: { zone: 'board', row: 0, col: i } }))
const at = (round: number, seed: number, patch: Partial<Player>): MatchState => {
  const s = createMatch(seed, ['1', '2', '3', '4', '5', '6', '7'])
  return { ...s, round, players: s.players.map((p) => ({ ...p, level: 3, units: board(3).map((u) => ({ ...u, uid: u.uid + p.id * 10 })), items: [], ...(p.id ? {} : patch) })) }
}
const mine = (s: MatchState) => s.fights.find((f) => f.a === 0)!
const give = (s: MatchState, uid: number, tick: number, item = 0) => {
  const r = apply(s, 0, { t: 'equip', item, uid, at: tick })
  if (!r.ok) throw new Error(r.reason)
  return r.state
}
const setup = (units: Unit[]) => ({ units })

test('싸우는 중에 준 아이템은 그 전투에 바로 듣고, 그전에 일어난 일은 바꾸지 않는다', () => {
  let changed = 0
  for (let seed = 1; seed < 15; seed++) {
    const s = advance(at(4, seed, { items: ['atk+atk'] }))
    const old = mine(s).result
    const next = give(s, 900, 60)
    const now = mine(next).result
    const t = 60 + CONFIG.giftTicks
    expect(now.events.filter((e) => e.t < t)).toEqual(old.events.filter((e) => e.t < t))
    const worn = now.events.find((e) => e.k === 'gear')
    if (old.ticks > t && old.events.every((e) => e.k !== 'death' || e.id !== 0 || e.t >= t)) expect(worn).toMatchObject({ t, id: 0, items: ['atk+atk'] })
    if (JSON.stringify(now.events) !== JSON.stringify(old.events)) changed++
    expect(next.players[0]).toMatchObject({ items: [] })
    expect(next.players[0].units.find((u) => u.uid === 900)!.items).toEqual(['atk+atk'])
    // 다른 전투는 그대로다.
    for (const f of next.fights) if (f.a !== 0) expect(s.fights).toContain(f)
  }
  expect(changed).toBeGreaterThan(8)
})

test('차례로 준 재료는 합쳐지고, 보는 사람이 다시 계산해도 결과가 같다', () => {
  let s = advance(at(4, 3, { items: ['hp', 'def'] }))
  const before = s
  s = give(s, 900, 20)
  s = give(s, 900, 40)
  const gear = mine(s).result.events.flatMap((e) => (e.k === 'gear' ? [e.items] : []))
  expect(gear).toEqual([['hp'], ['hp+def']])
  expect(replay(mine(s)).events).toEqual(mine(s).result.events)
  // 내 보드를 복제한 전투는 시작할 때의 모습으로 싸운다.
  for (const f of s.fights) if (f.a !== 0) expect(replay(f).ticks).toBe(before.fights.find((x) => x.a === f.a)!.result.ticks)
})

test('싸우는 중에 체력과 기력을 올리는 아이템을 받으면 그만큼 바로 는다', () => {
  const [a, b] = [setup(board(1, 5)), setup(board(1, 1))]
  const wear = (items: ItemId[]) => simulate(a, b, 1, true, [{ t: 1, uid: 900, items }]).events
  const spawn = simulate(a, b, 1).events.find((e) => e.k === 'spawn')!
  const hp = wear(['hp']).find((e) => e.k === 'gear')!
  expect(hp.maxHp).toBeGreaterThan(spawn.hp)
  expect(hp.hp).toBe(hp.maxHp)
  const full = wear(['def+mana']).findLast((e) => e.k === 'mana' && e.t === 1 && e.id === 0)
  const { mana } = UNITS.find((u) => u.id === a.units[0].defId)!.skill
  expect(full).toMatchObject({ mana })
})

test('승부가 난 뒤에 주면 이번 전투는 그대로이고 다음 전투부터 지닌다', () => {
  const s = advance(at(4, 2, { items: ['atk'] }))
  const next = give(s, 900, mine(s).result.ticks + 5)
  expect(mine(next).result.events).toEqual(mine(s).result.events)
  expect(advance(next).players[0].units.find((u) => u.uid === 900)!.items).toEqual(['atk'])
})

test('화면은 아이템을 준 뒤에도 끊기지 않고 새 결과로 끝난다', () => {
  for (let seed = 1; seed < 8; seed++) {
    const s = advance(at(4, seed, { items: ['atk+atk'] }))
    const p = new BattlePlayer(mine(s).result.events)
    while (p.tick < 60) p.step(1 / 60, 1)
    const { events } = mine(give(s, 900, Math.ceil(p.tick))).result
    p.swap(events)
    for (let i = 0; i < 1e5 && !p.done; i++) p.step(1 / 60, 1)
    const all = new BattlePlayer(events)
    for (let i = 0; i < 1e5 && !all.done; i++) all.step(1 / 60, 1)
    const end = (x: BattlePlayer) => [...x.views.values()].map((v) => [v.id, v.hp, v.maxHp, v.alive, v.items])
    expect(end(p)).toEqual(end(all))
    expect([...p.log.units.values()]).toEqual([...all.log.units.values()])
  }
})

const stock = (s: MatchState) => {
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
    for (const o of p.orbs ?? []) for (const id of o.units) sum[id]++
  }
  return sum
}

test('야생과 싸우다 아이템을 주면 앞으로 떨어질 구체도 새 결과를 따르고, 든 것은 바뀌지 않는다', () => {
  let more = 0
  for (let seed = 0; seed < 25; seed++) {
    const base = at(10, seed, { items: ['atk+atk', 'spAtk+spAtk'], units: board(3, 1), level: 3 })
    const s = advance(base)
    let next = give(s, 900, 30, 1)
    next = give(next, 901, 31)
    const contents = (x: MatchState) => x.players[0].orbs!.map((o) => [o.id, o.gold, o.units, o.items])
    expect(contents(next)).toEqual(contents(s))
    const falls = (x: MatchState) => x.players[0].orbs!.filter((o) => o.t! < Infinity)
    const drops = (x: MatchState) => x.drops!.filter((d) => d.from < wildTeam(10).length - mine(x).result.survivors.b).length
    expect(falls(next)).toHaveLength(drops(next))
    if (falls(next).length > falls(s).length) more++
    const done = advance(next)
    if (done.phase === 'over') continue
    // 쓰러뜨리지 못한 야생 포켓몬의 구체는 사라지고, 든 포켓몬은 풀로 돌아간다.
    expect(done.players[0].orbs!.map((o) => o.id)).toEqual(falls(next).map((o) => o.id))
    const fixed = (x: MatchState) => Object.entries(stock(x)).map(([id, n]) => n - newPool()[id])
    expect(fixed(done)).toEqual(fixed(base))
  }
  expect(more).toBeGreaterThan(0)
})

test('벤치에 자리가 없으면 포켓몬이 든 구체는 열리지 않고 기다린다', () => {
  const orb = (units: string[]): Orb => ({ id: 1, look: 'blue', at: { r: 0, c: 0 }, gold: 0, units, items: [], removers: 0 })
  const full = Array.from({ length: CONFIG.benchSize }, (_, slot): Unit => ({ uid: 600 + slot, defId: UNITS[slot + 10].id, star: 1, items: [], pos: { zone: 'bench', slot } }))
  const s = at(4, 1, { units: full, orbs: [orb([UNITS[0].id])] })
  const r = apply(s, 0, { t: 'collect', id: 1 })
  expect(r).toMatchObject({ ok: false, reason: expect.stringContaining('벤치에 자리가 없습니다') })
  const room = apply({ ...s, players: s.players.map((p) => (p.id ? p : { ...p, units: full.slice(1) })) }, 0, { t: 'collect', id: 1 })
  expect(room.ok).toBe(true)
  // 자리가 없어도 바로 합쳐지면 열린다. 보드의 유닛과 합쳐질 것은 전투가 끝날 때까지 기다린다.
  const pair = [0, 1].map((col): Unit => ({ uid: 700 + col, defId: UNITS[0].id, star: 1, items: [], pos: { zone: 'board', row: 0, col } }))
  const p = { ...s.players[0], units: [...full, ...pair] }
  expect([noRoom(p, orb([UNITS[0].id]), false), noRoom(p, orb([UNITS[0].id]), true)]).toEqual([false, true])
  // 비우지 않은 채 전투가 시작되어도 계속 기다린다.
  const still = advance({ ...s, players: s.players.map((q) => (q.id ? q : { ...q, gold: 0, units: [...full, ...board(3)] })) }).players[0]
  expect(still).toMatchObject({ gold: 0, orbs: [{ id: 1, units: [UNITS[0].id] }] })
})

test('땅과 에스퍼가 더해 준 능력치는 싸우는 중에 준 아이템이 부풀리지 않는다', () => {
  for (const [type, item, stat] of [['ground', 'hp+hp', 'hp'], ['psychic', 'spAtk+spAtk', 'spAtk']] as const) {
    const team = (items: ItemId[]): Unit[] =>
      UNITS.filter((u) => u.types.includes(type)).slice(0, 6).map((d, i) => ({ uid: 900 + i, defId: d.id, star: 1, items: i ? [] : items, pos: { zone: 'board', row: 0, col: i } }))
    const foes = { units: board(3).map((u) => ({ ...u, uid: u.uid + 50 })) }
    const start = simulate({ units: team([item]) }, foes, 3).events.find((e) => e.k === 'spawn' && e.id === 0)
    const gear = simulate({ units: team([]) }, foes, 3, true, [{ t: 0, uid: 900, items: [item] }]).events.find((e) => e.k === 'gear')
    if (start?.k !== 'spawn' || gear?.k !== 'gear') throw new Error('사건이 없다')
    expect(gear.stats[stat]).toBeCloseTo(start.stats![stat], 5)
  }
})

test('싸우는 중에 아이템을 주어도 기술 예고는 한 번씩만 뜬다', () => {
  for (let seed = 1; seed < 150; seed++) {
    let s = advance(at(4, seed, { items: ['atk', 'def', 'hp', 'crit'], units: board(3).map((u) => ({ ...u, star: 3 })) }))
    const player = new BattlePlayer(mine(s).result.events)
    const seen: string[] = []
    for (let f = 0; f < 1500; f++) {
      if (f % 90 === 89 && s.players[0].items.length) {
        const r = apply(s, 0, { t: 'equip', item: 0, uid: 900 + (f % 3), at: player.tick })
        if (r.ok) player.swap(mine((s = r.state)).result.events)
      }
      player.step(1 / 30, 1)
      for (let e = player.nextCast(12); e; e = player.nextCast(12)) seen.push(`${e.id} ${e.t}`)
    }
    expect(new Set(seen).size).toBe(seen.length)
  }
})
