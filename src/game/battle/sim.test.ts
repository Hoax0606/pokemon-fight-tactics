import { expect, test } from 'vitest'
import { CONFIG } from '../../data/config'
import { VITAMIN_STATS } from '../../data/items'
import { UNITS } from '../../data/units'
import { Rng } from '../rng'
import { Sim, seconds, simulate } from './sim'
import { randomTeam, team, violations } from './testkit'

const MELEE = UNITS[0].id
const LIMIT = (CONFIG.battleSeconds + CONFIG.overtimeSeconds) * CONFIG.tickRate

test('같은 배치와 시드는 같은 결과를 낸다', () => {
  const rng = new Rng(5)
  const [a, b] = [randomTeam(rng, 8), randomTeam(rng, 8)]
  const full = simulate(a, b, 77)
  expect(simulate(a, b, 77)).toEqual(full)
  expect(simulate(a, b, 77, false)).toEqual({ ...full, events: [] })
  expect(full.events.length).toBeGreaterThan(50)
})

test('무작위 전투 200판이 규칙을 지키고 제한 시간 안에 끝난다', () => {
  const rng = new Rng(11)
  let decided = 0
  for (let i = 0; i < 200; i++) {
    const r = simulate(randomTeam(rng, 1 + rng.int(10)), randomTeam(rng, 1 + rng.int(10)), i)
    expect(violations(r.events), `판 ${i}`).toEqual([])
    expect(r.ticks).toBeLessThanOrEqual(LIMIT)
    if (r.winner !== 'draw') decided++
  }
  expect(decided).toBeGreaterThan(180)
})

test('3마리는 1마리를 이기고 생존 수를 센다', () => {
  const r = simulate(team(MELEE), team(MELEE, MELEE, MELEE), 1)
  expect(r.winner).toBe('b')
  expect(r.survivors.a).toBe(0)
  expect(r.survivors.b).toBeGreaterThan(0)
})

test('빈 팀은 바로 지고 둘 다 비면 무승부다', () => {
  expect(simulate(team(), team(MELEE), 1)).toMatchObject({ winner: 'b', ticks: 0, survivors: { a: 0, b: 1 } })
  expect(simulate(team(), team(), 1).winner).toBe('draw')
})

test('벤치 유닛은 싸우지 않는다', () => {
  const bench = team(MELEE)
  bench.units[0].pos = { zone: 'bench', slot: 0 }
  expect(simulate(bench, team(MELEE), 1).winner).toBe('b')
})

test('같은 팀끼리 싸우면 어느 쪽도 크게 유리하지 않다', () => {
  const rng = new Rng(21)
  let a = 0
  let b = 0
  for (let i = 0; i < 400; i++) {
    const t = randomTeam(rng, 6)
    const w = simulate(t, t, i, false).winner
    if (w === 'a') a++
    if (w === 'b') b++
  }
  expect(a / (a + b)).toBeGreaterThan(0.4)
  expect(a / (a + b)).toBeLessThan(0.6)
})

test('방어 100이면 피해가 절반이고 true 피해는 줄지 않는다', () => {
  const s = new Sim(team(MELEE), team(MELEE), 1, false)
  const [src, dst] = s.fighters
  dst.stats.def = 100
  dst.stats.spDef = 0
  const hp = dst.hp
  s.hit(src, dst, 100, 'physical')
  expect(hp - dst.hp).toBeCloseTo(50)
  s.hit(src, dst, 100, 'special')
  expect(hp - dst.hp).toBeCloseTo(150)
  s.hit(src, dst, 100, 'true')
  expect(hp - dst.hp).toBeCloseTo(250)
})

