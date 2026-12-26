import { expect, test } from 'vitest'
import { DEFAULT_KEYS, actionOf, bind, keyName, loadKeys } from './keys'

test('처음에는 롤토체스와 같은 키를 쓴다', () => {
  const at = (code: string) => actionOf(DEFAULT_KEYS, code)
  expect(['KeyD', 'KeyF', 'KeyE', 'KeyW', 'KeyQ', 'KeyR', 'Space'].map(at)).toEqual(['reroll', 'buyXp', 'sell', 'swap', 'prev', 'next', 'home'])
  expect(['Digit1', 'Digit3', 'Digit2'].map(at)).toEqual(['prev', 'next', 'home'])
  expect(at('KeyZ')).toBeNull()
})

test('이미 쓰는 키로 바꾸면 두 기능의 키를 맞바꾼다', () => {
  const keys = bind(DEFAULT_KEYS, 'reroll', 'KeyE')!
  expect([keys.reroll, keys.sell]).toEqual(['KeyE', 'KeyD'])
  expect(new Set(Object.values(keys)).size).toBe(Object.keys(DEFAULT_KEYS).length)
  // 직접 정한 키가 숫자 키의 기본 기능보다 먼저다.
  expect(actionOf(bind(DEFAULT_KEYS, 'reroll', 'Digit1')!, 'Digit1')).toBe('reroll')
})

test('창을 닫거나 초점을 옮기는 키는 쓸 수 없다', () => {
  for (const code of ['Escape', 'Enter', 'Tab', 'ShiftLeft', 'ArrowUp', 'F5', 'MetaLeft', '']) expect(bind(DEFAULT_KEYS, 'sell', code), code).toBeNull()
})

test('저장된 키가 깨졌거나 겹치면 기본값으로 돌아간다', () => {
  const mine = bind(DEFAULT_KEYS, 'sell', 'KeyZ')!
  expect(loadKeys(JSON.parse(JSON.stringify(mine)))).toEqual(mine)
  for (const bad of [null, 3, [], {}, { ...mine, sell: 7 }, { ...mine, sell: 'Escape' }, { ...mine, sell: 'KeyD' }]) expect(loadKeys(bad)).toEqual(DEFAULT_KEYS)
})

test('키 이름은 짧게 보여 준다', () => {
  expect(['KeyD', 'Digit1', 'Space', 'Comma'].map(keyName)).toEqual(['D', '1', 'Space', ','])
})
