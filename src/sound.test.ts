import { expect, test } from 'vitest'
import { UNITS, WILDS } from './data/units'
import type { Star, Unit } from './game/types'
import { CRIES, boughtStar, cryOf } from './sound'

test('시즌의 모든 모습에 울음소리와 크기가 있고, 남는 파일은 없다', () => {
  for (const u of UNITS)
    for (const star of [1, 2, 3] as const) {
      const cry = cryOf(u.id, star)
      expect(cry?.url, u.names[star - 1]).toBeTruthy()
      expect(cry!.gain, u.names[star - 1]).toBeGreaterThan(0)
      expect(cry!.gain, u.names[star - 1]).toBeLessThanOrEqual(1)
    }
  expect(Object.keys(CRIES).sort()).toEqual([...new Set(UNITS.flatMap((u) => u.dex))].sort())
})

test('야생 포켓몬은 울음소리가 없어도 오류가 나지 않는다', () => {
  for (const u of WILDS) expect(cryOf(u.id, 1)).toBeUndefined()
})

test('산 포켓몬이 진화했으면 진화한 모습으로 운다', () => {
  const unit = (uid: number, star: Star, defId = 'raichu'): Unit => ({ uid, defId, star, items: [], pos: { zone: 'bench', slot: uid } })
  const old = [unit(1, 1), unit(2, 1), unit(3, 3, 'blastoise')]
  expect(boughtStar(old, [...old, unit(4, 1)], 'raichu')).toBe(1)
  expect(boughtStar(old, [unit(1, 2), old[2]], 'raichu')).toBe(2)
})
