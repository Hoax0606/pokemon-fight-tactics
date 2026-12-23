import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import type { Pos, Unit } from './types'
import { countTypes, tierOf } from './synergy'

const at = (uid: number, defId: string, pos: Pos): Unit => ({ uid, defId, star: 1, items: [], pos })

test('보드에 있는 서로 다른 계열만 센다', () => {
  const [a, b] = UNITS
  const counts = countTypes([
    at(1, a.id, { zone: 'board', row: 0, col: 0 }),
    at(2, a.id, { zone: 'board', row: 0, col: 1 }),
    at(3, b.id, { zone: 'bench', slot: 0 }),
  ])
  expect(counts).toEqual(Object.fromEntries(a.types.map((t) => [t, 1])))
})

test('단계는 기준 수를 넘을 때마다 오른다', () => {
  expect([2, 3, 4, 5, 7, 10, 12].map((n) => tierOf('grass', n))).toEqual([0, 1, 1, 2, 3, 4, 4])
  expect(tierOf('water', 1)).toBe(0)
  expect(tierOf('dragon', 5)).toBe(4)
})
