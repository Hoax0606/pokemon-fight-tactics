import { BENCH_Z, type Point } from './coords'

/** 트레이너가 처음 서는 곳. 받침대와 벤치 사이의 빈 땅이다. 상대는 맞은편에 선다. */
export const HOME: Point = { x: -7.4, z: 4.7 }
/** 걸어 다닐 수 있는 가장자리. 나무와 풀숲으로 들어가지 않는다. */
const [EDGE_X, EDGE_Z] = [8, BENCH_Z + 0.5]
/** 1초에 가는 거리와, 빨라지고 느려지는 정도 */
const [PACE, SPEED_UP, SLOW_DOWN] = [4.6, 24, 16]
/** 다 와서도 이보다 느려지지는 않는다. */
const CREEP = 0.7
/** 멈춘 뒤 앞으로 돌아서기까지(초) */
const TURN = 1.5

export const inside = ({ x, z }: Point): Point => ({ x: Math.max(-EDGE_X, Math.min(EDGE_X, x)), z: Math.max(-EDGE_Z, Math.min(EDGE_Z, z)) })

export interface Stroll extends Point {
  to: Point
  /** 0 앞, 1 옆, 2 뒤 */
  facing: number
  /** 옆을 볼 때 왼쪽인가 */
  left: boolean
  walking: boolean
  speed: number
  /** 이번에 걸은 거리 */
  gone: number
  /** 멈춰 선 지 지난 시간(초) */
  rest: number
}
export const standAt = ({ x, z }: Point): Stroll => ({ x, z, to: { x, z }, facing: 0, left: false, walking: false, speed: 0, gone: 0, rest: 0 })

/** 가려는 곳으로 곧게 걷는다. 다 오면 가던 쪽을 잠깐 보다가 앞으로 돌아선다. */
export function walk(s: Stroll, dt: number): void {
  const [dx, dz] = [s.to.x - s.x, s.to.z - s.z]
  const far = Math.hypot(dx, dz)
  if (!far) {
    s.walking = false
    s.speed = 0
    s.rest += dt
    if (s.rest >= TURN) s.facing = 0
    return
  }
  if (!s.walking) s.gone = 0
  // 비스듬히 갈 때는 보던 쪽을 되도록 지킨다.
  const side = Math.abs(dx) * (s.walking && s.facing !== 1 ? 0.75 : 1) >= Math.abs(dz) * (s.walking && s.facing === 1 ? 0.75 : 1)
  s.facing = side ? 1 : dz > 0 ? 0 : 2
  s.left = dx < 0
  s.walking = true
  s.rest = 0
  // 남은 거리에서 멈출 수 있는 만큼만 빠르게 간다.
  s.speed = Math.min(PACE, s.speed + SPEED_UP * dt, Math.max(CREEP, Math.sqrt(2 * SLOW_DOWN * far)))
  const go = Math.min(far, s.speed * dt)
  s.gone += go
  if (go === far) {
    s.x = s.to.x
    s.z = s.to.z
    s.walking = false
    s.speed = 0
    return
  }
  s.x += (dx / far) * go
  s.z += (dz / far) * go
}
