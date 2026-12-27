import { BENCH_Z, type Point } from './coords'

/** 트레이너가 처음 서는 곳. 받침대와 벤치 사이의 빈 땅이다. 상대는 맞은편에 선다. */
export const HOME: Point = { x: -7.4, z: 5.05 }
/** 걸어 다닐 수 있는 가장자리. 나무와 풀숲으로 들어가지 않는다. */
const [EDGE_X, EDGE_Z] = [8, BENCH_Z + 0.5]
/** 1초에 가는 거리 */
const PACE = 5

export const inside = ({ x, z }: Point): Point => ({ x: Math.max(-EDGE_X, Math.min(EDGE_X, x)), z: Math.max(-EDGE_Z, Math.min(EDGE_Z, z)) })

export interface Stroll extends Point {
  to: Point
  /** 0 앞, 1 옆, 2 뒤 */
  facing: number
  /** 옆을 볼 때 왼쪽인가 */
  left: boolean
  walking: boolean
}
export const standAt = ({ x, z }: Point): Stroll => ({ x, z, to: { x, z }, facing: 0, left: false, walking: false })

/** 가려는 곳으로 곧게 걷는다. 다 오면 앞을 본다. */
export function walk(s: Stroll, dt: number): void {
  const [dx, dz] = [s.to.x - s.x, s.to.z - s.z]
  const far = Math.hypot(dx, dz)
  const go = PACE * dt
  if (far <= go) {
    s.x = s.to.x
    s.z = s.to.z
    s.walking = false
    s.facing = 0
    return
  }
  s.walking = true
  s.facing = Math.abs(dx) >= Math.abs(dz) ? 1 : dz > 0 ? 0 : 2
  s.left = dx < 0
  s.x += (dx / far) * go
  s.z += (dz / far) * go
}