test('연장전에는 1초마다 피해와 공격 속도가 1.1배씩 늘고, 회복과 보호막은 10%씩 70%까지 줄어든다', () => {
  const at = (secs: number) => {
    const s = new Sim(team(MELEE), team(MELEE), 1, false)
    const [src, dst] = s.fighters
    const pace = s.attackTicks(src)
    Object.assign(dst, { hp: 1e5, maxHp: 1e6 })
    s.tick = seconds(CONFIG.battleSeconds + secs)
    s.hit(src, dst, 100, 'true')
    const damage = 1e5 - dst.hp
    s.heal(dst, 100, { from: null, cause: 'skill' })
    const healed = dst.hp - (1e5 - damage)
    s.addShield(dst, 100, { from: null, cause: 'skill' })
    return { damage, healed, shield: dst.shield, speed: pace / s.attackTicks(src) }
  }
  expect(at(-1)).toEqual({ damage: 100, healed: 100, shield: 100, speed: 1 })
  expect(at(0).damage).toBeCloseTo(110)
  expect(at(0).healed).toBeCloseTo(90)
  expect(at(5).damage).toBeCloseTo(100 * 1.1 ** 6)
  expect(at(5).speed).toBeCloseTo(1.1 ** 6, 0)
  expect(at(3).shield).toBeCloseTo(60)
  expect(at(14).healed).toBeCloseTo(30)
  expect(at(14).shield).toBeCloseTo(30)
})

test('연장전에도 빼앗은 보호막은 줄지 않는다', () => {
  const s = new Sim(team(MELEE), team(MELEE), 1, false)
  const [a, b] = s.fighters
  s.tick = seconds(CONFIG.battleSeconds + 10)
  b.shield = 100
  s.steal(a, b, 'x', 0)
  expect([a.shield, b.shield]).toEqual([100, 0])
})

test('보호막이 HP보다 먼저 줄어든다', () => {
  const s = new Sim(team(MELEE), team(MELEE), 1, false)
  const [src, dst] = s.fighters
  dst.shield = 60
  const hp = dst.hp
  s.hit(src, dst, 100, 'true')
  expect(dst.shield).toBe(0)
  expect(hp - dst.hp).toBeCloseTo(40)
})

test('기력이 가득 차면 기술을 쓰고 기력이 0이 된다', () => {
  const { events } = simulate(team(MELEE), team(MELEE), 3)
  const cast = events.findIndex((e) => e.k === 'cast')
  expect(cast).toBeGreaterThan(0)
  const caster = (events[cast] as { id: number }).id
  const manas = events.slice(0, cast).filter((e) => e.k === 'mana' && e.id === caster)
  expect(manas.at(-1)).toMatchObject({ mana: 0 })
  expect(manas.at(-2)).toMatchObject({ mana: UNITS[0].stats.manaMax })
})

test('별과 아이템이 능력치를 올린다', () => {
  const setup = team([MELEE, 2])
  setup.units[0].items = ['hp+atk', 'mana']
  const [f] = new Sim(setup, team(MELEE), 1, false).fighters
  expect(f.maxHp).toBeCloseTo(UNITS[0].stats.hp * CONFIG.starMult + VITAMIN_STATS.hp)
  expect(f.stats.atk).toBeCloseTo(UNITS[0].stats.atk * CONFIG.starMult + VITAMIN_STATS.atk)
  expect(f.mana).toBe(VITAMIN_STATS.mana)
})

test('기절한 유닛은 움직이지 않는다', () => {
  const s = new Sim(team(MELEE), team(MELEE), 1, false)
  const [a, b] = s.fighters
  s.addStatus(a, 'stun', 1000, 0)
  const from = a.at
  for (let i = 0; i < 150; i++) s.step()
  expect(a.at).toEqual(from)
  expect(a.hp).toBeLessThan(a.maxHp)
  expect(b.hp).toBe(b.maxHp)
})

test('기준 전투의 결과가 의도 없이 바뀌지 않는다', () => {
  const summary = [1, 2, 3].map((seed) => {
    const rng = new Rng(seed)
    const { winner, survivors, ticks } = simulate(randomTeam(rng, 7), randomTeam(rng, 7), seed, false)
    return `${winner} ${survivors.a}:${survivors.b} ${ticks}`
  })
  expect(summary).toMatchInlineSnapshot(`
    [
      "b 0:3 236",
      "b 0:7 245",
      "b 0:5 448",
    ]
  `)
})
