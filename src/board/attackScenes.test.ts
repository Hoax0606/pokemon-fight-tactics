import { expect, test } from 'vitest'
import { UNITS, WILDS, unitDef } from '../data/units'
import { ATTACKS, attackScene } from './attackScenes'
import type { UnitView } from './player'
import type { FxOptions } from './SkillFx'

const view = (defId: string, side: 'a' | 'b', x: number, z: number) => ({ id: 0, side, defId, x, z, alive: true }) as UnitView
const run = (id: string, lands: boolean) => {
  const made: [string, string, FxOptions][] = []
  attackScene({ add: (shape, palette, _at, o) => void made.push([shape, palette, o]) }, view(id, 'a', 0, 4), view('raichu', 'b', 1, -2), lands)
  return made
}

test('포켓몬마다 일반 공격이 있고, 같은 것이 없다', () => {
  expect(UNITS.filter((u) => !ATTACKS[u.id]).map((u) => u.id)).toEqual([])
  const seen = new Map<string, string>()
  for (const { id } of UNITS) {
    const key = run(id, true).map(([shape, palette]) => `${shape} ${palette}`).join()
    expect(seen.get(key), id).toBeUndefined()
    seen.set(key, id)
  }
})

test('일반 공격은 기술보다 작고 짧으며, 근거리가 빗나가면 아무것도 그리지 않는다', () => {
  for (const { id } of [...UNITS, ...WILDS]) {
    const made = run(id, true)
    expect(made.length, id).toBeGreaterThan(0)
    expect(made.length, id).toBeLessThanOrEqual(5)
    for (const [shape, , o] of made) {
      expect((o.delay ?? 0) + o.life, `${id} ${shape}`).toBeLessThanOrEqual(0.5)
      expect(o.w, `${id} ${shape}`).toBeLessThanOrEqual(1.3)
    }
    const far = unitDef(id).stats.range > 1
    expect(run(id, false).length > 0, id).toBe(far)
    // 빗나간 원거리 공격은 날아가기만 하고 터지지 않는다.
    if (far) expect(run(id, false).length, id).toBeLessThan(made.length)
  }
})
