import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { UNITS, unitDef } from '../data/units'
import { Rng } from './rng'
import { newPool, rollShop } from './shop'

const EMPTY = Object.fromEntries(UNITS.map((u) => [u.id, 0]))
const total = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0)

function costShare(level: number, rolls: number) {
  const rng = new Rng(1)
  const seen = [0, 0, 0, 0, 0]
  for (let i = 0; i < rolls; i++)
    for (const id of rollShop(level, newPool(), [], rng).shop) seen[unitDef(id!).cost - 1]++
  return seen.map((n) => (n / (rolls * CONFIG.shopSize)) * 100)
}

test('레벨 1 상점에는 코스트 1만 나온다', () => {
  expect(costShare(1, 200)).toEqual([100, 0, 0, 0, 0])
})

test('레벨 7 상점의 코스트 비율은 등장 확률과 비슷하다', () => {
  costShare(7, 2000).forEach((p, i) => expect(Math.abs(p - CONFIG.odds[6][i])).toBeLessThan(3))
})

test('진열한 만큼 풀이 줄고 다시 뽑으면 돌아온다', () => {
  const rng = new Rng(2)
  const first = rollShop(5, newPool(), [], rng)
  expect(total(first.pool)).toBe(total(newPool()) - CONFIG.shopSize)
  const second = rollShop(5, first.pool, first.shop, rng)
  expect(total(second.pool)).toBe(total(newPool()) - CONFIG.shopSize)
})

test('남은 계열만 나오고 마지막 1마리는 한 칸에만 나온다', () => {
  const id = UNITS[0].id
  const rng = new Rng(3)
  expect(rollShop(9, { ...EMPTY, [id]: 30 }, [], rng).shop).toEqual([id, id, id, id, id])
  const one = rollShop(9, { ...EMPTY, [id]: 1 }, [], rng)
  expect(one.shop.filter(Boolean)).toEqual([id])
  expect(rollShop(9, one.pool, [], rng).shop).toEqual([null, null, null, null, null])
})

test('입력으로 준 풀을 바꾸지 않는다', () => {
  const pool = newPool()
  rollShop(5, pool, [UNITS[0].id], new Rng(4))
  expect(pool).toEqual(newPool())
})
