import { expect, test } from 'vitest'
import { SEASON_TRAINERS, STARTERS, TRAINERS, castOf, checkTrainer } from './trainers'

test('없는 트레이너가 저장돼 있으면 아직 고르지 않은 것으로 본다', () => {
  expect(checkTrainer('girl')).toBe('girl')
  for (const bad of [undefined, null, 3, 'cap', '__proto__']) expect(checkTrainer(bad)).toBeNull()
})

test('내 자리에는 쓰는 트레이너가, 상대 일곱 자리에는 서로 다른 트레이너가 선다', () => {
  for (const first of STARTERS)
    for (const mine of [first, ...TRAINERS.map((t) => t.id).filter((id) => !STARTERS.includes(id))]) {
      const cast = castOf(mine, first)
      expect(cast[0]).toBe(mine)
      expect(new Set(cast).size, mine).toBe(8)
      // 처음 고른 트레이너를 쉬게 해도 상대로 나오지 않는다.
      expect(cast.slice(1)).not.toContain(first)
    }
  // 패스로 얻는 트레이너를 AI 가 쓰면 얻은 사람만의 모습이 아니게 된다.
  for (const { id } of TRAINERS) for (const look of SEASON_TRAINERS) expect(castOf(id, 'girl').slice(1)).not.toContain(look)
  expect(castOf('girl', 'girl')).not.toContain('boy')
  expect(new Set(castOf('boy', null)).size).toBe(8)
})

test('트레이너마다 그림과 초상화가 있다', () => {
  for (const found of [import.meta.glob('../assets/trainers/*.png'), import.meta.glob('../assets/trainer-faces/*.png')]) {
    const files = Object.keys(found).map((f) => f.split('/').pop()!.slice(0, -4))
    expect(files.sort()).toEqual(TRAINERS.map((t) => t.id).sort())
  }
})
