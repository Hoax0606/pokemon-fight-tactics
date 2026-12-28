import { expect, test } from 'vitest'
import { CONFIG, roundKind, stageOf } from '../data/config'
import { UNITS } from '../data/units'
import { income } from './economy'
import { advance, apply, createMatch, nextFoes } from './match'
import { newPool } from './shop'
import type { MatchState, Player, Pos, Star, Unit } from './types'
import { copies } from './units'

const AIS = ['1', '2', '3', '4', '5', '6', '7']
const strong = UNITS.filter((u) => u.cost === 5)
let uid = 1000
const unit = (pos: Pos, defId = UNITS[0].id, star: Star = 1): Unit => ({ uid: uid++, defId, star, items: [], pos })
const front = (n: number, star: Star = 1): Unit[] =>
  Array.from({ length: n }, (_, i) => unit({ zone: 'board', row: 0, col: i }, strong[i % strong.length].id, star))

/** 플레이어를 고친 준비 단계. 시작 유닛은 풀에 돌려놓고 빈손에서 시작한다. */
function at(round: number, patch: (p: Player) => Partial<Player> = () => ({}), names = AIS): MatchState {
  const s = createMatch(3, names)
  const pool = { ...s.pool }
  for (const p of s.players) for (const u of p.units) pool[u.defId]++
  return { ...s, round, pool, players: s.players.map((p) => ({ ...p, units: [], ...patch(p) })) }
}
const stock = (s: MatchState) => {
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
  }
  return sum
}
const seen = (round: number, patch?: (p: Player) => Partial<Player>) => {
  const s = at(round, patch)
  const before = JSON.stringify(s)
  const fight = advance(s)
  expect(JSON.stringify(s)).toBe(before)
  return { fight, after: advance(fight) }
}

test('야생과 대전은 전투를 거치고 아이템 라운드는 바로 넘어간다', () => {
  let s = at(1, () => ({ hp: 1e6 }))
  for (let round = 1; round <= 16; round++) {
    expect(s).toMatchObject({ round, phase: 'prep', fights: [] })
    s = advance(s)
    if (roundKind(round) !== 'item') {
      expect(s).toMatchObject({ round, phase: 'battle' })
      expect(s.fights).toHaveLength(roundKind(round) === 'wild' ? 8 : 4)
      s = advance(s)
    }
  }
})

test('다음 준비 단계에서 수입, 경험치, 새 상점을 받는다', () => {
  const s = at(7, (p) => ({ gold: 23, level: 5, xp: 0, locked: p.id === 1, streak: -4 }))
  const next = advance(s)
  expect(next.players[0].gold).toBe(23 + income(8, 23, -4))
  expect(next.players[0].xp).toBe(CONFIG.autoXp)
  expect(next.players[0].shop).not.toEqual(s.players[0].shop)
  expect(next.players[1].shop).toEqual(s.players[1].shop)
  expect(next.players[1].locked).toBe(false)
  expect(stock(next)).toEqual(newPool())
})

test('빈 배치 자리는 벤치 왼쪽부터 채운다', () => {
  const s = at(1, () => ({
    level: 2,
    units: [2, 0, 5].map((slot, i) => unit({ zone: 'bench', slot }, UNITS[i].id)),
  }))
  const board = advance(s).players[0].units.filter((u) => u.pos.zone === 'board')
  expect(board.map((u) => u.defId).sort()).toEqual([UNITS[0].id, UNITS[1].id])
})

test('대전에서 지면 피해를 받고 이기면 1골드와 연승을 얻는다', () => {
  const { fight, after } = seen(4, (p) => ({ level: 5, units: p.id % 2 ? [] : front(5) }))
  for (const f of fight.fights) {
    const { winner, survivors } = f.result
    for (const [id, side, foe] of [[f.a, 'a', 'b'], [f.b!, 'b', 'a']] as const) {
      const [p, q] = [fight.players[id], after.players[id]]
      const lost = winner === side ? 0 : CONFIG.lossBase[1] + survivors[foe]
      expect(p.hp - q.hp).toBe(lost)
      expect(q.streak).toBe(winner === side ? 1 : -1)
      const bonus = winner === side ? CONFIG.winGold : 0
      expect(q.gold).toBe(p.gold + bonus + income(5, p.gold + bonus, q.streak))
      expect(q.met).toEqual([id === f.a ? f.b : f.a])
    }
  }
})

