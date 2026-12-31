import { expect, test } from 'vitest'
import { SYNERGIES, TYPES } from '../data/synergies'
import { UNITS } from '../data/units'
import { countTypes, tiersUp } from '../game/synergy'
import type { TypeId, Unit } from '../game/types'
import type { UnitView } from './player'
import type { FxOptions } from './SkillFx'
import { synergyScene } from './tierScenes'

const team = [{ x: 0, z: 2 }, { x: 1, z: 3 }] as UnitView[]
function drawn(type: TypeId, tier: number, delay = 0, units = team) {
  const list: { shape: string; at: { x: number }; o: FxOptions }[] = []
  synergyScene({ add: (shape, _, at, o) => list.push({ shape, at, o }) }, units, type, tier, delay)
  return list
}
const ends = (type: TypeId, tier: number) => Math.max(...drawn(type, tier).map(({ o }) => (o.delay ?? 0) + o.life))

test('타입마다 첫 단계의 모양이 다르다', () => {
  const looks = TYPES.map((t) => [...new Set(drawn(t, 1).map((d) => d.shape))].sort().join())
  expect(new Set(looks).size).toBe(TYPES.length)
})

test('단계가 오를수록 커지고, 큰 연출은 마지막 단계에만 나온다', () => {
  for (const type of TYPES) {
    const top = SYNERGIES[type].tiers.length
    const counts = Array.from({ length: top }, (_, i) => drawn(type, i + 1).length)
    counts.slice(1).forEach((n, i) => expect(n, `${type} ${i + 2}단계`).toBeGreaterThan(counts[i]))
    for (let tier = 1; tier < top; tier++) expect(ends(type, tier), type).toBeLessThanOrEqual(1.2)
    // 내 진영을 덮는 고리는 3단계부터
    expect(Math.max(...drawn(type, 1).map((d) => d.o.w))).toBeLessThan(3)
  }
})

test('마지막 단계의 큰 연출도 타입마다 다르고, 빛기둥은 쓰지 않으며, 2초 안에 끝난다', () => {
  const looks = TYPES.map((t) => {
    const top = SYNERGIES[t].tiers.length
    // 포켓몬이 없는 자리에서 나는 것만 보면 진영에 펼쳐지는 연출이다. 드래곤은 저마다 날개가 난다.
    const big = drawn(t, top, 0, t === 'dragon' ? team : [])
    expect(big.length, t).toBeGreaterThan(0)
    if (t === 'dragon') expect(big.filter((d) => d.shape === 'wings')).toHaveLength(team.length)
    expect(big.some((d) => d.shape === 'beam'), t).toBe(false)
    expect(ends(t, top), t).toBeLessThanOrEqual(2)
    return big.map((d) => d.shape).sort().join()
  })
  expect(new Set(looks).size).toBe(TYPES.length)
})

test('아홉 마리가 마지막 단계를 맞춰도 한 번에 그릴 수 있는 수를 넘지 않는다', () => {
  const nine = Array.from({ length: 9 }, () => team[0])
  for (const type of TYPES) expect(drawn(type, SYNERGIES[type].tiers.length, 0, nine).length).toBeLessThan(200)
})

test('여럿이 함께 켜지면 뒤의 것이 늦게 나온다', () => {
  const first = (delay: number) => Math.min(...drawn('fire', 1, delay).map((d) => d.o.delay ?? 0))
  expect(first(0.15) - first(0)).toBeCloseTo(0.15)
})

test('자리만 바꾸거나 다시 놓으면 나오지 않는다', () => {
  const fires = UNITS.filter((u) => u.types.includes('fire')).slice(0, 2)
  const at = (cols: number[]): Unit[] => fires.map((u, i) => ({ uid: i, defId: u.id, star: 1, items: [], pos: { zone: 'board', row: 0, col: cols[i] } }))
  expect(tiersUp({}, countTypes(at([0, 1]))).map((t) => t.type)).toContain('fire')
  expect(tiersUp(countTypes(at([0, 1])), countTypes(at([1, 0])))).toEqual([])
})
