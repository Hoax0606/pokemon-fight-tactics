import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import { simulate } from '../game/battle/sim'
import { randomTeam } from '../game/battle/testkit'
import { Rng } from '../game/rng'
import type { BattleEvent, UnitDef } from '../game/types'
import { hexToWorld } from './coords'
import { BattlePlayer, sizeOf } from './player'

const battle = (seed: number) => {
  const rng = new Rng(seed)
  return simulate(randomTeam(rng, 8), randomTeam(rng, 8), seed)
}
const playAll = (events: BattleEvent[], dt: number, speed = 1) => {
  const p = new BattlePlayer(events)
  let seen = 0
  for (let i = 0; i < 1e5 && !p.done; i++) seen += p.step(dt, speed).length
  return { p, seen }
}

test('화면 속도가 달라도 같은 결과로 끝난다', () => {
  for (const seed of [1, 2, 3]) {
    const r = battle(seed)
    const end = ({ p }: ReturnType<typeof playAll>) => [...p.views.values()].map((v) => [v.id, v.hp, v.alive])
    const fast = playAll(r.events, 1 / 60)
    expect(end(playAll(r.events, 1 / 20))).toEqual(end(fast))
    expect(end(playAll(r.events, 1 / 60, 2))).toEqual(end(fast))
    const left = [...fast.p.views.values()].filter((v) => v.alive && !v.clone)
    expect(left.filter((v) => v.side === 'a')).toHaveLength(r.survivors.a)
    expect(left.filter((v) => v.side === 'b')).toHaveLength(r.survivors.b)
  }
})

test('시작하자마자 모든 유닛이 자리에 있다', () => {
  const r = battle(4)
  const p = new BattlePlayer(r.events)
  const spawns = r.events.filter((e) => e.k === 'spawn')
  expect(p.views.size).toBe(spawns.length)
  for (const e of spawns) expect(p.views.get(e.id)).toMatchObject(hexToWorld(e.at))
})

test('탭이 오래 숨겨졌다 돌아와도 0.1초만 진행한다', () => {
  const r = battle(5)
  const p = new BattlePlayer(r.events)
  p.step(60, 1)
  expect(p.tick).toBeCloseTo(3)
  p.step(60, 2)
  expect(p.tick).toBeCloseTo(9)
})

const NEAR = UNITS.find((u) => u.stats.range === 1)!.id
const FAR = UNITS.find((u) => u.stats.range > 1)!.id
const stand = (id: number, side: 'a' | 'b', r: number, c: number, defId = NEAR): BattleEvent => ({
  t: 0, k: 'spawn', id, side, defId, star: 1, at: { r, c }, hp: 100, scale: 1, clone: false, items: [],
})
const gap = (p: BattlePlayer, i: number, j: number) => {
  const [a, b] = [p.views.get(i)!, p.views.get(j)!]
  return Math.hypot(a.x - b.x, a.z - b.z)
}

test('여러 칸을 갈 때 멈칫하거나 꺾이지 않고 목적지 가까이에 선다', () => {
  const path = [{ r: 5, c: 1 }, { r: 4, c: 2 }, { r: 4, c: 3 }, { r: 3, c: 3 }]
  const p = new BattlePlayer([
    stand(0, 'a', 5, 0),
    ...path.map((to, i): BattleEvent => ({ t: 10 + i * 15, k: 'move', id: 0, to, ticks: 15 })),
    { t: 200, k: 'end', winner: 'a' },
  ])
  const v = p.views.get(0)!
  let [x, z, vx, vz] = [v.x, v.z, 0, 0]
  let jolt = 0
  for (let i = 0; i < 300; i++) {
    p.step(1 / 60, 1)
    const [nx, nz] = [v.x - x, v.z - z]
    jolt = Math.max(jolt, Math.hypot(nx - vx, nz - vz))
    if (p.tick > 25 && p.tick < 55) {
      expect(Math.hypot(nx, nz) * 60).toBeGreaterThan(1.5)
      expect(v.anim).toBe('walk')
    }
    ;[x, z, vx, vz] = [v.x, v.z, nx, nz]
  }
  expect(jolt).toBeLessThan(0.02)
  const end = hexToWorld(path.at(-1)!)
  expect(Math.hypot(v.x - end.x, v.z - end.z)).toBeLessThan(0.3)
  expect(v.anim).toBe('idle')
})