test('무승부면 둘 다 진 것으로 친다', () => {
  const { fight, after } = seen(4)
  expect(fight.fights.every((f) => f.result.winner === 'draw')).toBe(true)
  for (const p of after.players) expect(p).toMatchObject({ hp: 100 - CONFIG.lossBase[1], streak: -1 })
})

test('야생에게 지면 살아남은 수만큼 잃고, 야생은 연승을 바꾸지 않는다', () => {
  for (let seed = 0; seed < 40; seed++) {
    const s = { ...at(3, (p) => ({ level: 5, streak: 2, units: p.id < 4 ? front(5, 3) : [] })), rng: seed }
    const after = advance(advance(s))
    for (const p of after.players) {
      expect(p.streak).toBe(2)
      if (p.id >= 4) expect(p).toMatchObject({ items: [], hp: 100 - 3 })
    }
  }
})

test('사람은 항상 a쪽이고 사람의 전투만 사건을 기록한다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { fights } = advance({ ...at(4, () => ({ level: 3, units: front(3) })), rng: seed })
    const mine = fights.filter((f) => f.a === 0 || (f.b === 0 && !f.ghost))
    expect(mine).toHaveLength(1)
    expect(mine[0].a).toBe(0)
    expect(mine[0].result.events.length).toBeGreaterThan(0)
    expect(fights.filter((f) => f !== mine[0]).every((f) => f.result.events.length === 0)).toBe(true)
  }
})

test('직전 상대와는 다시 만나지 않는다', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = { ...at(4, (p) => ({ met: [p.id ^ 1] })), rng: seed }
    for (const f of advance(s).fights) expect(f.b).not.toBe(f.a ^ 1)
  }
})

test('홀수면 한 명이 복제와 싸우고 복제의 주인은 영향을 받지 않는다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const s = {
      ...at(4, (p) => (p.id === 7 ? { hp: 0, place: 8 } : { level: 3, units: front(3) })),
      rng: seed,
    }
    const fight = advance(s)
    const ghosts = fight.fights.filter((f) => f.ghost)
    expect(fight.fights).toHaveLength(4)
    expect(ghosts).toHaveLength(1)
    const owner = ghosts[0].b!
    expect(owner).not.toBe(ghosts[0].a)
    const own = fight.fights.find((f) => !f.ghost && (f.a === owner || f.b === owner))!
    const side = own.a === owner ? 'a' : 'b'
    const foe = side === 'a' ? 'b' : 'a'
    const lost = own.result.winner === side ? 0 : CONFIG.lossBase[1] + own.result.survivors[foe]
    expect(fight.players[owner].hp - advance(fight).players[owner].hp).toBe(lost)
  }
})

test('여덟 명이면 최근 다섯 명과는 만나지 않고, 실제 상대는 늘 미리 보인 후보 가운데 있다', () => {
  for (let seed = 0; seed < 12; seed++) {
    let s: MatchState = { ...at(4, () => ({ hp: 1e6 })), rng: seed }
    for (let n = 0; n < 12; n++) {
      s = { ...s, round: 4, phase: 'prep' }
      const before = s.players
      const maybe = before.map((p) => nextFoes(before, p.id))
      s = advance(s)
      for (const { a, b } of s.fights) {
        expect(maybe[a]).toContain(b)
        expect(maybe[b!]).toContain(a)
      }
      if (n < 5) for (const { a, b } of s.fights) expect(before[a].met ?? []).not.toContain(b)
      s = advance(s)
    }
  }
})

