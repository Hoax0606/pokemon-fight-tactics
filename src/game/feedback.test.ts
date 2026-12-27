// 직접 해 보고 정한 규칙 (2026-12-25)
import { expect, test } from 'vitest'
import { CONFIG, stageOf } from '../data/config'
import { VITAMINS } from '../data/items'
import { UNITS, unitDef, wildTeam } from '../data/units'
import { simulate } from './battle/sim'
import { income } from './economy'
import { advance, apply, createMatch, payWins, replay } from './match'
import { Rng } from './rng'
import { newPool, rollShop } from './shop'
import type { MatchState, Player, Pos, Star, Unit } from './types'
import { copies, upgradeTo } from './units'

const AIS = ['1', '2', '3', '4', '5', '6', '7']
const A = UNITS[0].id
const bench = (slot: number): Pos => ({ zone: 'bench', slot })
const cell = (col: number): Pos => ({ zone: 'board', row: 0, col })
const unit = (uid: number, pos: Pos, star: Star = 1, defId = A): Unit => ({ uid, defId, star, items: [], pos })
const at = (round: number, patch: Partial<Player>): MatchState => {
  const s = createMatch(1, AIS)
  return { ...s, round, nextUid: 500, players: s.players.map((p) => (p.id === 0 ? { ...p, ...patch } : p)) }
}

test('모두 1코스트 한 마리를 벤치에 두고 시작한다', () => {
  for (const p of createMatch(4, AIS).players) {
    expect(p.units).toMatchObject([{ star: 1, pos: bench(0) }])
    expect(unitDef(p.units[0].defId).cost).toBe(1)
  }
})

test('처음 세 라운드의 야생은 꼬렛뿐이고, 상점에는 나오지 않는다', () => {
  for (const round of [1, 2, 3]) expect(wildTeam(round).map((u) => unitDef(u.defId).names[0])).toEqual(Array(round).fill('꼬렛'))
  expect(newPool()[wildTeam(1)[0].defId]).toBeUndefined()
})

test('어떤 포켓몬이든 혼자서 세 라운드의 꼬렛을 이긴다', () => {
  for (const def of UNITS)
    for (const round of [1, 2, 3])
      for (const row of [0, 3])
        for (let seed = 0; seed < 5; seed++) {
          const mine = [unit(1, { zone: 'board', row, col: (seed * 2) % 7 }, 1, def.id)]
          expect(simulate({ units: mine }, { units: wildTeam(round) }, seed, false).winner, `${def.id} ${round} ${row} ${seed}`).toBe('a')
        }
})

test('첫 꼬렛은 두세 방에 끝나지 않는다', () => {
  for (const def of UNITS.filter((u) => u.cost === 1)) {
    const { ticks } = simulate({ units: [unit(1, cell(3), 1, def.id)] }, { units: wildTeam(1) }, 1, false)
    // 가장 빠른 포푸니라가 다섯 대와 기술 한 번으로 이긴다.
    expect(ticks / CONFIG.tickRate, def.id).toBeGreaterThan(5)
    expect(ticks / CONFIG.tickRate, def.id).toBeLessThan(15)
  }
})

test('전투 중에 산 유닛은 보드의 유닛과는 준비 단계가 되어야 합쳐진다', () => {
  const fight = advance(at(4, { gold: 50, level: 1, units: [unit(1, cell(3)), unit(2, bench(0))], shop: [A, null, null, null, null] }))
  const r = apply(fight, 0, { t: 'buy', slot: 0 })
  if (!r.ok) throw new Error(r.reason)
  expect(r.state.players[0].units.map((u) => u.star)).toEqual([1, 1, 1])
  expect(advance(r.state).players[0].units).toMatchObject([{ uid: 1, star: 2, pos: cell(3) }])
})

test('전투 중에도 벤치끼리는 바로 합쳐지고, 보드의 2성과는 전투가 끝나자마자 3성이 된다', () => {
  // 벤치가 가득 찼다: 1성 둘, 2성 하나, 다른 유닛 여섯
  const full = Array.from({ length: CONFIG.benchSize }, (_, i) => unit(i + 2, bench(i), i === 2 ? 2 : 1, i < 3 ? A : UNITS[i].id))
  const fight = advance(at(4, { gold: 50, level: 1, units: [unit(1, cell(3), 2), ...full], shop: [A, null, null, null, null] }))
  const r = apply(fight, 0, { t: 'buy', slot: 0 })
  if (!r.ok) throw new Error(r.reason)
  const mine = r.state.players[0].units.filter((u) => u.defId === A)
  expect(mine).toMatchObject([{ uid: 1, star: 2, pos: cell(3) }, { uid: 2, star: 2, pos: bench(0) }, { uid: 4, star: 2, pos: bench(2) }])
  expect(replay(r.state, r.state.fights.find((f) => f.a === 0)!)).toEqual(replay(fight, fight.fights.find((f) => f.a === 0)!))
  expect(advance(r.state).players[0].units.filter((u) => u.defId === A)).toMatchObject([{ uid: 1, star: 3, pos: cell(3) }])
})

