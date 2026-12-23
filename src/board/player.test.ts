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

test('이동은 두 칸 사이를 이어서 움직인다', () => {
  const at = { r: 4, c: 0 }
  const to = { r: 4, c: 1 }
  const p = new BattlePlayer([
    { t: 0, k: 'spawn', id: 0, side: 'a', defId: UNITS[0].id, star: 1, at, hp: 100, scale: 1, clone: false },
    { t: 0, k: 'move', id: 0, to, ticks: 15 },
    { t: 60, k: 'end', winner: 'a' },
  ])
  for (let i = 0; i < 15; i++) p.step(1 / 60, 1)
  const v = p.views.get(0)!
  expect(v.x).toBeCloseTo((hexToWorld(at).x + hexToWorld(to).x) / 2)
  expect(v.anim).toBe('walk')
  for (let i = 0; i < 20; i++) p.step(1 / 60, 1)
  expect(v.x).toBeCloseTo(hexToWorld(to).x)
  expect(v.anim).toBe('idle')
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
