import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { Volley, volleyOf } from './aftermath'
import { LINGER_TICKS } from './player'

const LINGER = LINGER_TICKS / CONFIG.tickRate

test('날아가는 빛이 깎는 양을 더하면 잃는 체력과 같고, 다음 라운드 전에 모두 닿는다', () => {
  for (const [amount, survivors] of [[3, 3], [9, 5], [17, 10], [2, 0], [8, 20]]) {
    const shots = volleyOf(amount, survivors)
    expect(shots.reduce((sum, s) => sum + s.amount, 0)).toBe(amount)
    expect(shots.filter((s) => s.from !== null).length).toBeLessThanOrEqual(survivors)
    const v = new Volley(shots, 0)
    let left = amount
    for (let t = 0; t < LINGER - 0.3; t += 1 / 60) v.step(1 / 60, () => {}, (s) => (left -= s.amount))
    expect(left).toBe(0)
  }
  expect(volleyOf(0, 4)).toEqual([])
})

test('빛은 저마다 한 번씩 떠나고, 모두 한꺼번에 닿아 체력이 한 번에 깎인다', () => {
  const v = new Volley(volleyOf(6, 4), 0)
  const [gone, hit]: number[][] = [[], []]
  const when = new Set<number>()
  for (let i = 0; i < 200; i++) v.step(1 / 60, (s) => gone.push(s.amount), (s) => (when.add(i), hit.push(s.amount)))
  expect(when.size).toBe(1)
  expect(gone).toHaveLength(5)
  expect(hit).toEqual(gone)
})