test('홀수일 때도 후보에 복제가 되는 상대가 들어가고, 탈락한 사람은 후보가 아니다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const s = { ...at(4, (p) => (p.id === 7 ? { hp: 0, place: 8 } : { met: [(p.id + 1) % 7] })), rng: seed }
    const mine = nextFoes(s.players, 0)
    expect(mine).not.toContain(7)
    expect(mine).not.toContain(0)
    expect(mine).toContain(advance(s).fights.find((f) => f.a === 0)!.b)
  }
})

test('두 명만 남으면 직전 상대라도 다시 싸운다', () => {
  const s = at(4, (p) => (p.id > 1 ? { hp: 0, place: p.id + 1 } : { met: [1 - p.id] }))
  expect(advance(s).fights).toMatchObject([{ a: 0, b: 1, ghost: false }])
})

test('전투 중에는 상점과 벤치만 바꿀 수 있고 전투 결과는 그대로다', () => {
  const board = front(3)
  const spare = unit({ zone: 'bench', slot: 0 }, UNITS[1].id)
  const s = advance(at(4, (p) => (p.id ? {} : { level: 3, gold: 50, items: ['hp'], units: [...board, spare] })))
  const fights = JSON.stringify(s.fights)
  for (const cmd of [
    { t: 'buy', slot: 0 }, { t: 'reroll' }, { t: 'buyXp' }, { t: 'sell', uid: spare.uid },
    { t: 'equip', item: 0, uid: spare.uid }, { t: 'move', uid: spare.uid, to: { zone: 'bench', slot: 4 } },
  ] as const) {
    const r = apply(s, 0, cmd)
    expect(r.ok, cmd.t).toBe(true)
    if (r.ok) expect(JSON.stringify(r.state.fights)).toBe(fights)
  }
  for (const cmd of [
    { t: 'sell', uid: board[0].uid },
    { t: 'unequip', uid: board[0].uid },
    { t: 'move', uid: board[0].uid, to: { zone: 'bench', slot: 5 } },
    { t: 'move', uid: spare.uid, to: { zone: 'board', row: 3, col: 3 } },
  ] as const)
    expect(apply(s, 0, cmd).ok, cmd.t).toBe(false)
})

test('같은 라운드에 모두 탈락해도 순위가 1위부터 8위까지 한 번씩 나온다', () => {
  const s = at(40, (p) => ({ hp: 1 + (p.id % 3) }), [...AIS, '8'])
  const end = advance(advance(s))
  expect(end.phase).toBe('over')
  expect(end.players.map((p) => p.place)).toEqual([6, 3, 1, 7, 4, 2, 8, 5])
  expect(advance(end)).toEqual(end)
})

