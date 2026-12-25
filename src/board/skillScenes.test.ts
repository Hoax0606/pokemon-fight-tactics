import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import type { UnitView } from './player'
import { ICONS, CELL } from './fxIcons'
import type { FxOptions } from './SkillFx'
import { SCENES, type Scene, windUp } from './skillScenes'
import { Sim } from '../game/battle/sim'
import { team } from '../game/battle/testkit'
import { ULTIMATE_SCENES, targetsOf } from './ultimateScenes'

const view = (id: number, side: 'a' | 'b', x: number, z: number) => ({ id, side, x, z, alive: true }) as UnitView
const ALL: [string, Scene][] = [...Object.entries(SCENES), ...Object.entries(ULTIMATE_SCENES).map(([id, x]): [string, Scene] => [`${id} 3성`, x])]
const run = (scene: Scene, again: boolean, foes: UnitView[], allies: UnitView[]) => {
  const made: [string, FxOptions][] = []
  const later: [number, () => void][] = []
  const fx = { add: (shape: string, _p: string, _at: unknown, o: FxOptions) => void made.push([shape, o]) }
  const me = allies[0] ?? view(0, 'a', 0, 4)
  if (!again) windUp(fx, scene, me, 0.4)
  ;(again ? (scene.again ?? scene.hit) : scene.hit)({ fx, me, foes, allies, after: (s, f) => void later.push([s, f]) })
  for (const [, f] of later) f()
  return made
}

test('모든 기술에 장면이 있다', () => {
  expect(UNITS.filter((u) => !SCENES[u.id]).map((u) => u.id)).toEqual([])
  expect(Object.keys(SCENES)).toHaveLength(UNITS.length)
  expect(Object.keys(ULTIMATE_SCENES).sort()).toEqual(UNITS.filter((u) => u.ultimate).map((u) => u.id).sort())
})

test('장면은 대상이 몇이든 그려지고, 너무 많거나 오래 남지 않는다', () => {
  const [me, pal] = [view(0, 'a', 0, 4), view(1, 'a', 2, 4)]
  const foes = Array.from({ length: 9 }, (_, i) => view(10 + i, 'b', i - 4, -2))
  for (const [id, scene] of ALL)
    for (const again of [false, true])
      for (const many of [[], foes.slice(0, 1), foes]) {
        const made = run(scene, again, many, [me, pal])
        if (many.length && !again) expect(made.length, id).toBeGreaterThan(3)
        expect(made.length, id).toBeLessThanOrEqual(120)
        for (const [shape, o] of made) {
          expect(o.life + (o.delay ?? 0), `${id} ${shape}`).toBeLessThanOrEqual(1.6)
          expect(o.life > 0 && o.w > 0, `${id} ${shape}`).toBe(true)
        }
      }
})

test('기술마다 모양이 다르다', () => {
  const seen = new Map<string, string>()
  for (const [id, scene] of ALL) {
    const key = run(scene, false, [view(10, 'b', 1, -2), view(11, 'b', 2, -2)], [view(0, 'a', 0, 4)]).map(([shape, o]) => `${shape}${o.w.toFixed(1)}`).sort().join()
    expect(seen.get(key), id).toBeUndefined()
    seen.set(key, id)
  }
})

test('도트 그림은 줄 길이가 같고 칸 안에 들어간다', () => {
  for (const [name, rows] of Object.entries(ICONS)) {
    expect(new Set(rows.map((r) => r.length)).size, name).toBe(1)
    expect(Math.max(rows.length, rows[0].length), name).toBeLessThanOrEqual(CELL)
  }
})

test('쓰러진 뒤에는 자신을 회복하는 모습을 그리지 않는다', () => {
  for (const id of ['slowbro', 'cradily', 'turtonator', 'electivire']) {
    const later: (() => void)[] = []
    let made = 0
    const me = view(0, 'a', 0, 4)
    SCENES[id].hit({ fx: { add: () => void made++ }, me, foes: [], allies: [me], after: (_, f) => void later.push(f) })
    me.alive = false
    made = 0
    for (const f of later) f()
    expect(made, id).toBe(0)
    expect(later.length, id).toBeGreaterThan(0)
  }
})

test('강화된 기술은 힘을 모을 때부터 살아 있는 적 전체를 본다', () => {
  for (const { id } of UNITS.filter((u) => u.ultimate)) {
    const s = new Sim(team([id, 3]), team('blastoise', 'raichu', 'lapras'), 1)
    s.useSkill(s.fighters[0], 1)
    const cast = s.events.find((e) => e.k === 'cast')!
    const views = new Map(s.fighters.map((f) => [f.id, { id: f.id, side: f.side, defId: f.defId, star: f.star, alive: f.id !== 3 } as UnitView]))
    const seen = targetsOf(cast, views.get(0)!, views)
    expect(seen.filter((v) => v.side === 'b').map((v) => v.id).sort(), id).toEqual([1, 2])
  }
})
