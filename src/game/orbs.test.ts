import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { ORB_LOOT, ORB_SETS } from '../data/orbs'
import { UNITS, unitDef, wildTeam } from '../data/units'
import { toBattleHex } from './hex'
import { advance, apply, createMatch } from './match'
import { newPool } from './shop'
import type { MatchState, Orb, OrbLook, Player, Star, Unit } from './types'
import { openOrb } from './orbs'
import { copies } from './units'

const strong = UNITS.filter((u) => u.cost === 5)
const team = (star: Star = 3): Unit[] =>
  strong.slice(0, 5).map((d, i) => ({ uid: 1000 + i, defId: d.id, star, items: [], pos: { zone: 'board', row: 0, col: i } }))
/** 모두가 야생을 이기는 판. 사람은 0번이다. */
function wild(round: number, seed: number, patch: Partial<Player> = {}): MatchState {
  const s = createMatch(seed, ['1', '2', '3', '4', '5', '6', '7'])
  return { ...s, round, players: s.players.map((p) => ({ ...p, level: 5, units: team(), ...patch })) }
}
const after = (s: MatchState) => advance(advance(s))
const orb = (o: Partial<Orb> = {}): Orb => ({ id: 1, look: 'grey', at: { r: 0, c: 0 }, gold: 0, units: [], items: [], removers: 0, ...o })
const collect = (s: MatchState, id: number) => {
  const r = apply(s, 0, { t: 'collect', id })
  if (!r.ok) throw new Error(r.reason)
  return r.state
}
const stock = (s: MatchState) => {
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
    for (const o of p.orbs ?? []) for (const id of o.units) sum[id]++
  }
  return sum
}

test('야생을 다 쓰러뜨린 모두에게 같은 수의 같은 구체가 나오고 든 것만 다르다', () => {
  let differ = false
  for (let seed = 0; seed < 30; seed++) {
    // 아무도 줍지 않게 모두 사람으로 둔다.
    const { players } = after(wild(10, seed, { human: true, ai: null }))
    const looks = players.map((p) => p.orbs!.map((o) => o.look).join())
    expect(new Set(looks).size).toBe(1)
    const count = (p: Player) => p.orbs!.filter((o) => o.look === 'blue' && o.items.length === 1).length
    expect(new Set(players.map(count)).size).toBe(1)
    differ ||= new Set(players.map((p) => JSON.stringify(p.orbs))).size > 1
  }
  expect(differ).toBe(true)
})

test('첫 스테이지의 세 라운드를 더하면 구체 묶음 하나가 되고, 매 라운드 하나는 나온다', () => {
  for (let seed = 0; seed < 30; seed++) {
    let s = wild(1, seed, { human: true, ai: null })
    const got: Orb[] = []
    for (let round = 1; round <= 3; round++) {
      s = after({ ...s, players: s.players.map((p) => ({ ...p, orbs: undefined })) })
      const orbs = s.players[0].orbs!
      expect(orbs.length, `${seed}/${round}`).toBeGreaterThan(0)
      got.push(...orbs)
    }
    const n = (f: (o: Orb) => boolean) => got.filter(f).length
    const item = (o: Orb) => o.items.length === 1 && !o.gold
    const [items, grey, blue, gold] = [n(item), n((o) => o.look === 'grey'), n((o) => o.look === 'blue' && !item(o)), n((o) => o.look === 'gold')]
    expect(gold).toBe(0)
    expect(ORB_SETS[0].some((x) => x.items === items && (x.grey ?? 0) === grey && (x.blue ?? 0) === blue)).toBe(true)
    expect(s.loot).toBeUndefined()
  }
})

test('구체는 상대 진영의 서로 다른 칸에 놓이고 다음 야생 포켓몬과 겹치지 않는다', () => {
  for (let seed = 0; seed < 20; seed++)
    for (const round of [1, 2, 10]) {
      const s = after(wild(round, seed, { human: true, ai: null }))
      const at = s.players[0].orbs!.map((o) => `${o.at.r},${o.at.c}`)
      expect(new Set(at).size).toBe(at.length)
      for (const o of s.players[0].orbs!) expect(o.at.r).toBeLessThan(CONFIG.boardRows)
      if (round < 3) for (const u of wildTeam(round + 1)) {
        const h = toBattleHex(u.pos as Extract<Unit['pos'], { zone: 'board' }>, 'b')
        expect(at).not.toContain(`${h.r},${h.c}`)
      }
    }
})