test('사람이 탈락해도 남은 사람끼리 한 명이 남을 때까지 싸운다', () => {
  let s = at(4, (p) => (p.id === 0 ? { hp: 1 } : { hp: 20 + p.id, units: front(3), level: 3 }))
  s = advance(advance(s))
  expect(s).toMatchObject({ phase: 'prep', round: 5 })
  expect(s.players[0]).toMatchObject({ place: 8, units: [], last: { round: 4 } })
  expect(s.players.slice(1).every((p) => p.place === null)).toBe(true)
  expect(apply(s, 0, { t: 'reroll' })).toMatchObject({ ok: false })
  for (let i = 0; s.phase !== 'over' && i < 200; i++) {
    s = advance(s)
    // 탈락한 사람은 다시 싸우지 않고 아무것도 받지 않는다.
    expect(s.fights.some((f) => f.a === 0 || f.b === 0)).toBe(false)
    expect(s.players[0]).toMatchObject({ place: 8, units: [], hp: 0 })
  }
  expect(s.phase).toBe('over')
  expect(s.players.map((p) => p.place).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
})

test('야생에게 져서 탈락하면 바닥에 남은 구체도 풀로 돌아간다', () => {
  let left = 0
  for (const d of UNITS) {
    const s = at(10, (p) => (p.id ? { units: front(6, 3), level: 6 } : { hp: 1, units: [unit({ zone: 'board', row: 0, col: 0 }, d.id, 2)] }))
    expect(roundKind(s.round)).toBe('wild')
    for (const u of s.players.flatMap((p) => p.units)) s.pool[u.defId] -= copies(u)
    const during = advance(s)
    const after = advance(during)
    if (after.players[0].place === null) continue
    if (during.players[0].orbs!.some((o) => o.t !== Infinity && o.units.length)) left++
    expect(after.players[0].orbs ?? []).toEqual([])
    const all = stock(after)
    for (const p of after.players) for (const o of p.orbs ?? []) for (const id of o.units) all[id]++
    expect(all).toEqual(newPool())
  }
  expect(left).toBeGreaterThan(0)
})

test('탈락한 플레이어의 유닛과 진열은 풀로 돌아간다', () => {
  // 상대를 모두 3성으로 두어 5번이 반드시 지게 한다.
  const s = at(4, (p) => (p.id === 5 ? { hp: 1, units: [unit({ zone: 'bench', slot: 0 }, UNITS[0].id, 2)] } : { units: front(1, 3) }))
  for (const u of s.players.flatMap((p) => p.units)) s.pool[u.defId] -= copies(u)
  const after = advance(advance(s))
  expect(stock(after)).toEqual(newPool())
  expect(after.players[5]).toMatchObject({ units: [], hp: 0, place: 8 })
})

test('탈락하면 마지막 팀과 라운드가 순위표에 남고, 살아남은 사람에게는 남지 않는다', () => {
  const s = at(12, (p) => (p.id === 0 ? { hp: 1, units: [{ ...unit({ zone: 'board', row: 0, col: 0 }), items: ['hp'] }, unit({ zone: 'bench', slot: 0 })] } : { units: front(5, 3), level: 5 }))
  const mine = s.players[0].units
  const over = advance({ ...s })
  const done = over.phase === 'battle' ? advance(over) : over
  const me = done.players[0]
  expect(me.place).toBe(8)
  expect(me.units).toEqual([])
  expect(me.last).toMatchObject({ round: 12 })
  expect(me.last!.units.filter((u) => u.pos.zone === 'board').map((u) => [u.defId, u.items])).toContainEqual([mine[0].defId, ['hp']])
  expect(done.players.filter((p) => p.hp > 0).every((p) => p.last === undefined)).toBe(true)
})

test('탈락한 사람의 포켓몬은 바로 다음 라운드의 상점부터 다시 나온다', () => {
  // 5번이 1코스트 한 계열을 풀에 남은 것까지 모두 쥐고 있다가 탈락한다.
  const id = UNITS.find((u) => u.cost === 1)!.id
  let found = 0
  for (let seed = 0; seed < 40; seed++) {
    const s = at(4, (p) => ({ shop: p.shop.map(() => null), ...(p.id === 5 ? { hp: 1, units: [unit({ zone: 'bench', slot: 0 }, id)] } : { units: front(3, 3), level: 3 }) }))
    s.rng += seed
    s.pool[id] = 0
    const during = advance(s)
    expect(during.players.some((p) => p.shop.includes(id))).toBe(false)
    const next = advance(during)
    expect(next).toMatchObject({ round: 5, phase: 'prep' })
    expect(next.players[5].place).toBe(8)
    if (next.players.some((p) => p.shop.includes(id))) found++
  }
  expect(found).toBeGreaterThan(0)
})

test('아이템 라운드에 들어갈 때는 경험치와 골드를 주지 않고, 나온 다음 라운드에 준다', () => {
  let s = createMatch(1, ['1', '2', '3', '4', '5', '6', '7'])
  s = { ...s, round: 6, players: s.players.map((p) => ({ ...p, level: 6, xp: 0 })) }
  const fight = advance(s)
  const item = advance(fight)
  expect(stageOf(item.round)).toMatchObject({ stage: 2, step: 4 })
  expect(item.players[0].xp).toBe(0)
  expect(advance(item).players[0].xp).toBe(CONFIG.autoXp)
  const { gold, streak } = item.players[0]
  expect(gold).toBe(fight.players[0].gold)
  expect(advance(item).players[0].gold).toBe(gold + income(item.round + 1, gold, streak))
})
