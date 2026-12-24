import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import { HEX_WIDTH, hexToWorld, posToWorld } from './coords'
import { type Sprite, sprite, stamp } from './canvas'
import { PX } from './pixels'

/** 지도 한 글자가 한 칸(월드 1)이다. 북쪽은 마을, 남쪽은 배틀 코트. */
export const MAP = { x0: -26, z0: -32, w: 52, h: 46 }
type Cell = '.' | 'p' | 'g' | 'w' | 'c' | 'f'
const cells: Cell[][] = Array.from({ length: MAP.h }, () => Array<Cell>(MAP.w).fill('.'))
/** 왼쪽 위 칸에서 오른쪽 아래 칸 앞까지 채운다. */
const fill = (ch: Cell, x0: number, z0: number, x1: number, z1: number) => {
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) cells[z - MAP.z0][x - MAP.x0] = ch
}
const cellAt = (x: number, z: number): Cell | undefined => cells[Math.floor(z) - MAP.z0]?.[Math.floor(x) - MAP.x0]

export interface Place {
  x: number
  z: number
}
type HousePlace = Place & { kind: 'heal' | 'shop' | 'home' }

// ── 배치 ─────────────────────────────────────────────

fill('c', -8, -8, 8, 9)
// 마을 길
fill('p', -1, -27, 1, -8)
fill('p', -10, -16, 11, -14)
fill('p', -8, -17, -6, -16)
fill('p', 6, -17, 8, -16)
// 코트 옆길
fill('p', 8, -2, 13, 0)
fill('p', 9, -3, 11, -2)
// 풀숲
fill('g', -13, -3, -9, 2)
fill('g', -12, -12, -5, -9)
fill('g', 3, -26, 9, -23)
// 연못
fill('w', 10, 3, 17, 8)
fill('w', 5, -12, 11, -9)
// 꽃밭
fill('f', -12, 5, -9, 7)
fill('f', -4, -18, -2, -16)
fill('f', 2, -18, 4, -16)

export const HOUSE_AT: HousePlace[] = [
  { kind: 'heal', x: -7, z: -17 },
  { kind: 'shop', x: 7, z: -17 },
  { kind: 'heal', x: 11, z: -3 },
]
export const SIGNS: Place[] = [{ x: 2.5, z: -13 }, { x: -9.5, z: 4 }]

export const TREES: Place[] = []
const isFree = (x: number, z: number) =>
  [-1, 0].every((dx) => [-2, -1].every((dz) => cellAt(x + dx, z + dz) === '.')) &&
  !HOUSE_AT.some((h) => Math.abs(h.x - x) < 3.6 && z > h.z - 3.2 && z < h.z + 1.2)
// 숲은 두 칸 간격으로 줄을 맞춘다. 마을과 코트 둘레만 남기고 채운다.
for (let z = -28; z <= 14; z += 2)
  for (let x = -24; x <= 24; x += 2) {
    const town = Math.abs(x) < 13 && z > -25 && z < -8
    const side = Math.abs(x) < 13 && z > -7
    const row = Math.abs(x) >= 3 && Math.abs(x) <= 13 && z === -8
    if ((!town && !side) || row) if (isFree(x, z)) TREES.push({ x, z })
  }
TREES.push({ x: -10, z: -4 }, { x: -12, z: -4 }, { x: -10, z: 10 }, { x: 10, z: 10 })

export const GRASS: Place[] = []
for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) if (cells[j][i] === 'g') GRASS.push({ x: MAP.x0 + i + 0.5, z: MAP.z0 + j + 1 })

export const FENCES: Place[] = [
  ...Array.from({ length: 6 }, (_, i) => ({ x: -7.5 + i, z: -7.15 })),
  ...Array.from({ length: 6 }, (_, i) => ({ x: 2.5 + i, z: -7.15 })),
  ...Array.from({ length: 4 }, (_, i) => ({ x: -12.5 + i, z: 2.9 })),
]

// ── 땅 그림 ───────────────────────────────────────────

const C = {
  grass: '#8ad074', blade: '#6fba66', shine: '#a6e088',
  dirt: '#e2c890', dirtLow: '#cfae76', dirtHigh: '#f0dca8', edge: '#a88458',
  mow: '#a0da84', mowAlt: '#94d27c', sand: '#ecd49c', sandAlt: '#e4c98e', chalk: '#fdfbea',
  water: '#5aa4e0', waterHigh: '#8ccaf2', waterLow: '#4488cc', foam: '#e4f6fc', bank: '#6c5a54',
  stone: '#d2cec8', stoneHigh: '#eeebe2', stoneLow: '#a09a9c',
}
const FLOWER = ['..R..', '.RYR.', '..R..', '..G..']

