import { expect, test } from 'vitest'
import { Rng, next } from './rng'

test('같은 시드는 같은 값을 만든다', () => {
  const a = new Rng(42)
  const b = new Rng(42)
  const xs = Array.from({ length: 100 }, () => a.float())
  expect(Array.from({ length: 100 }, () => b.float())).toEqual(xs)
  expect(new Set(xs).size).toBeGreaterThan(95)
})

test('값은 0 이상 1 미만이다', () => {
  const r = new Rng(7)
  for (let i = 0; i < 10_000; i++) {
    const v = r.float()
    expect(v >= 0 && v < 1).toBe(true)
  }
})

test('저장한 seed로 이어서 만들 수 있다', () => {
  const a = new Rng(9)
  a.float()
  const resumed = new Rng(a.seed)
  expect(resumed.float()).toBe(a.float())
  const [value, seed] = next(9)
  const b = new Rng(9)
  expect(b.float()).toBe(value)
  expect(b.seed).toBe(seed)
})

test('int와 pick은 범위 안의 모든 값을 고른다', () => {
  const r = new Rng(3)
  const seen = new Set(Array.from({ length: 500 }, () => r.int(6)))
  expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5])
  expect(new Set(Array.from({ length: 200 }, () => r.pick(['a', 'b'])))).toEqual(new Set(['a', 'b']))
})