test('구체에 든 포켓몬은 풀에서 빠지고, 줍거나 라운드가 지나도 수가 맞는다', () => {
  for (let seed = 0; seed < 20; seed++) {
    let s = after(createMatch(seed, ['1', '2', '3', '4', '5', '6', '7']))
    expect(stock(s)).toEqual(newPool())
    for (const o of s.players[0].orbs ?? []) s = collect(s, o.id)
    expect(stock(s)).toEqual(newPool())
    s = after(s)
    expect(stock(s)).toEqual(newPool())
  }
})

test('구체는 야생 포켓몬이 쓰러지는 순간 그 자리에서 나온다', () => {
  let seen = 0
  for (let seed = 0; seed < 20; seed++) {
    const fight = advance(wild(10, seed))
    const { events } = fight.fights[0].result
    for (const o of fight.players[0].orbs!) {
      const fallen = events.flatMap((e) => (e.k === 'death' && e.t === o.t ? [e.id] : []))
      const spots = fallen.map((id) => events.flatMap((e) => (e.t <= o.t! && 'id' in e && e.id === id ? (e.k === 'spawn' ? [e.at] : e.k === 'move' ? [e.to] : []) : [])).at(-1))
      expect(spots).toContainEqual(o.from)
      seen++
    }
    // 정산해도 싸우는 동안 떨어진 것이 그대로 남는다.
    expect(advance(fight).players[0].orbs).toEqual(fight.players[0].orbs)
  }
  expect(seen).toBeGreaterThan(20)
})

test('싸우는 중에도 주울 수 있고, 받은 포켓몬은 보드의 유닛과 바로 합치지 않는다', () => {
  const pair: Unit[] = [0, 1].map((col) => ({ uid: 700 + col, defId: UNITS[0].id, star: 1, items: [], pos: { zone: 'board', row: 0, col } }))
  const fight = { ...wild(4, 1, { units: pair, orbs: [orb({ units: [UNITS[0].id] })] }), phase: 'battle' as const }
  const me = collect(fight, 1).players[0]
  expect(me.units).toHaveLength(3)
  expect(me.units.every((u) => u.star === 1)).toBe(true)
})

test('구체를 열면 포켓몬, 아이템, 제거기는 바로 오고, 골드만 바닥에 흩어져 하나씩 줍는다', () => {
  let s = wild(4, 1, { units: [], items: [], gold: 5, orbs: [orb({ gold: 15, items: ['atk'], removers: 1, units: [UNITS[0].id] }), orb({ id: 2 })] })
  s = collect(s, 1)
  const [me] = s.players
  expect(me).toMatchObject({ gold: 5, items: ['atk'], removers: 1 })
  expect(me.units).toHaveLength(1)
  const loose = me.orbs!.filter((o) => o.look === 'loose')
  expect(loose.map((o) => o.gold).reduce((a, b) => a + b)).toBe(15)
  expect(loose.length).toBeLessThanOrEqual(5)
  expect(new Set(me.orbs!.map((o) => o.id)).size).toBe(me.orbs!.length)
  for (const o of loose) {
    expect(o).toMatchObject({ items: [], removers: 0 })
    s = collect(s, o.id)
  }
  expect(s.players[0]).toMatchObject({ gold: 20, items: ['atk'], removers: 1, orbs: [{ id: 2 }] })
})

test('바닥에 떨어진 것을 주우면 골드, 아이템, 제거기, 포켓몬을 받고 사라진다', () => {
  const s = wild(4, 1, { units: [], items: [], gold: 5, orbs: [orb({ look: 'loose', gold: 3, items: ['atk'], removers: 1, units: [UNITS[0].id] }), orb({ id: 2 })] })
  const me = collect(s, 1).players[0]
  expect(me).toMatchObject({ gold: 8, items: ['atk'], removers: 1, orbs: [{ id: 2 }] })
  expect(me.units).toMatchObject([{ defId: UNITS[0].id, star: 1, pos: { zone: 'bench', slot: 0 } }])
  expect(apply(s, 0, { t: 'collect', id: 9 }).ok).toBe(false)
})

test('같은 포켓몬 셋이 되면 합쳐지고, AI 의 벤치가 가득 차면 그 값만큼 골드로 받는다', () => {
  const bench = (n: number, id = UNITS[0].id): Unit[] => Array.from({ length: n }, (_, slot) => ({ uid: 500 + slot, defId: id, star: 1, items: [], pos: { zone: 'bench', slot } }))
  const pair = wild(4, 1, { units: bench(2), orbs: [orb({ units: [UNITS[0].id] })] })
  expect(collect(pair, 1).players[0].units).toMatchObject([{ star: 2 }])
  const full = UNITS.slice(1, 10).map((d, slot): Unit => ({ uid: 600 + slot, defId: d.id, star: 1, items: [], pos: { zone: 'bench', slot } }))
  const five = strong[0]
  const s = wild(4, 1, { units: full, gold: 0, orbs: [orb({ units: [five.id] })] })
  const before = s.pool[five.id]
  const { player, sold } = openOrb(s.players[0], s.players[0].orbs![0], s.pool, 1e6)
  const next = { players: [player], pool: s.pool }
  expect(sold).toEqual([0])
  expect(next.players[0]).toMatchObject({ gold: five.cost, units: full, orbs: [] })
  expect(next.pool[five.id]).toBe(before + 1)
})

