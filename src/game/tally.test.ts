import { expect, test } from 'vitest'
import { UNITS, unitDef } from '../data/units'
import { SYNERGIES } from '../data/synergies'
import { advance, apply, createMatch } from './match'
import { afterFight, newTally } from './tally'
import type { Command, Cost, ItemId, MatchState, Orb, Player, Star, TypeId, Unit } from './types'

const AIS = ['1', '2', '3', '4', '5', '6', '7']
const ofCost = (cost: Cost) => UNITS.find((u) => u.cost === cost)!.id
const bench = (uid: number, defId: string, star: Star = 1, items: ItemId[] = []): Unit => ({ uid, defId, star, items, pos: { zone: 'bench', slot: uid % 9 } })
const board = (ids: string[], star: Star = 1): Unit[] => ids.map((defId, i) => ({ uid: 500 + i, defId, star, items: [], pos: { zone: 'board', row: i < 7 ? 0 : 1, col: i % 7 } }))
const make = (patch: Partial<Player> = {}, rest: Partial<MatchState> = {}): MatchState => {
  const s = createMatch(1, AIS)
  return { ...s, ...rest, players: s.players.map((p) => (p.id === 0 ? { ...p, units: [], gold: 99, ...patch } : p)) }
}
const go = (s: MatchState, ...cmds: Command[]) => {
  for (const cmd of cmds) {
    const r = apply(s, 0, cmd)
    if (!r.ok) throw new Error(r.reason)
    s = r.state
  }
  return s
}
const did = (s: MatchState) => s.players[0].did!
const orb = (o: Partial<Orb>): Orb => ({ id: 1, look: 'grey', at: { r: 0, c: 0 }, gold: 0, units: [], items: [], removers: 0, ...o })
/** 이 타입의 포켓몬 n마리 */
const typed = (type: TypeId, n: number) => UNITS.filter((u) => u.types.includes(type)).slice(0, n).map((u) => u.id)

test('사람만 세고, 새 판은 모두 0이다', () => {
  const s = createMatch(1, AIS)
  expect(s.players[0].did).toEqual(newTally())
  expect(s.players.slice(1).every((p) => p.did === undefined)).toBe(true)
  const r = apply({ ...s, players: s.players.map((p) => ({ ...p, gold: 99 })) }, 1, { t: 'reroll' })
  expect(r.ok && r.state.players[1].did).toBe(undefined)
})

test('새로고침과 경험치 사기를 세고, 거절된 명령은 세지 않는다', () => {
  expect(did(go(make(), { t: 'reroll' }, { t: 'reroll' }, { t: 'buyXp' }))).toMatchObject({ rerolls: 2, xpBuys: 1 })
  const poor = make({ gold: 0 })
  expect(apply(poor, 0, { t: 'reroll' }).ok).toBe(false)
  expect(did(poor).rerolls).toBe(0)
})

test('구체는 주울 때 한 번 세고, 거기서 나온 골드는 세지 않는다', () => {
  let s = go(make({ orbs: [orb({ look: 'gold', gold: 3 })] }), { t: 'collect', id: 1 })
  const loose = s.players[0].orbs!
  expect(loose.length).toBeGreaterThan(0)
  s = go(s, ...loose.map((o): Command => ({ t: 'collect', id: o.id })))
  expect(did(s)).toMatchObject({ orbs: 1, goldOrbs: 1 })
  expect(did(go(make({ orbs: [orb({ look: 'blue' })] }), { t: 'collect', id: 1 }))).toMatchObject({ orbs: 1, goldOrbs: 0 })
})

test('세 장이면 2성 하나, 아홉 장이면 2성 셋과 3성 하나를 만든 것이다', () => {
  const id = ofCost(4)
  const shop = [id, null, null, null, null]
  const two = go(make({ units: [bench(1, id), bench(2, id)], shop }), { t: 'buy', slot: 0 })
  expect(did(two)).toMatchObject({ star2: 1, star3: 0 })
  const three = go(make({ units: [bench(1, id, 2), bench(2, id, 2), bench(3, id), bench(4, id)], shop }), { t: 'buy', slot: 0 })
  expect(did(three)).toMatchObject({ star2: 1, star3: 1, star3c4: 1, star3c5: 0 })
})

test('팔아도 만든 수는 그대로다', () => {
  const s = go(make({ units: [bench(1, ofCost(1), 2), bench(2, ofCost(2), 3)] }), { t: 'sell', uid: 1 }, { t: 'sell', uid: 2 })
  expect(did(s)).toEqual(newTally())
})

