import { expect, test } from 'vitest'
import type { TypeId } from '../game/types'
import { CONFIG, cycle, roundKind } from './config'
import { ITEM_NAMES, VITAMINS, VITAMIN_STATS, itemName } from './items'
import { SYNERGIES } from './synergies'
import { UNITS, unitDef, wildTeam } from './units'

test('등장 확률은 레벨마다 합이 100이다', () => {
  expect(CONFIG.odds).toHaveLength(CONFIG.maxLevel)
  for (const row of CONFIG.odds) expect(row.reduce((a, b) => a + b)).toBe(100)
  expect(CONFIG.xpToNext).toHaveLength(CONFIG.maxLevel - 1)
})

test('라운드 순서는 야생 3번 뒤 대전 2, 아이템, 대전 2, 야생을 반복한다', () => {
  expect(Array.from({ length: 9 }, (_, i) => roundKind(i + 1))).toEqual([
    'wild', 'wild', 'wild', 'pvp', 'pvp', 'item', 'pvp', 'pvp', 'wild',
  ])
  expect(roundKind(15)).toBe('wild')
  expect([1, 3, 4, 9, 10, 16].map(cycle)).toEqual([0, 0, 1, 1, 2, 3])
})

test('시너지는 18종이고 단계가 기획과 같다', () => {
  const special: Partial<Record<TypeId, number[]>> = {
    water: [2, 4, 6, 8, 10],
    fire: [2, 4, 6, 8, 10],
    grass: [3, 5, 7, 10],
    dragon: [2, 3, 4, 5],
    fairy: [2, 3, 4, 5],
  }
  const entries = Object.entries(SYNERGIES)
  expect(entries).toHaveLength(18)
  for (const [type, s] of entries) {
    expect(s.tiers, type).toEqual(special[type as TypeId] ?? [2, 4, 6])
    expect(s.values, type).toHaveLength(s.tiers.length)
    expect(s.text, type).toHaveLength(s.tiers.length)
  }
})

test('유닛 20계열은 id가 다르고 모든 타입이 2계열 이상 나온다', () => {
  expect(new Set(UNITS.map((u) => u.id)).size).toBe(20)
  for (const type of Object.keys(SYNERGIES) as TypeId[])
    expect(UNITS.filter((u) => u.types.includes(type)).length, type).toBeGreaterThanOrEqual(2)
  for (const u of UNITS) expect(new Set(u.types).size).toBe(u.types.length)
  expect([1, 2, 3, 4, 5].map((c) => UNITS.filter((u) => u.cost === c).length)).toEqual([5, 5, 4, 3, 3])
  expect(unitDef(UNITS[3].id)).toBe(UNITS[3])
  expect(() => unitDef('없음')).toThrow()
})

test('영양제는 7종이고 이름과 능력치가 있다', () => {
  expect(VITAMINS).toHaveLength(7)
  for (const v of VITAMINS) {
    expect(ITEM_NAMES[v]).toBeTruthy()
    expect(VITAMIN_STATS[v]).toBeGreaterThan(0)
  }
  expect(itemName('hp+atk')).toBe('맥스업+타우린')
})

test('야생 팀은 겹치지 않는 칸에 서고 점점 강해진다', () => {
  expect([1, 2, 3].map((r) => wildTeam(r).length)).toEqual([1, 2, 3])
  for (const round of [1, 2, 3, 9, 15, 21, 27, 63]) {
    const team = wildTeam(round)
    expect(team.length).toBeLessThanOrEqual(CONFIG.maxLevel)
    expect(new Set(team.map((u) => JSON.stringify(u.pos))).size).toBe(team.length)
  }
  expect(wildTeam(9).every((u) => u.star === 1)).toBe(true)
  expect(wildTeam(21).every((u) => u.star === 2)).toBe(true)
})
