import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { FLIGHT, Volley, volleyOf } from './aftermath'
import { LINGER_TICKS } from './player'

const LINGER = LINGER_TICKS / CONFIG.tickRate

test('날아가는 빛이 깎는 양을 더하면 잃는 체력과 같고, 다음 라운드 전에 모두 닿는다', () => {
  for (const [amount, survivors] of [[3, 3], [9, 5], [17, 10], [2, 0], [8, 20]]) {
    const shots = volleyOf(amount, survivors)
    expect(shots.reduce((sum, s) => sum + s.amount, 0)).toBe(amount)
    expect(shots.filter((s) => s.from !== null).length).toBeLessThanOrEqual(survivors)
    expect(Math.max(...shots.map((s) => s.at)) + FLIGHT).toBeLessThan(LINGER - 0.3)
  }
  expect(volleyOf(0, 4)).toEqual([])
})

test('빛은 저마다 한 번씩 떠나고 한 번씩 닿는다', () => {
  const v = new Volley(volleyOf(6, 4), 0)
  const [gone, hit]: number[][] = [[], []]
  for (let i = 0; i < 200; i++) v.step(1 / 60, (s) => gone.push(s.amount), (s) => hit.push(s.amount))
  expect(gone).toHaveLength(5)
  expect(hit).toEqual(gone)
})