test('전투 중에 벤치가 가득 차면 벤치에서 합쳐지지 않는 유닛은 사지 못한다', () => {
  const full = Array.from({ length: CONFIG.benchSize }, (_, i) => unit(i + 2, bench(i), 1, i < 1 ? A : UNITS[i].id))
  const fight = advance(at(4, { gold: 50, level: 1, units: [unit(1, cell(3)), ...full], shop: [A, null, null, null, null] }))
  expect(apply(fight, 0, { t: 'buy', slot: 0 }).ok).toBe(false)
})

test('미뤄 둔 승급이 여럿이면 모두 한다', () => {
  const units = [unit(1, bench(0), 2), unit(2, bench(1), 2), ...[2, 3, 4].map((n) => unit(n + 1, bench(n)))]
  expect(advance(at(7, { units })).players[0].units).toMatchObject([{ defId: A, star: 3 }])
})

test('3성을 가진 계열은 상점에 나오지 않는다', () => {
  const only = Object.fromEntries(UNITS.map((u) => [u.id, u.id === A || u.id === UNITS[1].id ? 20 : 0]))
  for (let seed = 0; seed < 30; seed++) expect(rollShop(5, only, [], new Rng(seed), new Set([A])).shop).not.toContain(A)
  const s = at(6, { gold: 50, units: [unit(1, bench(0), 3)] })
  const pool = { ...Object.fromEntries(UNITS.map((u) => [u.id, 0])), [A]: 20, [UNITS[1].id]: 5 }
  const r = apply({ ...s, pool }, 0, { t: 'reroll' })
  if (!r.ok) throw new Error(r.reason)
  expect(r.state.players[0].shop).not.toContain(A)
})

test('연승과 연패 골드는 롤토체스와 같다: 2~4번 1, 5번 2, 6번부터 3', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 9].map((n) => income(9, 0, n) - CONFIG.income)).toEqual([0, 0, 1, 1, 1, 2, 3, 3])
  expect(income(9, 0, -5)).toBe(income(9, 0, 5))
})

test('첫 야생을 이기면 재료가 든 구체를 반드시 받는다', () => {
  const s = at(1, {})
  for (let rng = 0; rng < 20; rng++)
    for (const p of advance(advance({ ...s, rng })).players) expect((p.orbs ?? []).flatMap((o) => o.items).length + p.items.length).toBeGreaterThanOrEqual(1)
})

test('아이템 라운드에는 서로 다른 셋 가운데 하나를 고른다', () => {
  let s = advance(advance(at(6, { hp: 100 })))
  expect(s.round).toBe(7)
  const offer = s.players[0].offer!
  expect(new Set(offer).size).toBe(3)
  expect(offer.every((v) => VITAMINS.includes(v))).toBe(true)
  expect(apply(s, 0, { t: 'pick', index: 3 }).ok).toBe(false)
  const r = apply(s, 0, { t: 'pick', index: 1 })
  if (!r.ok) throw new Error(r.reason)
  expect(r.state.players[0].items).toEqual([...s.players[0].items, offer[1]])
  expect(apply(r.state, 0, { t: 'pick', index: 0 }).ok).toBe(false)
  // 고르지 않고 넘어가면 첫 번째를 받는다.
  const before = s.players[0].items.length
  s = advance(s)
  expect(s.players[0].items.slice(before)).toEqual([offer[0]])
  expect(s.players[0].offer).toBeUndefined()
})

test('시작 유닛도 풀에서 나온 것이라 유닛 총수가 맞는다', () => {
  const s = createMatch(9, AIS)
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
  }
  expect(sum).toEqual(newPool())
})

test('다른 사람의 전투도 다시 계산하면 결과가 같다', () => {
  let s = at(4, { gold: 0 })
  for (let k = 0; k < 6; k++) {
    s = advance(s)
    if (s.phase !== 'battle') continue
    for (const f of s.fights) {
      const again = replay(s, f)
      expect(again).toMatchObject({ winner: f.result.winner, survivors: f.result.survivors, ticks: f.result.ticks })
      expect(again.events.length).toBeGreaterThan(0)
    }
  }
})

