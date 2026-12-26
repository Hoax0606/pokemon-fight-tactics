import { expect, test } from 'vitest'
import type { BattleEvent, HpKind } from '../game/types'
import { CELL, GLYPHS, glyphArt, hitNumbers } from './hits'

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
