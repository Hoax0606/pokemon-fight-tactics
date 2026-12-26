import { expect, test } from 'vitest'
import { Rng } from '../game/rng'
import { YARDS, step, stray } from './wander'

test('무작위로 걸어도 길 밖으로 나가지 않고, 쉬기도 하고, 다른 길로도 넘어간다', () => {
  const rng = new Rng(3)
  const next = () => rng.int(1_000_000) / 1_000_000
  const seen = new Set<number>()
  let rested = 0
  for (let n = 0; n < 6; n++) {
    const w = stray(next)
    for (let i = 0; i < 20_000; i++) {
      step(w, 1 / 60, next)
      const inside = YARDS.findIndex(([l, t, r, b]) => w.x >= l && w.x <= r && w.y >= t && w.y <= b)
      expect(inside, `${w.x}, ${w.y}`).toBeGreaterThanOrEqual(0)
      seen.add(inside)
      if (w.rest > 0) rested++
    }
  }
  expect(seen.size).toBe(YARDS.length)
  expect(rested).toBeGreaterThan(1000)
})
