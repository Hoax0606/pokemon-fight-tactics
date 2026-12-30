import { expect, test } from 'vitest'
import { EFFECT, SYNERGIES, TYPES } from './synergies'

test('시너지 설명에 적힌 수치가 실제 값과 같다', () => {
  for (const type of TYPES) {
    const { values, text, tiers } = SYNERGIES[type]
    expect([values.length, text.length], type).toEqual([tiers.length, tiers.length])
    // 풀 10, 물 10, 전기 6 처럼 새 효과만 적은 단계와, 99 · 999 처럼 "모두"를 뜻하는 값은 뺀다.
    values.forEach((v, i) => {
      if (v >= 99 && type !== 'ground') return
      if (v === values[i - 1]) return
      const shown = v < 1 || type === 'dragon' ? `${Math.round(v * 100)}%` : `${v}`
      expect(text[i], `${type} ${tiers[i]}`).toContain(shown)
    })
  }
})

test('번개의 피해와 얼음이 듣는 시간이 첫 단계 설명에 있다', () => {
  expect(SYNERGIES.electric.text[0]).toContain(`${EFFECT.boltDamage * 100}%`)
  expect(SYNERGIES.ice.text[0]).toContain(`${EFFECT.iceSeconds}초`)
})
