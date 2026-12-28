import { expect, test } from 'vitest'
import type { BattleEvent, HpKind } from '../game/types'
import { CELL, GLYPHS, glyphArt, hitNumbers, HitStack } from './hits'

const hp = (id: number, kind: HpKind, amount: number, crit = false): BattleEvent => ({ t: 1, k: 'hp', id, hp: 1, shield: 0, delta: 0, crit, by: { from: 9, cause: 'attack', kind, amount } })
const texts = (...events: BattleEvent[]) => hitNumbers(events).map((n) => n.text)

test('피해는 숫자로, 회복은 +를 붙여, 급소는 !를 붙여 띄운다', () => {
  expect(texts(hp(1, 'physical', 41.6), hp(2, 'heal', 30), hp(3, 'special', 120, true))).toEqual(['42', '+30', '120!'])
})

test('한 유닛이 한 번에 받은 같은 종류만 더한다', () => {
  expect(texts(hp(1, 'special', 10.4), hp(1, 'special', 10.4), hp(1, 'true', 5), hp(2, 'special', 7))).toEqual(['21', '5', '7'])
})

test('보호막, 0으로 반올림되는 값, 까닭 없는 변화는 띄우지 않는다', () => {
  expect(texts(hp(1, 'shield', 100), hp(1, 'heal', 0.3), { t: 1, k: 'hp', id: 1, hp: 1, shield: 0, delta: 0, crit: false })).toEqual([])
})

test('띄우는 글자는 모두 그림에 있고 칸 밖으로 나가지 않는다', () => {
  const art = glyphArt()
  expect(art.length).toBe(CELL[0] * GLYPHS.length * CELL[1] * 4)
  for (let g = 0; g < GLYPHS.length; g++) {
    let filled = 0
    for (let y = 0; y < CELL[1]; y++) for (let x = 0; x < CELL[0]; x++) filled += art[(y * CELL[0] * GLYPHS.length + g * CELL[0] + x) * 4] ? 1 : 0
    expect(filled).toBeGreaterThan(5)
  }
})

test('거의 동시에 맞은 같은 종류는 떠 있는 숫자에 더하고, 늦게 맞으면 새로 띄운다', () => {
  const stack = new HitStack()
  const put = (now: number, ...events: BattleEvent[]) => hitNumbers(events).map((n) => stack.add(n, now))
  const [one] = put(1, hp(1, 'physical', 40.4))
  const [two] = put(1.1, hp(1, 'physical', 40.4, true))
  expect(two).toBe(one)
  expect(two).toMatchObject({ text: '81!', born: 1 })
  expect(put(1.1, hp(1, 'special', 5), hp(2, 'physical', 5)).includes(one)).toBe(false)
  expect(put(1.5, hp(1, 'physical', 7))[0]).toMatchObject({ text: '7', born: 1.5 })
})

test('한 유닛의 숫자는 떠 있는 동안 서로 다른 자리를 쓰고, 다른 유닛이 맞아도 자리가 밀리지 않는다', () => {
  const stack = new HitStack()
  const lanes = [0, 0.3, 0.6].map((now) => {
    for (let id = 2; id < 7; id++) stack.add(hitNumbers([hp(id, 'true', 9)])[0], now)
    return stack.add(hitNumbers([hp(1, 'physical', 9)])[0], now).lane
  })
  expect(new Set(lanes).size).toBe(3)
  expect(stack.add(hitNumbers([hp(1, 'physical', 9)])[0], 5).lane).toBe(lanes[0])
})

test('자리가 다 차면 오래된 자리부터 돌아가며 쓴다', () => {
  const stack = new HitStack()
  const kinds = ['physical', 'special', 'true', 'heal', 'physical', 'special'] as const
  expect(kinds.map((kind, i) => stack.add(hitNumbers([hp(1, kind, 9)])[0], i < 4 ? 0 : 0.4).lane)).toEqual([0, 1, 2, 3, 0, 1])
})
