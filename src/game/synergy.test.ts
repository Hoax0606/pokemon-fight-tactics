import { expect, test } from 'vitest'
import { CONFIG, roundKind, stageOf } from '../data/config'
import { UNITS } from '../data/units'
import { gainXp } from './economy'
import type { Pos, Unit } from './types'
import { countTypes, tierOf, tiersUp } from './synergy'

const at = (uid: number, defId: string, pos: Pos): Unit => ({ uid, defId, star: 1, items: [], pos })

test('보드에 있는 서로 다른 계열만 센다', () => {
  const [a, b] = UNITS
  const counts = countTypes([
    at(1, a.id, { zone: 'board', row: 0, col: 0 }),
    at(2, a.id, { zone: 'board', row: 0, col: 1 }),
    at(3, b.id, { zone: 'bench', slot: 0 }),
  ])
  expect(counts).toEqual(Object.fromEntries(a.types.map((t) => [t, 1])))
})

test('단계는 기준 수를 넘을 때마다 오른다', () => {
  expect([2, 3, 4, 5, 7, 10, 12].map((n) => tierOf('grass', n))).toEqual([0, 1, 1, 2, 3, 4, 4])
  expect(tierOf('water', 1)).toBe(0)
  expect(tierOf('dragon', 5)).toBe(4)
})

test('레벨을 사지 않으면 첫 스테이지 야생에서 4레벨 6/10 이다', () => {
  let me = { level: 1, xp: 0 }
  for (let round = 2; stageOf(round).stage < 3; round++) if (roundKind(round) !== 'item') me = gainXp(me.level, me.xp, CONFIG.autoXp)
  expect(me).toEqual({ level: 4, xp: 6 })
})

test('시너지 단계가 오른 타입만 알려 준다', () => {
  expect(tiersUp({}, { fire: 2 })).toEqual([{ type: 'fire', tier: 1, top: false }])
  expect(tiersUp({ fire: 2 }, { fire: 3 })).toEqual([])
  expect(tiersUp({ fire: 9 }, { fire: 10 })).toEqual([{ type: 'fire', tier: 5, top: true }])
  expect(tiersUp({ fire: 4 }, { fire: 2 })).toEqual([])
})