export function ground(): Sprite {
  const s = sprite(MAP.w * PX, MAP.h * PX)
  const { ink } = s
  const dot = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, ink(v)])) as Record<keyof typeof C, ReturnType<typeof ink>>
  const X = (x: number) => (x - MAP.x0) * PX
  const Z = (z: number) => (z - MAP.z0) * PX

  for (let j = 0; j < MAP.h; j++)
    for (let i = 0; i < MAP.w; i++) {
      const [px, py] = [i * PX, j * PX]
      const ch = cells[j][i]
      dot.grass(px, py, PX, PX)
      if (ch === '.' || ch === 'f') {
        // 같은 무늬를 한 칸 걸러 놓는다.
        if ((i + j) % 2 === 0) {
          for (const [a, b] of [[3, 4], [10, 11]]) {
            dot.blade(px + a, py + b, 1, 2)
            dot.blade(px + a + 1, py + b + 1)
            dot.blade(px + a + 2, py + b, 1, 2)
            dot.shine(px + a + 1, py + b)
          }
        }
        if (ch === 'f') {
          const red = (i + j) % 2 ? '#e8584c' : '#f8f4f0'
          for (const [a, b] of [[1, 1], [9, 8]]) stamp(s, FLOWER, { R: red, Y: '#f8d048', G: '#4a9a50' }, px + a, py + b)
        }
      }
      if (ch === 'g') ink('#4c9c58')(px, py, PX, PX)
    }

  /** 이웃이 다른 칸이면 가장자리를 그리고 모서리를 둥글린다. */
  const region = (kinds: Cell[], base: (px: number, py: number) => void, edge: (px: number, py: number, side: 'n' | 's' | 'w' | 'e') => void) => {
    const has = (i: number, j: number) => kinds.includes(cells[j]?.[i])
    for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) if (has(i, j)) base(i * PX, j * PX)
    for (let j = 0; j < MAP.h; j++)
      for (let i = 0; i < MAP.w; i++) {
        if (!has(i, j)) continue
        const [px, py] = [i * PX, j * PX]
        const [n, so, w, e] = [!has(i, j - 1), !has(i, j + 1), !has(i - 1, j), !has(i + 1, j)]
        if (n) edge(px, py, 'n')
        if (so) edge(px, py, 's')
        if (w) edge(px, py, 'w')
        if (e) edge(px, py, 'e')
        const cut = (x: number, y: number, fx: number, fy: number) => {
          for (const [k, len] of [[0, 4], [1, 2], [2, 1], [3, 1]]) {
            dot.grass(fx > 0 ? x : x - len + 1, y + k * fy, len, 1)
            dot.edge(fx > 0 ? x + len : x - len, y + k * fy, 1, 1)
          }
        }
        if (n && w) cut(px, py, 1, 1)
        if (n && e) cut(px + 15, py, -1, 1)
        if (so && w) cut(px, py + 15, 1, -1)
        if (so && e) cut(px + 15, py + 15, -1, -1)
      }
  }
  region(
    ['p', 'c'],
    (px, py) => {
      dot.dirt(px, py, PX, PX)
      dot.dirtLow(px + 4, py + 5, 2, 1)
      dot.dirtHigh(px + 11, py + 3, 2, 1)
      dot.dirtLow(px + 12, py + 12, 2, 1)
    },
    (px, py, side) => {
      const flat = side === 'n' || side === 's'
      const at = side === 's' ? py + 15 : py
      const ax = side === 'e' ? px + 15 : px
      dot.edge(flat ? px : ax, flat ? at : py, flat ? PX : 1, flat ? 1 : PX)
      const tone = side === 'n' || side === 'w' ? dot.dirtLow : dot.dirtHigh
      const step = side === 's' || side === 'e' ? -2 : 1
      tone(flat ? px : ax + step, flat ? at + step : py, flat ? PX : 2, flat ? 2 : PX)
    },
  )
  region(
    ['w'],
    (px, py) => {
      dot.water(px, py, PX, PX)
      const odd = (px / PX + py / PX) % 2
      dot.waterHigh(px + (odd ? 2 : 8), py + 4, 6, 1)
      dot.waterHigh(px + (odd ? 1 : 7), py + 5, 2, 1)
      dot.waterLow(px + (odd ? 9 : 1), py + 11, 5, 1)
    },
    (px, py, side) => {
      if (side === 'n') {
        dot.bank(px, py, PX, 5)
        ink('#9a8478')(px, py, PX, 2)
        dot.waterLow(px, py + 5, PX, 3)
        dot.foam(px, py + 8, PX, 1)
      } else if (side === 's') dot.foam(px, py + 13, PX, 2)
      else dot.foam(side === 'w' ? px + 1 : px + 13, py, 2, PX)
    },
  )

  bench(s)

  // 해는 왼쪽 위에 있다. 그림자도 도트로 찍는다.
  const shade = ink('rgba(22, 58, 66, 0.3)')
  for (const t of TREES)
    for (let y = -5; y <= 5; y++) {
      const half = Math.round(Math.sqrt(1 - (y / 5.5) ** 2) * 14)
      shade(X(t.x) - half + 4, Z(t.z) + y - 1, half * 2, 1)
    }
  for (const h of HOUSE_AT) shade(X(h.x) + 36, Z(h.z) - 40, 12, 41)
  for (const h of HOUSE_AT) shade(X(h.x) - 35, Z(h.z) - 1, 83, 4)
  for (const f of FENCES) shade(X(f.x) - 6, Z(f.z) - 1, 16, 3)
  for (const g of SIGNS) shade(X(g.x) - 6, Z(g.z) - 1, 15, 3)
  return s
}

