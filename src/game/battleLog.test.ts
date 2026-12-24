import { expect, test } from 'vitest'
import { Sim, simulate } from './battle/sim'
import { randomTeam, team } from './battle/testkit'
import { BattleLog, detail, meter } from './battleLog'
import { Rng } from './rng'

const logOf = (events: Sim['events']) => {
  const log = new BattleLog()
  for (const e of events) log.add(e)
  return log
}
const total = (rows: { total: number }[]) => rows.reduce((sum, r) => sum + r.total, 0)

test('체력이나 보호막이 바뀐 사건에는 모두 주인과 원인과 양이 있다', () => {
  for (let seed = 0; seed < 150; seed++) {
    const rng = new Rng(seed)
    const { events } = simulate(randomTeam(rng, 10), randomTeam(rng, 10), seed)
    const now = new Map<number, number>()
    for (const e of events) {
      if (e.k === 'spawn') now.set(e.id, e.hp)
      if (e.k === 'revive') now.set(e.id, e.hp)
      if (e.k !== 'hp') continue
      const was = now.get(e.id)!
      now.set(e.id, e.hp + e.shield)
      if (!e.by) {
        // 섀도스틸에 보호막을 빼앗긴 때뿐이다.
        expect(e.delta, `${seed}/${e.t}`).toBe(0)
        continue
      }
      const sign = e.by.kind === 'heal' || e.by.kind === 'shield' ? 1 : -1
      expect(e.hp + e.shield - was, `${seed}/${e.t} ${e.by.cause}`).toBeCloseTo(sign * e.by.amount)
    }
  }
})

test('준 피해의 합과 받은 피해의 합이 양쪽에서 같다', () => {
  for (let seed = 0; seed < 30; seed++) {
    const rng = new Rng(seed)
    const log = logOf(simulate(randomTeam(rng, 8), randomTeam(rng, 8), seed).events)
    for (const [side, foe] of [['a', 'b'], ['b', 'a']] as const) {
      const recoil = meter(log, foe, 'taken').flatMap((r) => detail(log, foe, 'taken', r.id).causes).filter((c) => c.cause === 'recoil')
      expect(total(meter(log, side, 'dealt')) + recoil.reduce((s, c) => s + c.amount, 0)).toBeCloseTo(total(meter(log, foe, 'taken')))
    }
  }
})

test('기본 공격과 기술, 때린 대상을 나눠 남긴다', () => {
  const s = new Sim(team('infernape'), team('golurk', 'golurk'), 1)
  const [src, x, y] = s.fighters
  s.hit(src, x, 50, 'true')
  s.hit(src, x, 30, 'true')
  s.hit(src, y, 20, 'true', false, 0, { from: src.id, cause: 'skill' })
  const log = logOf(s.events)
  const [row] = meter(log, 'a', 'dealt')
  expect(row).toMatchObject({ id: 0, total: 100, parts: { true: 100 } })
  const d = detail(log, 'a', 'dealt', 0)
  expect(d.causes).toMatchObject([{ cause: 'attack', amount: 80, count: 2 }, { cause: 'skill', amount: 20, count: 1 }])
  expect(d.others.map((o) => [o.id, o.amount])).toEqual([[1, 80], [2, 20]])
  expect(detail(log, 'b', 'taken', 1).others).toMatchObject([{ id: 0, amount: 80 }])
})

test('화상과 독은 건 유닛의 피해로 남고, 불비는 시너지 줄로 모인다', () => {
  const s = new Sim(team('charizard', 'salazzle'), team('golurk'), 1)
  const [fire, , dst] = s.fighters
  s.fighters.forEach((f) => (f.nextAttack = 1e9))
  s.addStatus(dst, 'burn', 100, 0.1, fire.id)
  s.addPoison(dst, 2, 5, 1)
  for (let i = 0; i < 31; i++) s.step()
  s.hit(null, dst, 7, 'true', false, 0, { from: null, cause: 'fire' })
  const log = logOf(s.events)
  expect(detail(log, 'a', 'dealt', 0).causes).toMatchObject([{ cause: 'burn' }])
  expect(detail(log, 'a', 'dealt', 1).causes).toMatchObject([{ cause: 'poison', amount: 10 }])
  expect(meter(log, 'a', 'dealt').at(-1)).toMatchObject({ id: null, total: 7 })
})

test('강철 반사는 맞은 유닛의 피해로 남는다', () => {
  const s = new Sim(team('aggron'), team('infernape'), 1)
  s.tiers.a.steel = 3
  s.hit(s.fighters[1], s.fighters[0], 100, 'true')
  expect(detail(logOf(s.events), 'a', 'dealt', 0).causes).toMatchObject([{ cause: 'steel', amount: 15 }])
})

test('넘치는 피해는 세지 않고, 처치는 마지막에 때린 유닛이 갖는다', () => {
  const s = new Sim(team('infernape', 'infernape'), team('golurk', 'golurk'), 1)
  const [a, b, dst] = s.fighters
  s.hit(a, dst, 10, 'true')
  s.hit(b, dst, 1e6, 'true')
  const rows = meter(logOf(s.events), 'a', 'dealt')
  expect(total(rows)).toBeCloseTo(dst.maxHp)
  expect(rows.map((r) => [r.id, r.kills])).toEqual([[1, 1], [0, 0]])
})

test('악 시너지의 즉시 쓰러뜨리기도 남은 체력만큼 피해로 남는다', () => {
  const s = new Sim(team('weavile'), team('golurk', 'golurk'), 1)
  s.tiers.a.dark = 3
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp * 0.15
  s.hit(src, dst, dst.maxHp * 0.05, 'true')
  expect(dst.alive).toBe(false)
  expect(detail(logOf(s.events), 'a', 'dealt', 0).causes.map((c) => c.cause).sort()).toEqual(['attack', 'dark'])
})

test('치유와 보호막은 준 유닛의 줄에 남는다', () => {
  const s = new Sim(team('pelipper', 'golurk'), team('golurk'), 1)
  const [src, ally] = s.fighters
  ally.hp = 10
  s.heal(ally, 40, { from: src.id, cause: 'skill' })
  s.addShield(ally, 60, { from: src.id, cause: 'skill' })
  const [row] = meter(logOf(s.events), 'a', 'healed')
  expect(row).toMatchObject({ id: 0, total: 100, parts: { heal: 40, shield: 60 } })
})