test('근거리는 상대에게 바짝 붙고 원거리는 떨어져서 싸운다', () => {
  const p = new BattlePlayer([
    stand(0, 'a', 4, 0), stand(1, 'b', 3, 0),
    stand(2, 'a', 4, 6, FAR), stand(3, 'b', 1, 5, FAR),
    ...[[0, 1], [1, 0], [2, 3], [3, 2]].map(([id, target]): BattleEvent => ({ t: 1, k: 'attack', id, target, miss: false })),
    { t: 100, k: 'end', winner: 'a' },
  ])
  const before = gap(p, 2, 3)
  for (let i = 0; i < 90; i++) p.step(1 / 60, 1)
  expect(gap(p, 0, 1)).toBeLessThan(1.3)
  expect(gap(p, 0, 1)).toBeGreaterThan(0.9)
  expect(Math.abs(gap(p, 2, 3) - before)).toBeLessThan(0.5)
})

test('상대가 쓰러져도 근거리는 선 채로 뒤로 미끄러지지 않는다', () => {
  const p = new BattlePlayer([
    stand(0, 'a', 4, 0), stand(1, 'b', 3, 0),
    { t: 1, k: 'attack', id: 0, target: 1, miss: false },
    { t: 60, k: 'death', id: 1 },
    { t: 200, k: 'end', winner: 'a' },
  ])
  while (p.tick < 60) p.step(1 / 60, 1)
  const { x, z } = p.views.get(0)!
  while (p.tick < 120) p.step(1 / 60, 1)
  const after = p.views.get(0)!
  expect(after.anim).toBe('idle')
  expect(Math.hypot(after.x - x, after.z - z)).toBeLessThan(0.05)
})

test('이름이 바뀌지 않는 승급만 크기를 키운다', () => {
  const names = (a: string, b: string, c: string) => ({ ...UNITS[0], names: [a, b, c] }) as UnitDef
  expect(([1, 2, 3] as const).map((s) => sizeOf(names('가', '나', '다'), s))).toEqual([1, 1, 1])
  const one = ([1, 2, 3] as const).map((s) => sizeOf(names('가', '나', '나'), s))
  expect(one[1]).toBe(1)
  expect(one[2]).toBeGreaterThan(1)
  const none = ([1, 2, 3] as const).map((s) => sizeOf(names('가', '가', '가'), s))
  expect(none[1]).toBeGreaterThan(1)
  expect(none[2]).toBeGreaterThan(none[1])
})

test('싸울 때는 상대 쪽을, 움직일 때는 가는 쪽을 본다', () => {
  const spawn = (id: number, side: 'a' | 'b', at: { r: number; c: number }): BattleEvent => ({
    t: 0, k: 'spawn', id, side, defId: UNITS[0].id, star: 1, at, hp: 100, scale: 1, clone: false, items: [],
  })
  const p = new BattlePlayer([
    spawn(0, 'a', { r: 4, c: 3 }),
    spawn(1, 'b', { r: 4, c: 0 }),
    { t: 1, k: 'attack', id: 0, target: 1, miss: false },
    { t: 30, k: 'move', id: 0, to: { r: 4, c: 4 }, ticks: 5 },
    { t: 60, k: 'end', winner: 'a' },
  ])
  const v = p.views.get(0)!
  expect([v.dir, p.views.get(1)!.dir]).toEqual([4, 0])
  p.step(0.1, 1)
  expect(v.dir).toBe(6)
  for (let i = 0; i < 60; i++) p.step(1 / 60, 1)
  expect(v.dir).toBe(2)
})

test('전투 중 멀리 옮겨도 끊기지 않고 따라간다', () => {
  const p = new BattlePlayer([
    stand(0, 'a', 4, 3),
    { t: 30, k: 'move', id: 0, to: { r: 1, c: 6 }, ticks: 8 },
    { t: 120, k: 'end', winner: 'a' },
  ])
  const v = p.views.get(0)!
  let far = 0
  while (!p.done) {
    const { x, z } = v
    p.step(1 / 60, 1)
    far = Math.max(far, Math.hypot(v.x - x, v.z - z))
  }
  expect(far).toBeGreaterThan(0.1)
  expect(far).toBeLessThan(0.9)
})

test('승부가 난 뒤에는 배속과 관계없이 2초를 기다린다', () => {
  for (const speed of [1, 2]) {
    const p = new BattlePlayer([stand(0, 'a', 4, 0), { t: 30, k: 'end', winner: 'a' }])
    let waited = 0
    while (!p.done) {
      p.step(1 / 60, speed)
      if (p.over) waited += 1 / 60
    }
    expect(waited).toBeCloseTo(2, 1)
  }
})

test('승부가 나면 시계가 멈춰 연장전으로 넘어가지 않는다', () => {
  const p = new BattlePlayer([stand(0, 'a', 4, 0), { t: 29 * 30, k: 'end', winner: 'a' }])
  while (!p.done) p.step(1 / 60, 1)
  expect(p.log.time).toBeLessThan(29.1)
})

