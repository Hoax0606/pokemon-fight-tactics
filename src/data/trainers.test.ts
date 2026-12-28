import { expect, test } from 'vitest'
import { STARTERS, TRAINERS, checkTrainer, trainerOf } from './trainers'

test('없는 트레이너가 저장돼 있으면 아직 고르지 않은 것으로 본다', () => {
  expect(checkTrainer('girl')).toBe('girl')
  for (const bad of [undefined, null, 3, 'cap', '__proto__']) expect(checkTrainer(bad)).toBeNull()
})

test('내 자리에는 고른 트레이너가, 상대 일곱 자리에는 서로 다른 트레이너가 선다', () => {
  expect(trainerOf(0, 'girl')).toBe('girl')
  expect(trainerOf(0, null)).toBe(STARTERS[0])
  const foes = [1, 2, 3, 4, 5, 6, 7].map((id) => trainerOf(id, 'girl'))
  expect(new Set(foes).size).toBe(7)
  for (const id of STARTERS) expect(foes).not.toContain(id)
})

test('트레이너마다 그림과 초상화가 있다', () => {
  for (const found of [import.meta.glob('../assets/trainers/*.png'), import.meta.glob('../assets/trainer-faces/*.png')]) {
    const files = Object.keys(found).map((f) => f.split('/').pop()!.slice(0, -4))
    expect(files.sort()).toEqual(TRAINERS.map((t) => t.id).sort())
  }
})