test('사람의 지난 라운드 결과를 남긴다', () => {
  const s = advance(advance(at(4, {})))
  expect(s.players[0].history).toMatchObject([{ round: 4, foe: expect.any(Number), won: expect.any(Boolean) }])
})

test('제거기는 아이템 라운드마다 하나 받고, 쓰면 아이템이 모두 가방으로 돌아온다', () => {
  const s = advance(advance(at(6, { units: [{ ...unit(1, bench(0)), items: ['hp', 'atk+def'] }] })))
  expect(s.players[0].removers).toBe(1)
  const before = s.players[0].items.length
  const r = apply(s, 0, { t: 'unequip', uid: 1 })
  if (!r.ok) throw new Error(r.reason)
  const me = r.state.players[0]
  expect([me.removers, me.items.slice(before), me.units[0].items]).toEqual([0, ['hp', 'atk+def'], []])
  expect(apply(r.state, 0, { t: 'unequip', uid: 1 }).ok).toBe(false)
})

test('아이템이 없는 유닛에는 제거기를 쓰지 않는다', () => {
  const s = at(4, { removers: 1, units: [unit(1, bench(0))] })
  expect(apply(s, 0, { t: 'unequip', uid: 1 }).ok).toBe(false)
})

test('사면 몇 성이 되는지 미리 안다', () => {
  const ones = [unit(1, bench(0)), unit(2, bench(1))]
  expect(upgradeTo([], A)).toBeNull()
  expect(upgradeTo(ones, A)).toBe(2)
  expect(upgradeTo([...ones, unit(3, bench(2), 2), unit(4, bench(3), 2)], A)).toBe(3)
})

test('라운드 번호는 스테이지로 읽는다', () => {
  expect([1, 3, 4, 10, 11].map(stageOf)).toEqual([
    { stage: 1, step: 1, size: 3 }, { stage: 1, step: 3, size: 3 }, { stage: 2, step: 1, size: 7 }, { stage: 2, step: 7, size: 7 }, { stage: 3, step: 1, size: 7 },
  ])
})

test('3성을 만들면 상점에 떠 있던 같은 카드는 풀로 돌아간다', () => {
  const two = [unit(1, bench(0), 2), unit(2, bench(1), 2), unit(3, bench(2)), unit(4, bench(3))]
  for (const phase of ['prep', 'battle'] as const) {
    const s: MatchState = { ...at(4, { gold: 50, units: two, shop: [A, A, UNITS[1].id, A, null], locked: true }), phase }
    const r = apply(s, 0, { t: 'buy', slot: 0 })
    if (!r.ok) throw new Error(r.reason)
    expect(r.state.players[0].shop).toEqual([null, null, UNITS[1].id, null, null])
    expect(r.state.pool[A]).toBe(s.pool[A] + 2)
  }
})

test('전투 중에 산 뒤 아직 합치지 않은 유닛도 승급 표시에 넣는다', () => {
  const pending = [unit(1, bench(0), 2), unit(2, bench(1)), unit(3, bench(2)), unit(4, bench(3)), unit(5, bench(4)), unit(6, bench(5))]
  expect(upgradeTo(pending, A)).toBe(3)
})

test('이기면 1골드를 먼저 받고, 이자는 그 골드까지 넣어 계산한다', () => {
  const s = at(4, { gold: 49, level: 1, units: [{ ...unit(1, cell(3), 3, UNITS.findLast((u) => u.cost === 5)!.id) }] })
  const fight = advance(s)
  expect(fight.fights.find((f) => f.a === 0)!.result.winner).toBe('a')
  const paid = payWins(fight)
  expect(paid).toMatchObject({ phase: 'battle', round: 4 })
  expect(paid.players[0].gold).toBe(50)
  expect(payWins(paid)).toBe(paid)
  const next = advance(paid)
  expect(next.players[0].gold).toBe(50 + income(5, 50, 1))
  expect(advance(fight)).toEqual(next)
  // 기다리는 동안 팔아서 이자를 맞출 수 있다.
  const sold = apply({ ...paid, players: paid.players.map((p) => (p.id ? p : { ...p, gold: 48, units: [...p.units, unit(2, bench(0)), unit(3, bench(1))] })) }, 0, { t: 'sell', uid: 2 })
  if (!sold.ok) throw new Error(sold.reason)
  expect(sold.state.players[0].gold).toBe(49)
})

test('야생을 이겨도 승리 골드는 없다', () => {
  const fight = advance(at(1, { gold: 10 }))
  expect(payWins(fight).players[0].gold).toBe(10)
})
