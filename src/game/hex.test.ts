import { expect, test } from 'vitest'
import { COLS, ROWS, distance, neighbors, toBattleHex } from './hex'

const all = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS }))

test('같은 줄의 거리는 칸 수다', () => {
  expect(distance({ r: 0, c: 0 }, { r: 0, c: 3 })).toBe(3)
  expect(distance({ r: 2, c: 2 }, { r: 2, c: 2 })).toBe(0)
})

test('이웃은 거리 1인 칸 전부이고 양방향이다', () => {
  for (const h of all) {
    const near = neighbors(h)
    expect(near).toHaveLength(all.filter((o) => distance(h, o) === 1).length)
    for (const n of near) {
      expect(distance(h, n)).toBe(1)
      expect(neighbors(n)).toContainEqual(h)
    }
  }
  expect(neighbors({ r: 3, c: 3 })).toHaveLength(6)
})

test('홀수 줄은 오른쪽으로 반 칸 밀린다', () => {
  expect(neighbors({ r: 1, c: 0 })).toContainEqual({ r: 0, c: 1 })
  expect(neighbors({ r: 0, c: 1 })).not.toContainEqual({ r: 1, c: 2 })
})

test('두 진영은 겹치지 않고 최전방끼리 마주 본다', () => {
  const keys = new Set<string>()
  for (const side of ['a', 'b'] as const)
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < COLS; col++) {
        const h = toBattleHex({ zone: 'board', row, col }, side)
        keys.add(`${h.r},${h.c}`)
      }
  expect(keys.size).toBe(ROWS * COLS)
  expect(toBattleHex({ zone: 'board', row: 0, col: 0 }, 'a')).toEqual({ r: 4, c: 0 })
  expect(toBattleHex({ zone: 'board', row: 0, col: 0 }, 'b')).toEqual({ r: 3, c: 6 })
})
