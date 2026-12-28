import { expect, test } from 'vitest'
import { across, worldToHex, worldToPos } from './coords'
import { HOME, inside, standAt, walk } from './stroll'

test('트레이너가 처음 서는 곳은 칸도 벤치도 아니다', () => {
  for (const p of [HOME, across(HOME)]) {
    expect(worldToHex(p.x, p.z)).toBeNull()
    expect(worldToPos(p.x, p.z)).toBeNull()
    expect(inside(p)).toEqual(p)
  }
})

test('가려는 쪽을 보며 걷고, 다 오면 보던 쪽을 보다가 앞으로 돌아선다', () => {
  const s = standAt({ x: 0, z: 0 })
  s.to = { x: -2, z: 0.5 }
  walk(s, 0.1)
  expect(s).toMatchObject({ walking: true, facing: 1, left: true })
  s.to = { x: s.x, z: -3 }
  walk(s, 0.1)
  expect(s.facing).toBe(2)
  for (let i = 0; i < 40; i++) walk(s, 0.1)
  expect(s).toMatchObject({ z: -3, walking: false, facing: 0 })
})

test('천천히 출발하고 멈추며, 지나치지 않는다', () => {
  const s = standAt({ x: 0, z: 0 })
  s.to = { x: 5, z: 0 }
  const moved: number[] = []
  for (let i = 0; i < 200 && (s.walking || !i); i++) {
    const { x } = s
    walk(s, 1 / 60)
    moved.push(s.x - x)
  }
  const top = Math.max(...moved)
  expect(s).toMatchObject({ x: 5, walking: false, facing: 1, left: false })
  expect(Math.min(...moved)).toBeGreaterThan(0)
  expect(moved[0]).toBeLessThan(top / 4)
  expect(moved.at(-2)!).toBeLessThan(top / 2)
  // 걸음은 간 거리에 맞춘다. 발이 미끄러져 보이지 않게.
  expect(s.gone).toBeCloseTo(5)
})

test('대각선으로 가다 조금 틀어도 보는 쪽이 왔다 갔다 하지 않는다', () => {
  const s = standAt({ x: 0, z: 0 })
  s.to = { x: 5, z: 4.8 }
  walk(s, 0.05)
  expect(s.facing).toBe(1)
  s.to = { x: s.x + 4.8, z: s.z + 5 }
  walk(s, 0.05)
  expect(s.facing).toBe(1)
})

test('움직임을 줄이면 한 번에 옮겨 간다', () => {
  const s = standAt({ x: 0, z: 0 })
  s.to = { x: 6, z: -3 }
  walk(s, 100)
  expect(s).toMatchObject({ x: 6, z: -3, walking: false })
})

test('숲으로는 들어가지 않는다', () => {
  const { x, z } = inside({ x: 40, z: -40 })
  expect(Math.abs(x)).toBeLessThan(9)
  expect(Math.abs(z)).toBeLessThan(8)
})
