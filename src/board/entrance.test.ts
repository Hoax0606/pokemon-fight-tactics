import { expect, test } from 'vitest'
import type { Fight } from '../game/types'
import { Entering, entranceOf } from './entrance'
import type { UnitView } from './player'

const view = (id: number, side: 'a' | 'b') => ({ id, side, out: 1, ballSize: 0, ballY: 0, ballOpen: false }) as UnitView
const teams = () => [view(1, 'a'), view(2, 'a'), view(3, 'b')]
/** 단계가 바뀔 때마다 그때의 모습을 적는다. */
function run(kind: 'wild' | 'home' | 'away') {
  const views = teams()
  const e = new Entering(kind, views)
  const seen: { stage: string; mine: number; foe: number }[] = []
  let time = 0
  while (!e.done && time < 10) {
    if (seen.at(-1)?.stage !== e.stage) seen.push({ stage: e.stage, mine: views[0].out, foe: views[2].out })
    e.step(1 / 60)
    time += 1 / 60
  }
  return { views, seen, time }
}

test('야생은 바로 시작하고, 사람끼리는 내 맵과 상대 맵이 번갈아 나온다', () => {
  const fight = (b: number | null, seed: number) => ({ a: 0, b, seed }) as Fight
  expect(entranceOf(fight(null, 1), false)).toBe('wild')
  expect(entranceOf(fight(3, 2), false)).toBe('home')
  expect(entranceOf(fight(3, 1), false)).toBe('away')
  expect(entranceOf(fight(3, 1), true)).toBe('wild')
})

test('내 맵에서는 상대만 볼에서 나온다', () => {
  const { seen, views, time } = run('home')
  expect(seen).toEqual([{ stage: 'arrive', mine: 1, foe: 0 }, { stage: 'ready', mine: 1, foe: expect.any(Number) }, { stage: 'fight', mine: 1, foe: 1 }])
  expect(views.every((v) => v.out === 1 && v.ballSize === 0)).toBe(true)
  expect(time).toBeLessThan(3.5)
})

test('상대 맵으로 갈 때는 볼에 다 들어간 뒤 옮기고, 가서 다시 나온다', () => {
  const { seen, views, time } = run('away')
  expect(seen.map((s) => s.stage)).toEqual(['leave', 'go', 'arrive', 'ready', 'fight'])
  expect(seen[0]).toMatchObject({ mine: 1, foe: 0 })
  expect(seen[1]).toMatchObject({ mine: 0, foe: 0 })
  expect(seen[2]).toMatchObject({ mine: 0, foe: 1 })
  expect(views.every((v) => v.out === 1 && v.ballSize === 0)).toBe(true)
  expect(time).toBeLessThan(5.5)
})

test('다 나온 뒤 1초 넘게 마주 서 있다가 싸운다', () => {
  for (const kind of ['wild', 'home', 'away'] as const) {
    const views = teams()
    const e = new Entering(kind, views)
    let still = 0
    while (!e.done) {
      e.step(1 / 60)
      if (views.every((v) => v.out === 1 && v.ballSize === 0)) still += 1 / 60
    }
    expect(still, kind).toBeGreaterThan(1.8)
  }
})

test('벌레 분신은 볼에서 나오지 않고, 다 모인 뒤 원본에게서 갈라져 나온다', () => {
  for (const kind of ['wild', 'home', 'away'] as const) {
    const at = (v: UnitView, x: number, more = {}) => Object.assign(v, { x, z: 0, defId: 'venomoth', clone: false, ...more })
    const [far, own, copy, foe] = [at(view(1, 'a'), 9), at(view(2, 'a'), 0), at(view(3, 'a'), 2, { clone: true }), at(view(4, 'b'), 1)]
    const e = new Entering(kind, [far, own, copy, foe])
    const born: UnitView[] = []
    let [balls, closest] = [0, 9]
    while (!e.done) {
      e.step(1 / 60)
      born.push(...e.born())
      balls += copy.ballSize
      if (copy.out > 0) closest = Math.min(closest, copy.x)
      if (e.stage !== 'ready' && e.stage !== 'fight') expect(copy.out, kind).toBe(0)
    }
    expect(balls, kind).toBe(0)
    expect(closest, kind).toBeLessThan(0.5)
    expect([copy.x, copy.out], kind).toEqual([2, 1])
    expect(born, kind).toEqual([copy])
  }
})
