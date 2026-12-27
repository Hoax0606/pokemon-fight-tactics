import type { Star, TypeId, Unit } from '../game/types'
import type { UnitView } from './player'
import { floor, near, round, times } from './skillScenes'
import type { SkillFxApi } from './SkillFx'

/** 빛이 터지는 때와 끝나는 때(초) */
export const EVOLVE = { burst: 0.7, end: 1.1 }
/** 2성은 자주 나오므로 빠르게 지나간다. */
export const evolveSpeed = (star: Star): number => (star === 2 ? 1.6 : 1)

/** 지난번보다 별이 오른 유닛. seen 에 이번 별을 적어 둔다. */
export function risen(seen: Map<number, Star>, units: Unit[]): number[] {
  const up = units.filter((u) => u.star > (seen.get(u.uid) ?? u.star)).map((u) => u.uid)
  for (const u of units) seen.set(u.uid, u.star)
  return up
}

export interface Look {
  /** 하얀 정도 */
  white: number
  /** 진화하기 전 모습 */
  old: boolean
  /** 크기 배율 */
  grow: number
}
/** 진화를 시작하고 t초 뒤의 모습. 매 프레임 부르므로 out 에 적는다. */
export function evolveLook(t: number, out = {} as Look): Look {
  const { burst, end } = EVOLVE
  const left = Math.max(0, 1 - Math.max(0, t - burst) / (end - burst))
  out.white = t < burst ? Math.min(1, t / 0.15) : left
  // 뒤로 갈수록 빠르게 번갈아 보인다.
  out.old = t < burst && Math.floor(((t * t) / (burst * burst)) * 6) % 2 === 0
  out.grow = t < burst ? 1 : 1 + 0.35 * left * left
  return out
}

/** 2성은 은빛, 3성은 더 크고 오래가는 금빛. 체력바 마개의 색과 맞춘다. */
export function evolveScene(fx: Pick<SkillFxApi, 'add'>, v: UnitView): void {
  const top = v.star === 3
  const color = top ? 'electric' : 'steel'
  const delay = EVOLVE.burst / evolveSpeed(v.star)
  const [size, count] = top ? [1.5, 12] : [1, 7]
  fx.add('charge', color, { x: v.x, y: 0.5, z: v.z }, { life: delay, w: 2 * size, h: 2 * size })
  fx.add('burst', color, { x: v.x, y: 0.5, z: v.z }, { delay, life: 0.4, w: 2.2 * size, h: 2.2 * size })
  fx.add('ring', color, floor(v), { delay, life: 0.55, w: 2.6 * size })
  times(count, (i) => fx.add('star', color, round(v, i, count, 0.3), { delay, life: top ? 0.9 : 0.7, w: 0.9, to: round(v, i, count, 1.3 * size), arc: 0.3 }))
  if (!top) return
  fx.add('beam', color, floor(v), { delay, life: 0.6, w: 0.55, to: { x: v.x, y: 5, z: v.z } })
  fx.add('ring', color, floor(v), { delay: delay + 0.2, life: 0.6, w: 5 })
  times(6, (i) => fx.add('star', color, near(v, 0.7, 0.3), { delay: delay + 0.2 + i * 0.07, life: 0.8, w: 0.5, to: near(v, 0.7, 2.2) }))
}

/** 시너지 단계가 오르면 그 타입의 포켓몬에게서 빛이 솟는다. 마지막 단계면 빛기둥과 큰 고리가 더해진다. */
export function synergyScene(fx: Pick<SkillFxApi, 'add'>, team: UnitView[], type: TypeId, top: boolean): void {
  for (const v of team) {
    fx.add('ring', type, floor(v), { life: 0.6, w: top ? 2.6 : 2 })
    times(top ? 7 : 4, (i) => {
      const from = near(v, 0.45, 0.2)
      fx.add('star', type, from, { delay: i * 0.06, life: 0.8, w: top ? 0.7 : 0.5, to: { ...from, y: 2 } })
    })
    if (!top) continue
    fx.add('burst', type, { x: v.x, y: 0.5, z: v.z }, { delay: 0.15, life: 0.45, w: 2.2, h: 2.2 })
    fx.add('beam', type, floor(v), { delay: 0.15, life: 0.8, w: 0.4, to: { x: v.x, y: 5, z: v.z } })
  }
  if (top) times(3, (i) => fx.add('ring', type, { x: 0, y: 0.02, z: MINE }, { delay: 0.15 + i * 0.18, life: 0.9, w: 8 + i * 3 }))
}
/** 내 진영의 가운데 */
const MINE = 2.6

/** 레벨이 오르면 내 진영에 옅은 금빛 고리가 한 번 퍼진다. */
export function levelScene(fx: Pick<SkillFxApi, 'add'>): void {
  fx.add('ring', 'electric', { x: 0, y: 0.02, z: MINE }, { life: 0.6, w: 7 })
}

/** 벌레 분신이 갈라지는 순간. 원본 자리에서 허물이 벗겨지듯 터지고 실이 흩어진다. */
/** 해일. 파도 두 줄이 자기 진영에서 적 진영 끝까지 쓸고 간다. up 이면 위로 간다. */
export function tidalScene(fx: Pick<SkillFxApi, 'add'>, up: boolean): void {
  const end = up ? -5.6 : 5.6
  times(2, (row) =>
    times(8, (i) => {
      const x = (i - 3.5) * 1.75 + row * 0.8
      fx.add('splash', 'water', { x, y: 0, z: -end * 0.6 }, { delay: row * 0.16, life: 1.1, w: 2.6, h: row ? 1.5 : 2.4, to: { x, y: 0, z: end } })
    }),
  )
}
export function splitScene(fx: Pick<SkillFxApi, 'add'>, v: UnitView): void {
  fx.add('burst', 'bug', { x: v.x, y: 0.5, z: v.z }, { life: 0.35, w: 2 })
  fx.add('web', 'bug', floor(v), { life: 0.7, w: 2.2 })
  times(6, (i) => fx.add('seed', 'bug', round(v, i, 6, 0.3), { life: 0.6, w: 0.5, to: round(v, i, 6, 1.3, 0.1), arc: 0.6 }))
}