test('줍지 않은 것은 라운드가 몇 번 지나도 그대로 남아 싸우는 중에도 줍고, AI 는 바로 줍는다', () => {
  let s = after(wild(3, 2))
  const ids = s.players[0].orbs!.map((o) => o.id)
  expect(ids.length).toBeGreaterThan(0)
  for (const p of s.players.slice(1)) expect(p.orbs ?? []).toEqual([])
  for (let i = 0; i < 2; i++) {
    s = advance(s)
    expect(s.phase).toBe('battle')
    expect(s.players[0].orbs!.map((o) => o.id)).toEqual(ids)
    // 지난 전투의 시계가 남아 있으면 이번 전투에서 보이지 않는다.
    expect(s.players[0].orbs!.every((o) => o.t === undefined && o.nth === undefined)).toBe(true)
    if (!i) s = advance(s)
  }
  for (const id of ids) s = collect(s, id)
  expect(s.players[0].orbs!.filter((o) => ids.includes(o.id))).toEqual([])
})

test('남은 것이 있을 때 야생이 또 떨어뜨려도 번호와 칸이 겹치지 않고, 남은 것은 제자리에 있다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const old = [orb({ id: 1, look: 'loose', gold: 3, at: { r: 0, c: 3 } }), orb({ id: 4, units: [UNITS[0].id], at: { r: 2, c: 2 } })]
    const fight = advance(wild(10, seed, { orbs: old }))
    const all = fight.players[0].orbs!
    expect(all.slice(0, 2)).toEqual(old)
    expect(all.length).toBeGreaterThan(2)
    expect(new Set(all.map((o) => o.id)).size).toBe(all.length)
    for (const o of all.slice(2)) expect(o.at).not.toEqual(old[1].at)
    expect(advance(fight).players[0].orbs!.slice(0, 2)).toEqual(old)
  }
})

test('야생에게 져도 쓰러뜨린 포켓몬이 지닌 구체는 떨어지고, 다 쓰러뜨리면 모두 떨어진다', () => {
  const all = (s: MatchState) => s.players[1].orbs!.map((o) => o.look)
  let some = 0
  for (let seed = 0; seed < 40; seed++) {
    // 0번만 약하다. 1번은 다 쓰러뜨린다.
    const s = wild(10, seed, { human: true, ai: null })
    const weak = { ...s, players: s.players.map((p) => (p.id ? p : { ...p, units: [{ ...team(2)[0], defId: UNITS.find((u) => u.cost === 2)!.id }] })) }
    const fight = advance(weak)
    const { winner, survivors } = fight.fights.find((f) => f.a === 0)!.result
    const beaten = wildTeam(10).length - survivors.b
    const next = advance(fight)
    const mine = next.players[0].orbs!.map((o) => o.look)
    const left = all(next)
    // 내 구체는 모두가 받을 구체의 일부다.
    for (const look of mine) left.splice(left.indexOf(look), 1)
    expect(left.length).toBe(all(next).length - mine.length)
    if (!beaten) expect(mine).toEqual([])
    if (winner !== 'a' && mine.length) some++
  }
  expect(some).toBeGreaterThan(0)
})

test('야생을 하나도 못 쓰러뜨리면 구체가 없다', () => {
  const s = after(wild(3, 1, { units: [], human: true, ai: null }))
  for (const p of s.players) expect(p.orbs ?? []).toEqual([])
})

test('같은 색 구체는 무엇이 나와도 값이 비슷하다', () => {
  // 제거기 1골드, 재료 7골드, 완성품 14골드로 친다. 롤토체스는 금빛 구체를 14골드, 18골드 안팎이라고 적는다.
  const range = { grey: [[2, 3], [3, 4]], blue: [[6, 7], [8, 9]], gold: [[14, 17], [16, 18]] } as const
  for (const [look, tables] of Object.entries(ORB_LOOT))
    tables.forEach(({ loot }, i) => {
      const [low, high] = range[look as OrbLook][i]
      for (const l of loot) {
        const value = (l.gold ?? 0) + (l.units ?? []).reduce((a, c) => a + c, 0) + (l.items ?? 0) * 7 + (l.made ?? 0) * 14 + (l.removers ?? 0)
        expect(value, `${look} ${JSON.stringify(l)}`).toBeGreaterThanOrEqual(low)
        expect(value, `${look} ${JSON.stringify(l)}`).toBeLessThanOrEqual(high)
      }
    })
})