/** 코트 그림이 덮는 자리. 땅 그림과 도트가 맞게 칸 단위로 잡는다. */
export const COURT = { x0: -8, z0: -7, w: 16, h: 14 }

/** 배치할 때는 바닥에 분필로 그은 육각 칸, 싸울 때는 칸 없이 가운데 선만 있는 코트다. */
export function court(hexes: boolean): Sprite {
  const s = sprite(COURT.w * PX, COURT.h * PX)
  const [mow, mowAlt, sand, sandAlt, chalk, mowLow, sandLow] = [C.mow, C.mowAlt, C.sand, C.sandAlt, C.chalk, '#74bc68', '#cfae76'].map(s.ink)
  const centers = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), ...hexToWorld({ r: Math.floor(i / COLS), c: i % COLS }) }))
  const far = (dx: number, dz: number) => Math.max(Math.abs(dx), Math.abs(dx) / 2 + (Math.abs(dz) * Math.sqrt(3)) / 2)
  const half = HEX_WIDTH / 2
  const [wide, deep] = [6.9, 6.1]
  for (let y = 0; y < s.canvas.height; y++)
    for (let x = 0; x < s.canvas.width; x++) {
      const [wx, wz] = [COURT.x0 + (x + 0.5) / PX, COURT.z0 + (y + 0.5) / PX]
      // 가운데 몬스터볼 무늬
      const r = Math.hypot(wx, wz)
      const ball = (r < 3.6 && r > 1.25) || r < 0.8
      if (!hexes) {
        const [ax, az] = [wide - Math.abs(wx), deep - Math.abs(wz)]
        // 모서리는 둥글게 깎는다.
        const corner = ax < 1 && az < 1 ? 1 - Math.hypot(1 - ax, 1 - az) : Math.min(ax, az)
        if (corner < 0) continue
        const line = corner < 0.13 || Math.abs(r - 3.6) < 0.07 || Math.abs(r - 1.25) < 0.07 || (Math.abs(wz) < 0.07 && r > 1.25)
        if (line) chalk(x, y)
        else (wz > 0 ? (ball ? mowAlt : mow) : ball ? sandAlt : sand)(x, y)
        continue
      }
      let near = centers[0]
      let d = Infinity
      for (const c of centers) {
        const k = far(wx - c.x, wz - c.z)
        if (k < d) [near, d] = [c, k]
      }
      if (d > half + 0.09) continue
      const mine = near.r >= ROWS / 2
      if (d > half - 0.04) chalk(x, y)
      else if (d > half - 0.1 && wz > near.z) (mine ? mowLow : sandLow)(x, y)
      else (mine ? (ball ? mowAlt : mow) : ball ? sandAlt : sand)(x, y)
    }
  return s
}

function bench({ ink }: Sprite) {
  const edge = ink(C.edge)
  // 벤치: 돌판
  for (let slot = 0; slot < CONFIG.benchSize; slot++) {
    const p = posToWorld({ zone: 'bench', slot })
    const [px, py] = [Math.round((p.x - MAP.x0) * PX) - 11, Math.round((p.z - MAP.z0) * PX) - 11]
    edge(px, py, 22, 23)
    ink(C.stoneLow)(px + 1, py + 1, 20, 21)
    ink(C.stone)(px + 1, py + 1, 20, 19)
    ink(C.stoneHigh)(px + 1, py + 1, 20, 1)
    ink(C.stoneHigh)(px + 1, py + 1, 1, 19)
    ink('#c4bfba')(px + 4, py + 4, 14, 13)
  }
}
