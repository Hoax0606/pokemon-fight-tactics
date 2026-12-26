import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { gainXp, income, lossDamage, nextStreak } from './economy'

test('수입은 기본, 이자, 연속 보너스의 합이다', () => {
  expect([1, 2, 3, 4, 5].map((r) => income(r, 0, 0))).toEqual([2, 2, 3, 4, 5])
  expect(income(5, 59, 0)).toBe(10)
  expect(income(5, 100, 0)).toBe(10)
  expect(income(5, 9, 0)).toBe(5)
  expect(income(5, 0, -5)).toBe(7)
  expect(income(5, 0, 12)).toBe(8)
  expect(income(5, 0, 1)).toBe(5)
})

test('연승과 연패는 반대 결과가 나오면 1부터 다시 센다', () => {
  expect(nextStreak(3, false)).toBe(-1)
  expect(nextStreak(-2, false)).toBe(-3)
  expect(nextStreak(-2, true)).toBe(1)
  expect(nextStreak(0, true)).toBe(1)
})

test('경험치는 여러 레벨을 한 번에 올리고 최대 레벨에서 멈춘다', () => {
  expect(gainXp(1, 0, 1)).toEqual({ level: 1, xp: 1 })
  const [a, b] = CONFIG.xpToNext
  expect(gainXp(1, 0, a + b + 1)).toEqual({ level: 3, xp: 1 })
  expect(gainXp(9, 0, 9999)).toEqual({ level: CONFIG.maxLevel, xp: 0 })
})

test('패배 피해는 라운드가 갈수록 커지고 생존 수를 더한다', () => {
  expect(lossDamage(1, 2)).toBe(2)
  expect(lossDamage(4, 3)).toBe(CONFIG.lossBase[1] + 3)
  expect(lossDamage(10, 3)).toBe(3)
  expect(lossDamage(501, 0)).toBe(CONFIG.lossBase.at(-1))
})
