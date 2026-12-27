import { expect, test } from 'vitest'
import { VITAMINS, VITAMIN_STATS } from '../data/items'
import { combine, equip, itemStats } from './items'

test('재료 8종으로 36가지 완성품을 만들고 순서는 상관없다', () => {
  const made = new Set(VITAMINS.flatMap((a) => VITAMINS.map((b) => combine(a, b))))
  expect(made.size).toBe(36)
  for (const a of VITAMINS) for (const b of VITAMINS) expect(combine(a, b)).toBe(combine(b, a))
  expect(combine('atk', 'hp')).toBe('hp+atk')
})

test('완성품은 다시 합칠 수 없다', () => {
  expect(combine('hp+atk', 'def')).toBeNull()
  expect(combine('def', 'hp+atk')).toBeNull()
})

test('완성품은 두 재료의 능력치를 함께 올린다', () => {
  expect(itemStats(['hp+atk'])).toMatchObject({ hp: VITAMIN_STATS.hp, atk: VITAMIN_STATS.atk, def: 0 })
  expect(itemStats(['hp+hp', 'hp']).hp).toBe(VITAMIN_STATS.hp * 3)
})

test('재료를 든 유닛에 재료를 주면 합쳐진다', () => {
  expect(equip(['hp'], 'atk')).toEqual(['hp+atk'])
  expect(equip(['hp+atk'], 'atk')).toEqual(['hp+atk', 'atk'])
})

test('3개를 들었으면 합쳐지는 재료만 받는다', () => {
  expect(equip(['hp+hp', 'hp+hp', 'hp+hp'], 'atk')).toBeNull()
  expect(equip(['hp+hp', 'hp+hp', 'hp'], 'hp+atk')).toBeNull()
  expect(equip(['hp+hp', 'hp+hp', 'hp'], 'atk')).toEqual(['hp+hp', 'hp+hp', 'hp+atk'])
})