test('이미 3성인 계열은 구체에서 나오지 않는다', () => {
  for (let seed = 0; seed < 40; seed++) {
    const owned = UNITS.filter((u) => u.cost < 4).slice(0, 5)
    const units = owned.map((d, i): Unit => ({ uid: 900 + i, defId: d.id, star: 3, items: [], pos: { zone: 'board', row: 0, col: i } }))
    for (const p of after(wild(10, seed, { units, human: true, ai: null })).players)
      for (const o of p.orbs ?? []) for (const id of o.units) expect(owned.map((d) => d.id)).not.toContain(unitDef(id).id)
  }
})

test('구체로 3성이 되면 상점의 같은 카드는 풀로 돌아가고, 그 뒤에 나온 같은 포켓몬은 골드로 받는다', () => {
  const { id, cost } = UNITS[0]
  const at = (slot: number, star: Star): Unit => ({ uid: 700 + slot, defId: id, star, items: [], pos: { zone: 'bench', slot } })
  const units = [at(0, 2), at(1, 2), at(2, 1), at(3, 1)]
  const s = wild(4, 1, { units, gold: 0, shop: [id, null, null, null, null], orbs: [orb({ units: [id] }), orb({ id: 2, units: [id] })] })
  const next = collect(collect(s, 1), 2)
  expect(next.players[0]).toMatchObject({ units: [{ star: 3 }], shop: [null, null, null, null, null], gold: cost })
  expect(stock(next)).toEqual(stock(s))
})

test('전투가 시작되며 벤치에서 보드로 나가면, 자리가 없어 기다리던 구체를 열 수 있다', () => {
  const units = UNITS.slice(1, 10).map((d, slot): Unit => ({ uid: 600 + slot, defId: d.id, star: 1, items: [], pos: { zone: 'bench', slot } }))
  const s = wild(4, 1, { level: 2, units, gold: 0, orbs: [orb({ units: [UNITS[0].id] })] })
  expect(apply(s, 0, { t: 'collect', id: 1 }).ok).toBe(false)
  const me = collect(advance(s), 1).players[0]
  expect(me.units.some((u) => u.defId === UNITS[0].id)).toBe(true)
  expect(me.gold).toBe(0)
})

test('같은 포켓몬 둘 중 자리가 없는 하나만 골드로 받은 것으로 알린다', () => {
  const [mine, ...others] = UNITS.map((u) => u.id)
  const two = orb({ units: [mine, mine] })
  const units = Array.from({ length: CONFIG.benchSize - 1 }, (_, slot): Unit => ({ uid: slot + 1, defId: others[slot], star: 1, items: [], pos: { zone: 'bench', slot } }))
  const p = { ...createMatch(1, ['1', '2', '3', '4', '5', '6', '7']).players[0], units, orbs: [two] }
  expect(openOrb(p, two, newPool(), 100).sold).toEqual([1])
})

test('보드의 행복의알마다 다음 라운드에 경험치를 하나 더 받는다', () => {
  const xp = (n: number) => {
    const s = wild(10, 1, { units: team().map((u, i) => (i < n ? { ...u, items: ['hp+hp'] } : u)) })
    return after(s).players[0].xp
  }
  expect(xp(2) - xp(0)).toBe(2)
})

test('바닥이 구체로 꽉 찬 채 야생을 이겨도 새 구체가 놓일 칸이 있다', () => {
  const left = Array.from({ length: CONFIG.boardRows * 7 }, (_, i) => orb({ id: 500 + i, at: { r: Math.floor(i / 7), c: i % 7 }, gold: 1 }))
  const s = after(wild(10, 1, { orbs: left }))
  expect(s.players[0].orbs!.length).toBeGreaterThan(left.length)
  for (const o of s.players[0].orbs!) expect(o.at).toBeDefined()
})

test('금색 구체는 스테이지 2부터 야생 라운드 열 번에 한 번 넘게 나온다', () => {
  const chance = ORB_SETS.map((sets) => sets.reduce((a, s) => a + (s.gold ? s.weight : 0), 0) / sets.reduce((a, s) => a + s.weight, 0))
  expect(chance[0]).toBe(0)
  for (const c of chance.slice(1)) {
    expect(c).toBeGreaterThan(0.1)
    expect(c).toBeLessThan(0.15)
  }
})
