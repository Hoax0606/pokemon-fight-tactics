import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import type { Hex, Pos } from '../game/types'
import { samePos } from '../game/units'

export interface Point {
  x: number
  z: number
}

/** 이웃한 칸 중심 사이의 거리 */
export const HEX_WIDTH = 1.74
/** 육각형 중심에서 꼭짓점까지 */
export const HEX_RADIUS = HEX_WIDTH / Math.sqrt(3)
const ROW_STEP = HEX_RADIUS * 1.5
export const BENCH_STEP = 1.45
export const BENCH_Z = ROW_STEP * (ROWS / 2) + 1.35

export function hexToWorld({ r, c }: Hex): Point {
  return { x: (c - (COLS - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * HEX_WIDTH, z: (r - (ROWS - 1) / 2) * ROW_STEP }
}

export function worldToHex(x: number, z: number): Hex | null {
  let best: Hex | null = null
  let near = HEX_RADIUS
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const p = hexToWorld({ r, c })
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < near) [best, near] = [{ r, c }, d]
    }
  return best
}

export function posToWorld(p: Pos): Point {
  return p.zone === 'board'
    ? hexToWorld({ r: ROWS / 2 + p.row, c: p.col })
    : { x: (p.slot - (CONFIG.benchSize - 1) / 2) * BENCH_STEP, z: BENCH_Z }
}

/** 유닛을 놓을 수 있는 자리. 상대 진영과 판 밖은 null. */
export function worldToPos(x: number, z: number): Pos | null {
  const slot = Math.round(x / BENCH_STEP + (CONFIG.benchSize - 1) / 2)
  if (Math.abs(z - BENCH_Z) < BENCH_STEP / 2 && slot >= 0 && slot < CONFIG.benchSize) return { zone: 'bench', slot }
  const h = worldToHex(x, z)
  return h && h.r >= ROWS / 2 ? { zone: 'board', row: h.r - ROWS / 2, col: h.c } : null
}

/** 판을 사이에 둔 맞은편 자리 */
export const across = ({ x, z }: Point): Point => ({ x: -x, z: -z })

/** 두 점이 같은 칸(또는 같은 벤치 자리)에 있는가 */
export function sameSpot(a: Point, b: Point): boolean {
  // 상대 쪽은 맞은편의 내 자리로 옮겨 본다. 그래야 위쪽 벤치도 자리로 센다.
  if (a.z < 0 && b.z < 0) [a, b] = [across(a), across(b)]
  const [p, q] = [worldToPos(a.x, a.z), worldToPos(b.x, b.z)]
  if (p || q) return !!p && !!q && samePos(p, q)
  const [g, h] = [worldToHex(a.x, a.z), worldToHex(b.x, b.z)]
  return !!g && !!h && g.r === h.r && g.c === h.c
}