test('5코스트는 산 장수만큼 센다', () => {
  const [five, one] = [ofCost(5), ofCost(1)]
  expect(did(go(make({ shop: [five, one, five, null, null] }), { t: 'buy', slot: 0 }, { t: 'buy', slot: 1 }, { t: 'buy', slot: 2 })).cost5).toBe(2)
})

test('아이템은 어디에서 합쳐져도 한 번 세고, 구체에서 나온 완성품은 세지 않는다', () => {
  expect(did(go(make({ items: ['hp', 'atk'] }), { t: 'combine', a: 0, b: 1 })).items).toBe(1)
  const held = make({ items: ['hp', 'atk', 'hp+hp'], units: [bench(1, ofCost(1))] })
  expect(did(go(held, { t: 'equip', item: 0, uid: 1 }, { t: 'equip', item: 0, uid: 1 }, { t: 'equip', item: 0, uid: 1 })).items).toBe(1)
  const id = ofCost(1)
  const merged = make({ units: [bench(1, id, 1, ['hp']), bench(2, id, 1, ['atk'])], shop: [id, null, null, null, null] })
  expect(did(go(merged, { t: 'buy', slot: 0 })).items).toBe(1)
  expect(did(go(make({ orbs: [orb({ items: ['hp+hp'] })] }), { t: 'collect', id: 1 })).items).toBe(0)
})

test('라운드가 넘어가며 합쳐진 것도 센다', () => {
  const id = ofCost(1)
  const s = make({ level: 1, units: [...board([id]), bench(1, id), bench(2, id)] })
  expect(did(advance(advance(s))).star2).toBe(1)
})

test('이긴 대전만 이긴 것으로 세고, 싸운 포켓몬은 져도 센다', () => {
  const team = board(typed('fire', 4))
  const me = { ...createMatch(1, AIS).players[0], hp: 50, streak: 3 }
  const won = afterFight(newTally(), team, me, true, true)
  expect(won.wonWith).toHaveLength(1)
  expect(won.wonWith[0]).toContain('fire')
  expect(won).toMatchObject({ streak: 3, board: 4, top: false, low: false })
  const lost = afterFight(won, board(typed('water', 2)), { ...me, streak: -1 }, false, true)
  expect(lost.wonWith).toEqual(won.wonWith)
  expect(lost).toMatchObject({ streak: 3, board: 4 })
  expect(new Set(lost.fought)).toEqual(new Set([...typed('fire', 4), ...typed('water', 2)]))
  expect(lost.types).toEqual(expect.arrayContaining(['fire', 'water']))
  expect(new Set(lost.types).size).toBe(lost.types.length)
  expect(afterFight(newTally(), team, me, true, false).wonWith).toEqual([])
})

test('첫 단계만 켠 타입은 이긴 타입에 넣지 않고, 벤치는 보지 않는다', () => {
  const me = createMatch(1, AIS).players[0]
  const team = [...board(typed('fire', 2)), ...typed('fire', 4).slice(2).map((id, i) => bench(i + 1, id))]
  const t = afterFight(newTally(), team, me, true, true)
  expect(t.wonWith[0]).not.toContain('fire')
  expect(t).toMatchObject({ board: 2 })
  expect(t.fought).toHaveLength(2)
})

test('최고 단계와 낮은 체력을 기억한다', () => {
  const me = createMatch(1, AIS).players[0]
  const top = board(typed('steel', SYNERGIES.steel.tiers.at(-1)!))
  const t = afterFight(newTally(), top, { ...me, hp: 10 }, false, true)
  expect(t).toMatchObject({ top: true, low: true })
  expect(afterFight(t, [], { ...me, hp: 90 }, true, true)).toMatchObject({ top: true, low: true })
  for (const hp of [0, 11]) expect(afterFight(newTally(), [], { ...me, hp }, false, true).low).toBe(false)
})

test('탈락한 라운드의 팀도 센다', () => {
  const id = ofCost(1)
  // 7라운드는 사람끼리 싸우는 라운드다.
  const round = Array.from({ length: 20 }, (_, i) => i + 1).find((r) => {
    const s = advance(make({}, { round: r }))
    return s.fights.some((f) => f.a === 0 && f.b !== null)
  })!
  const strong = board(UNITS.filter((u) => u.cost === 5).slice(0, 5).map((u) => u.id), 3)
  const s = make({ hp: 1, units: board([id]) }, { round })
  const end = advance(advance({ ...s, players: s.players.map((p) => (p.human ? p : { ...p, level: 5, units: strong })) }))
  expect(end.players[0].place).not.toBe(null)
  expect(end.players[0].units).toEqual([])
  expect(did(end).fought).toEqual([id])
  expect(unitDef(id).cost).toBe(1)
})
