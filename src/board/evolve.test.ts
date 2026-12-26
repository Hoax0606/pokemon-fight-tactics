import { expect, test } from 'vitest'
import type { Star, Unit } from '../game/types'
import { EVOLVE, evolveLook, risen } from './evolve'

const unit = (uid: number, star: Star): Unit => ({ uid, defId: 'charizard', star, items: [], pos: { zone: 'bench', slot: 0 } })

test('별이 오른 유닛만 진화한다. 처음 보는 유닛은 아니다', () => {
  const seen = new Map<number, Star>()
  expect(risen(seen, [unit(1, 1), unit(2, 2)])).toEqual([])
  expect(risen(seen, [unit(1, 2), unit(2, 2), unit(3, 3)])).toEqual([1])
  expect(risen(seen, [unit(1, 2)])).toEqual([])
  expect(risen(seen, [unit(1, 3)])).toEqual([1])
})

test('하얗게 변해 옛 모습과 번갈아 보이다가, 터진 뒤에는 새 모습만 보인다', () => {
  expect(evolveLook(0)).toMatchObject({ white: 0, old: true })
  const before = Array.from({ length: 50 }, (_, i) => evolveLook((EVOLVE.burst * i) / 50).old)
  expect(new Set(before).size).toBe(2)
  for (let t = EVOLVE.burst; t < EVOLVE.end; t += 0.02) expect(evolveLook(t).old).toBe(false)
  expect(evolveLook(EVOLVE.end)).toEqual({ white: 0, old: false, grow: 1 })
})
