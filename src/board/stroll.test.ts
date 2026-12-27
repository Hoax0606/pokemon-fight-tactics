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

test('가려는 쪽을 보며 걷고, 다 오면 앞을 본다', () => {
  const s = standAt({ x: 0, z: 0 })
  s.to = { x: -2, z: 0.5 }
  walk(s, 0.1)
  expect(s).toMatchObject({ walking: true, facing: 1, left: true })
  s.to = { x: s.x, z: -3 }
  walk(s, 0.1)
  expect(s.facing).toBe(2)
  for (let i = 0; i < 30; i++) walk(s, 0.1)
  expect(s).toMatchObject({ z: -3, walking: false, facing: 0 })
})

test('숲으로는 들어가지 않는다', () => {
  const { x, z } = inside({ x: 40, z: -40 })
  expect(Math.abs(x)).toBeLessThan(9)
  expect(Math.abs(z)).toBeLessThan(8)
})
