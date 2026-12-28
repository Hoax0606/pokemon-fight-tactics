import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { UNITS } from '../data/units'
import type { Cost, Pos, Star, Unit } from './types'
import { addUnit, freeSpot, moveUnit, sellPrice, starScale } from './units'

const [A, B] = UNITS.map((u) => u.id)
const bench = (slot: number): Pos => ({ zone: 'bench', slot })
const board = (row: number, col: number): Pos => ({ zone: 'board', row, col })
const unit = (uid: number, defId: string, pos: Pos, star: Star = 1, items: Unit['items'] = []): Unit => ({
  uid, defId, star, items, pos,
})

test('새 유닛은 비어 있는 첫 벤치 칸으로 간다', () => {
  const r = addUnit([unit(1, B, bench(0))], A, 2)!
  expect(r.units.find((u) => u.uid === 2)).toEqual(unit(2, A, bench(1)))
})

test('같은 1성 3마리는 보드에 있던 자리에서 2성이 된다', () => {
  const r = addUnit([unit(1, A, bench(0)), unit(2, A, board(1, 3))], A, 3)!
  expect(r.units).toEqual([unit(2, A, board(1, 3), 2)])
})

test('세 번째 구매로 3성까지 이어서 승급한다', () => {
  const r = addUnit(
    [unit(1, A, board(0, 0), 2), unit(2, A, bench(0), 2), unit(3, A, bench(1)), unit(4, A, bench(2))],
    A,
    5,
  )!
  expect(r.units).toEqual([unit(1, A, board(0, 0), 3)])
})

test('3성은 더 합치지 않는다', () => {
  const r = addUnit([unit(1, A, bench(0), 3), unit(2, A, bench(1), 3)], A, 3)!
  expect(r.units).toHaveLength(3)
})

test('승급하면 들고 있던 재료끼리 합치고, 3개까지 남기고 나머지는 돌려받는다', () => {
  const up = (a: Unit['items'], b: Unit['items']) => {
    const r = addUnit([unit(1, A, board(0, 0), 1, a), unit(2, A, bench(0), 1, b)], A, 3)!
    return [r.units[0].items, r.spareItems]
  }
  expect(up(['atkSpeed'], ['atk'])).toEqual([['atk+atkSpeed'], []])
  expect(up(['hp', 'atk+def'], ['mana', 'hp+hp'])).toEqual([['hp+mana', 'atk+def', 'hp+hp'], []])
  expect(up(['hp+hp', 'atk+def', 'hp'], ['mana+mana', 'mana'])).toEqual([['hp+hp', 'atk+def', 'hp+mana'], ['mana+mana']])
})

test('벤치가 가득 차면 승급이 되는 구매만 받는다', () => {
  const full = Array.from({ length: CONFIG.benchSize }, (_, i) => unit(i + 1, UNITS[i + 1].id, bench(i)))
  expect(addUnit(full, A, 99)).toBeNull()
  full[0] = unit(1, A, bench(0))
  full[1] = unit(2, A, bench(1))
  const r = addUnit(full, A, 99)!
  expect(r.units).toHaveLength(CONFIG.benchSize - 1)
  expect(r.units.find((u) => u.uid === 1)!.star).toBe(2)
})

test('유닛이 있는 칸으로 옮기면 서로 바꾼다', () => {
  const units = [unit(1, A, bench(0)), unit(2, B, board(0, 0))]
  const r = moveUnit(units, 1, board(0, 0), 1) as Unit[]
  expect(r.map((u) => u.pos)).toEqual([board(0, 0), bench(0)])
  expect(units[0].pos).toEqual(bench(0))
})

test('레벨보다 많이 배치하거나 범위 밖으로 옮길 수 없다', () => {
  const units = [unit(1, A, bench(0)), unit(2, B, board(0, 0))]
  expect(typeof moveUnit(units, 1, board(0, 1), 1)).toBe('string')
  expect(typeof moveUnit(units, 1, board(0, 1), 2)).toBe('object')
  expect(typeof moveUnit(units, 2, board(3, 6), 1)).toBe('object')
  for (const bad of [board(4, 0), board(0, 7), board(-1, 0), board(0.5, 0), bench(9), bench(-1)])
    expect(typeof moveUnit(units, 2, bad, 5)).toBe('string')
  expect(typeof moveUnit(units, 77, bench(3), 5)).toBe('string')
})

test('판매가는 산 값 그대로이고, 2코스트부터는 별을 올리면 1골드가 깎인다', () => {
  const prices = ([1, 2, 3, 4, 5] as const).map((c) => ([1, 2, 3] as Star[]).map((s) => sellPrice(unit(1, UNITS.find((u) => u.cost === c)!.id, bench(0), s))))
  expect(prices).toEqual([[1, 3, 9], [2, 5, 17], [3, 8, 26], [4, 11, 35], [5, 14, 44]])
})

test('W: 벤치에서는 근거리는 앞줄, 원거리는 뒷줄의 첫 빈칸으로, 보드에서는 첫 빈 벤치 칸으로 간다', () => {
  const near = UNITS.find((u) => u.stats.range === 1)!.id
  const far = UNITS.find((u) => u.stats.range > 1)!.id
  const units = [unit(1, near, bench(0)), unit(2, far, bench(1)), unit(3, A, board(0, 0)), unit(4, A, board(2, 2))]
  expect(freeSpot(units, units[0])).toEqual(board(0, 1))
  expect(freeSpot(units, units[1])).toEqual(board(CONFIG.boardRows - 1, 0))
  expect(freeSpot(units, units[3])).toEqual(bench(2))
  const full = Array.from({ length: CONFIG.benchSize }, (_, i) => unit(10 + i, A, bench(i)))
  expect(freeSpot([...full, units[3]], units[3])).toBeUndefined()
})

test('1성 5코스트만 1.2배로 시작하고 2성과 3성의 배율은 그대로다', () => {
  expect([1, 2, 3, 4, 5].map((cost) => starScale(1, cost as Cost))).toEqual([1, 1, 1, 1, 1.2])
  expect([starScale(2, 5), starScale(3, 5)]).toEqual([1.8, 8])
})
