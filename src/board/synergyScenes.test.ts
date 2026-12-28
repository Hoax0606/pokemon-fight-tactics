import { expect, test } from 'vitest'
import type { UnitView } from './player'
import { type Bound, keepBound } from './synergyScenes'

const foe = (id: number, x = 0) => ({ id, x, z: 0, alive: true, statuses: new Set(['stun']) }) as unknown as UnitView
const setup = (...views: UnitView[]) => {
  const log: string[] = []
  const fx = { release: (id: number) => void log.push(`release ${id}`), follow: (id: number, at: { x: number }) => void log.push(`follow ${id} ${at.x}`) }
  return { log, bound: views.map((v, i): Bound => ({ v, fx: i, x: v.x, z: v.z })), fx }
}

test('묶는 그림은 풀리거나 쓰러지면 거두고, 밀려나면 따라간다', () => {
  const [stay, free, dead, pulled] = [foe(1), foe(2), foe(3), foe(4)]
  const { fx, log, bound } = setup(stay, free, dead, pulled)
  free.statuses.clear()
  dead.alive = false
  pulled.x = 2
  const left = keepBound(fx, bound, false)
  expect(left.map((b) => b.v.id)).toEqual([1, 4])
  expect(log).toEqual(['release 1', 'release 2', 'follow 3 2'])
  log.length = 0
  keepBound(fx, left, false)
  expect(log).toEqual([])
})

test('묶인 채로 전투가 끝나면 모두 거둔다', () => {
  const { fx, log, bound } = setup(foe(1), foe(2))
  for (const b of bound) b.free = () => log.push('조각')
  expect(keepBound(fx, bound, true)).toEqual([])
  expect(log).toEqual(['release 0', 'release 1'])
})

test('전투 중에 풀리면 깨지는 조각이 한 번 나온다', () => {
  const { fx, bound } = setup(foe(1), foe(2))
  let freed = 0
  for (const b of bound) b.free = () => freed++
  bound[0].v.statuses.clear()
  keepBound(fx, keepBound(fx, bound, false), false)
  expect(freed).toBe(1)
})