test('볼에서 나오는 동안에는 전투가 흐르지 않고, 끝나면 처음부터 싸운다', () => {
  const p = new BattlePlayer([stand(0, 'a', 4, 0), stand(1, 'b', 3, 0), { t: 60, k: 'end', winner: 'a' }], 'away')
  expect([p.stage, p.waiting, p.views.get(1)!.out]).toEqual(['leave', true, 0])
  for (let i = 0; i < 60; i++) p.step(1 / 60, 2)
  expect([p.tick, p.log.time, p.over]).toEqual([0, 0, false])
  for (let i = 0; i < 600 && p.waiting; i++) p.step(1 / 60, 1)
  p.step(0.1, 1)
  expect(p.tick).toBeCloseTo(3)
  while (p.tick < 62) p.step(1 / 60, 1)
  expect(p.stage).toBe(null)
  while (!p.done) p.step(1 / 60, 1)
  expect(p.stage).toBe('back')
})

test('곧 쓸 기술을 미리 한 번씩만 알려 준다', () => {
  const { events } = battle(1)
  // 시작하자마자 쓰는 기술은 미리 알릴 틈이 없다.
  const casts = events.filter((e) => e.k === 'cast' && e.t > 0)
  const p = new BattlePlayer(events)
  const seen: BattleEvent[] = []
  while (!p.done) {
    p.step(1 / 60, 1)
    for (let e = p.nextCast(12); e; e = p.nextCast(12)) {
      expect(e.t).toBeLessThanOrEqual(p.tick + 12)
      seen.push(e)
    }
  }
  expect(casts.length).toBeGreaterThan(0)
  expect(seen).toEqual(casts)
})

const spawned = (id: number, side: 'a' | 'b', r: number): BattleEvent =>
  ({ t: 0, k: 'spawn', id, side, defId: 'lopunny', star: 1, at: { r, c: 3 }, hp: 100, scale: 1, clone: false, items: [] })

test('다른 전투를 보는 사이 지나간 기술은 뒤늦게 알려 주지 않는다', () => {
  const p = new BattlePlayer([spawned(1, 'a', 4), ...[10, 20, 40].map((t): BattleEvent => ({ t, k: 'cast', id: 1, targets: [] })), { t: 90, k: 'end', winner: 'draw' }])
  for (let i = 0; i < 10; i++) p.step(0.1, 1)
  expect(p.nextCast(12)?.t).toBe(40)
  expect(p.nextCast(12)).toBeNull()
})

test('공중에 뜬 채로 쓰러지거나 전투가 끝나면 내려온다', () => {
  const up = (id: number) => ({ t: 5, k: 'status', id, status: 'invuln', on: true }) as const
  const p = new BattlePlayer([spawned(1, 'a', 4), spawned(2, 'b', 3), up(1), up(2), { t: 10, k: 'death', id: 2 }, { t: 20, k: 'end', winner: 'a' }])
  p.step(0.1, 2)
  expect(p.views.get(1)!.statuses.has('invuln')).toBe(true)
  for (let i = 0; i < 3; i++) p.step(0.1, 1)
  expect(p.views.get(2)!.statuses.has('invuln')).toBe(false)
  for (let i = 0; i < 5; i++) p.step(0.1, 1)
  expect(p.views.get(1)!.statuses.has('invuln')).toBe(false)
})

test('쓰러진 유닛의 늦은 기술은 몸을 다시 일으키지 않는다', () => {
  const p = new BattlePlayer([spawned(1, 'a', 4), { t: 5, k: 'death', id: 1 }, { t: 8, k: 'cast', id: 1, targets: [], again: true }, { t: 90, k: 'end', winner: 'b' }])
  for (let i = 0; i < 5; i++) p.step(0.1, 1)
  expect(p.views.get(1)!.anim).toBe('faint')
})

test('튕겼다 돌아오면 그동안 흐른 만큼 가 있고, 끝났으면 결과에서 기다린다', () => {
  const { events } = battle(3)
  const back = new BattlePlayer(events, 'away').resume(30, 2)
  expect(back.waiting).toBe(false)
  expect(back.tick).toBeCloseTo(90, 0)
  // 등장하는 동안 떠났으면 남은 시간은 등장부터 쓴다.
  expect(new BattlePlayer(events, 'away').resume(0, 1).waiting).toBe(true)
  const late = new BattlePlayer(events, 'away').resume(30, 86400)
  expect([late.over, late.done]).toEqual([true, false])
})
