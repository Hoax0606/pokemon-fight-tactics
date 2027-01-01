// 맵을 그리는 데 함께 쓰는 것: 도트 땅, 경기장 단, 타입 문양, 소품. 맵은 maps.ts 와 typeMaps.ts 에 있다.
import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import type { Star, TypeId } from '../game/types'
import { HEX_WIDTH, hexToWorld, posToWorld } from './coords'
import { type Sprite, sprite, stamp } from './canvas'
import { PX } from './pixels'

/** 땅 그림이 덮는 자리. 월드 1 이 도트 16개다. */
export const MAP = { x0: -26, z0: -32, w: 52, h: 46 }
/** 육각 칸 그림이 덮는 자리. 땅 그림과 도트가 맞게 칸 단위로 잡는다. */
export const COURT = { x0: -8, z0: -7, w: 16, h: 14 }
export interface Place {
  x: number
  z: number
}

export type RGB = [number, number, number]
export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
export const pal = (...hs: string[]) => hs.map(rgb)
export const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
/** 격자점 값은 여러 도트가 함께 쓴다. 한 번만 구해 두면 땅을 그리는 시간이 크게 준다. */
const lattice = new Float64Array(512 * 512).fill(-1)
const knot = (i: number, j: number) => {
  const k = (j & 511) * 512 + (i & 511)
  return lattice[k] < 0 ? (lattice[k] = hash(i, j)) : lattice[k]
}
export const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const f = (t: number) => t * t * (3 - 2 * t)
  const [u, v] = [f(x - i), f(y - j)]
  const row = (k: number) => knot(i, j + k) * (1 - u) + knot(i + 1, j + k) * u
  return row(0) * (1 - v) + row(1) * v
}
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** 어두운 색에서 밝은 색까지 단계로 고른다. 경계는 도트를 섞어 잇는다. */
export const ramp = (cs: RGB[], v: number, x: number, y: number, mix = 0.5) =>
  cs[clamp(Math.floor(clamp(v) * (cs.length - 1) + 0.5 + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * mix), 0, cs.length - 1)]
export const times = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

/** 네 번째 값은 투명도(0~1). 없으면 불투명하다. */
export type Pixel = (x: number, y: number, wx: number, wz: number) => RGB | [...RGB, number] | null
export type Solid = (x: number, y: number, wx: number, wz: number) => RGB
export function paint(w: number, h: number, x0: number, z0: number, at: Pixel): Sprite {
  const s = sprite(w * PX, h * PX)
  const img = s.ctx.createImageData(w * PX, h * PX)
  for (let y = 0; y < h * PX; y++)
    for (let x = 0; x < w * PX; x++) {
      const c = at(x, y, x0 + (x + 0.5) / PX, z0 + (y + 0.5) / PX)
      if (!c) continue
      const k = (y * w * PX + x) * 4
      img.data[k] = c[0]
      img.data[k + 1] = c[1]
      img.data[k + 2] = c[2]
      img.data[k + 3] = (c[3] ?? 1) * 255
    }
  s.ctx.putImageData(img, 0, 0)
  return s
}
/** 벽돌처럼 어긋나게 놓은 돌판. 줄눈, 밝은 모서리, 어두운 모서리를 알려 준다. */
export function slab(x: number, y: number, w: number, h: number) {
  const row = Math.floor(y / h)
  const sx = x + (row % 2 ? w / 2 : 0)
  const col = Math.floor(sx / w)
  const [ex, ey] = [sx - col * w, y - row * h]
  return { id: hash(col, row), seam: ex === 0 || ey === 0, lit: ex === 1 || ey === 1, low: ex === w - 1 || ey === h - 1 }
}

// ── 경기장 단 ─────────────────────────────────────────

/** 돌담 안쪽 바닥의 반너비와 반깊이 */
export const FIELD = { x: 6.78, z: 6.55 }
export const DECK = { x: 8.3, z0: -8.4, z1: 8.6, wall: 1.3, cut: 0.9 }
/** 단 가장자리까지의 거리. 안쪽이 음수다. */
export const fromDeck = (x: number, z: number, drop = 0) => {
  const [mid, half] = [(DECK.z0 + DECK.z1 + drop) / 2, (DECK.z1 + drop - DECK.z0) / 2]
  const [ax, az] = [Math.abs(x) - DECK.x, Math.abs(z - mid) - half]
  return Math.max(ax, az, (ax + az + DECK.cut) * 0.72)
}
export interface DeckStyle {
  top: RGB[]
  trim: RGB[]
  wall: RGB[]
  seam: RGB
  size: [number, number]
  /** 돌담 안쪽 바닥. 칸과 상관없이 이어진 그림 한 장이다. */
  field: Solid
  /** 이끼처럼 돌 위에 덮이는 것 */
  over?: (x: number, y: number, wx: number, wz: number, d: number) => RGB | null
}
export function deck(s: DeckStyle): (...at: Parameters<Solid>) => RGB | null {
  return (x, y, wx, wz) => {
    const d = fromDeck(wx, wz)
    if (d > 0) {
      if (wz < 0 || fromDeck(wx, wz, DECK.wall) > 0) return null
      // 앞쪽 옆면
      const t = (wz - DECK.z1) / DECK.wall
      const b = slab(x, y, 14, 7)
      return b.seam ? s.wall[0] : b.lit ? s.wall[3] : s.wall[t > 0.6 ? 1 : 2]
    }
    const [ix, iz] = [FIELD.x - Math.abs(wx), FIELD.z - Math.abs(wz)]
    const inner = Math.min(ix, iz)
    if (inner > 0) {
      // 바닥은 돌담보다 낮다. 위쪽 담의 앞면과 왼쪽 위에서 드는 그림자가 보인다.
      const depth = wz + FIELD.z
      if (depth < 0.42) return depth < 0.07 ? s.wall[0] : slab(x, y, 14, 7).seam ? s.wall[0] : s.wall[depth > 0.3 ? 1 : 2]
      const c = s.field(x, y, wx, wz)
      const dark = depth < 0.95 || wx + FIELD.x < 0.32
      return dark ? times(c, 0.66) : c
    }
    const over = s.over?.(x, y, wx, wz, d)
    if (over) return over
    if (d > -0.07) return s.trim[3]
    if (d > -0.4) return (x + y) % 16 === 0 ? s.trim[0] : s.trim[d > -0.32 ? 2 : 1]
    if (d > -0.47) return s.trim[0]
    if (inner > -0.07) return s.trim[0]
    if (inner > -0.2) return s.trim[wz > 0 && iz < 0 ? 3 : 2]
    // 이자 조각상이 놓이는 홈
    const [nx, nz] = [Math.abs(Math.abs(wx) - 7.3), Math.abs(((wz + 4) % 1.6) - 0.8)]
    if (Math.abs(wz) < 4 && nx < 0.5 && nz < 0.66) return nx > 0.43 || nz > 0.59 ? s.trim[0] : s.wall[nz > 0.5 && (wz + 4) % 1.6 < 0.8 ? 0 : 1]
    const b = slab(x, y, ...s.size)
    if (b.seam) return s.seam
    return s.top[clamp(Math.floor(b.id * 3) + (b.lit ? 1 : 0) - (b.low ? 1 : 0), 0, s.top.length - 1)]
  }
}

/** 타입 아이콘의 흰 무늬. 가운데에서 반너비 half 안에 들어가고, 무늬 위면 true */
function emblem(svg: string, half: number): (wx: number, wz: number) => boolean {
  const size = Math.round(half * 2 * PX)
  let on: Uint8ClampedArray | null = null
  return (wx, wz) => {
    if (!on) {
      const { ctx } = sprite(size, size)
      ctx.scale(size / 256, size / 256)
      const white = svg.match(/\.(cls-\d) \{\s*fill: #f/)![1]
      // 첫 도형은 바탕 동그라미다. 흰 무늬 위에 겹친 바탕색 도형은 파낸다.
      const shapes = [...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('path, circle')].slice(1)
      for (const e of shapes) {
        const n = (name: string) => Number(e.getAttribute(name))
        const path = new Path2D(e.getAttribute('d') ?? undefined)
        if (e.tagName === 'circle') path.arc(n('cx'), n('cy'), n('r'), 0, 7)
        ctx.globalCompositeOperation = e.getAttribute('class') === white ? 'source-over' : 'destination-out'
        ctx.fill(path)
      }
      on = ctx.getImageData(0, 0, size, size).data
    }
    const [x, y] = [Math.floor((wx + half) * PX), Math.floor((wz + half) * PX)]
    return x >= 0 && y >= 0 && x < size && y < size && on[(y * size + x) * 4 + 3] > 127
  }
}
/** 바닥에 타입 문양과 고리를 닳은 물감처럼 새긴다. 색은 테두리, 어두운 것, 중간, 밝은 것 */
export function brand(svg: string, [edge, ...fill]: RGB[]): (...at: Parameters<Solid>) => RGB | null {
  const on = emblem(svg, 5.2)
  return (x, y, wx, wz) => {
    const worn = noise(wx * 1.7 + 4, wz * 1.7) + hash(x, y) * 0.25
    if (Math.abs(Math.hypot(wx, wz) - 5) < 0.12 && worn > 0.4) return times(edge, 0.85 + worn * 0.25)
    if (!on(wx, wz) || worn < 0.3) return null
    const rim = !on(wx - 0.13, wz) || !on(wx, wz - 0.13) || !on(wx + 0.13, wz) || !on(wx, wz + 0.13)
    return rim ? edge : ramp(fill, worn - 0.25, x, y)
  }
}
export function branded(base: Solid, svg: string, tones: RGB[]): Solid {
  const mark = brand(svg, tones)
  return (...at) => mark(...at) ?? base(...at)
}

/** 배치할 때 내 쪽에만 뜨는 얇은 육각 테두리. 바닥 그림이 그대로 비친다. */
export function hexLines(line: RGB): Sprite {
  const centers = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS })).filter((h) => h.r >= ROWS / 2).map(hexToWorld)
  const half = HEX_WIDTH / 2
  return paint(COURT.w, COURT.h, COURT.x0, COURT.z0, (_x, _y, wx, wz) => {
    const d = Math.min(...centers.map((c) => Math.max(Math.abs(wx - c.x), Math.abs(wx - c.x) / 2 + (Math.abs(wz - c.z) * Math.sqrt(3)) / 2)))
    if (d > half - 0.03) return null
    if (d > half - 0.13) return [...line, 0.85]
    if (d > half - 0.2) return [16, 28, 40, 0.5]
    return [...line, 0.07]
  })
}

export interface Ground {
  inner: RGB[]
  outer: RGB[]
  /** 0 이면 바깥 색이 없고, 커질수록 안으로 들어온다. */
  spread: number
  rock: RGB[]
  /** 가운데 x, z, 반지름 x, z */
  rocks: number[][]
}
/** 가운데는 닳은 흙, 가장자리는 풀이나 젖은 모래, 군데군데 넓적한 바위가 드러난 바닥 */
export function terrain(g: Ground): Solid {
  return (x, y, wx, wz) => {
    const rough = (noise(wx * 1.1 + 5, wz * 1.1) - 0.5) * 0.55 + (noise(wx * 3.4, wz * 3.4) - 0.5) * 0.16
    const flat = Math.min(...g.rocks.map(([a, b, rx, rz]) => Math.hypot((wx - a) / rx, (wz - b) / rz))) + rough
    const fine = noise(wx * 2.6 + 30, wz * 2.6) * 0.5 + noise(wx * 0.7, wz * 0.7 + 9) * 0.5
    if (flat < 1) {
      const crack = Math.abs(noise(wx * 0.75 + 11, wz * 0.75) - 0.5) < 0.014 || Math.abs(noise(wx * 0.6, wz * 0.6 + 31) - 0.5) < 0.011
      if (flat > 0.95 || crack) return g.rock[0]
      if (flat > 0.88) return g.rock[3]
      return ramp(g.rock.slice(1), 0.12 + fine * 0.75, x, y, 0.5)
    }
    const out = Math.hypot(wx / 7.4, wz / 7) + rough * 0.8 + g.spread
    if (out > 1) {
      const [gx, gy] = [Math.floor(x / 7), Math.floor(y / 7)]
      const [bx, by] = [x - gx * 7 - Math.floor(hash(gx, gy) * 4), y - gy * 7 - Math.floor(hash(gy, gx) * 4)]
      const blade = hash(gx + 5, gy) > 0.5 && by >= 0 && by < 3 && (bx === 0 || bx === 2)
      return ramp(g.outer, fine * 0.75 + (blade ? 0.3 : 0), x, y, 0.6)
    }
    if (out > 0.955) return g.outer[0]
    if (hash(x >> 1, y >> 1) > 0.992) return g.rock[2]
    return ramp(g.inner, 0.1 + fine * 0.85, x, y, 0.7)
  }
}

export function benchOn(s: Sprite, tones: string[]) {
  const [line, low, mid, high, inner] = tones.map(s.ink)
  // 상대 쪽에도 같은 대기석이 있다.
  for (const side of [1, -1]) for (let slot = 0; slot < CONFIG.benchSize; slot++) {
    const p = posToWorld({ zone: 'bench', slot })
    const [px, py] = [Math.round((p.x - MAP.x0) * PX) - 11, Math.round((p.z * side - MAP.z0) * PX) - 11]
    line(px + 1, py, 20, 23)
    line(px, py + 1, 22, 21)
    low(px + 1, py + 1, 20, 21)
    mid(px + 1, py + 1, 20, 18)
    high(px + 1, py + 1, 20, 1)
    high(px + 1, py + 1, 1, 18)
    inner(px + 4, py + 4, 14, 12)
  }
}

export interface Standee {
  art: () => Sprite
  at: Place[]
}
export interface Mon extends Place {
  defId: string
  star: Star
  /** 0은 앞, 2는 오른쪽, 6은 왼쪽 */
  dir: number
}
export interface GameMap {
  sky: string
  ground: () => Sprite
  /** 육각 테두리 색 */
  line: string
  /** 리그 경기장처럼 타입이 없는 맵도 있다. */
  type?: TypeId
  props: Standee[]
  /** 둘레에서 구경하는 포켓몬 */
  mons?: Mon[]
}

/** 그림 전체에 색을 곱한다. */
export function tint(s: Sprite, color: string): Sprite {
  const copy = sprite(s.canvas.width, s.canvas.height)
  copy.ctx.drawImage(s.canvas, 0, 0)
  copy.ctx.globalCompositeOperation = 'multiply'
  copy.ctx.fillStyle = color
  copy.ctx.fillRect(0, 0, s.canvas.width, s.canvas.height)
  copy.ctx.globalCompositeOperation = 'destination-in'
  copy.ctx.drawImage(s.canvas, 0, 0)
  copy.ctx.globalCompositeOperation = 'source-over'
  return copy
}
/** 둥근 덩어리. 왼쪽 위에서 빛을 받는다. 색은 어두운 것부터 다섯. */
export function blob(s: Sprite, cx: number, cy: number, rx: number, ry: number, tones: string[]) {
  const inks = tones.map(s.ink)
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry]
      const d = Math.hypot(u, v)
      if (d > 1) continue
      const light = -u * 0.55 - v * 0.85
      inks[d > 0.82 && light < 0.3 ? 0 : light > 0.6 ? 4 : light > 0.2 ? 3 : light > -0.35 ? 2 : 1](x, y)
    }
}
/** 돌담 네 귀퉁이의 화로 */
export const brazier = (stone: string[], fire: string[]) => () => {
  const s = sprite(24, 36)
  const [line, low, mid, high] = stone.map(s.ink)
  line(2, 24, 20, 12)
  mid(3, 25, 18, 10)
  high(3, 25, 18, 2)
  low(16, 27, 5, 8)
  line(5, 15, 14, 9)
  mid(6, 16, 12, 8)
  high(6, 16, 3, 8)
  line(2, 12, 20, 5)
  high(3, 13, 18, 1)
  low(3, 14, 18, 2)
  ;['.....a......', '....aa......', '....aba..a..', '...abba.aa..', '..aabbaaba..', '..abbcbbba..', '.aabccbbbaa.', '.abbccccbba.', '.abccddccba.', '.abcddddcba.', '..abcddcba..'].forEach((row, y) =>
    [...row].forEach((ch, x) => ch !== '.' && s.ink(fire['abcd'.indexOf(ch)])(6 + x, 2 + y)))
  return s
}
export const CORNERS: Place[] = [-7.5, 7.5].flatMap((x) => [{ x, z: -7.1 }, { x, z: 7.95 }])
export const shadowed = (c: RGB, d: number, wx: number, wz: number): RGB => {
  // 단이 오른쪽 아래로 떨구는 그림자
  const s = fromDeck(wx - 0.7, wz - 0.5, DECK.wall)
  // 밝은 눈과 구름 위에서 잿빛 길처럼 보이지 않게 푸른 기를 남긴다.
  return d > 0 && s < 0 ? [c[0] * 0.56, c[1] * 0.64, c[2] * 0.74] : c
}

/** 단에서 바깥으로 r 만큼 이어진 땅. 안쪽이 양수이고 가장자리는 들쭉날쭉하다. */
export const shelf = (wx: number, wz: number, r: number) =>
  r + (noise(wx * 0.55 + 20, wz * 0.55) - 0.5) * 3 + (noise(wx * 2, wz * 2) - 0.5) * 0.7 - Math.max(fromDeck(wx, wz, DECK.wall), 0)
/** 둘레의 여섯 자리. 1280×720 에서도, 뒤집은 맵에서도 정보창과 전투 피해량 창에 가리지 않는다. 왼쪽 위부터 아래로 셋, 오른쪽 위부터 아래로 셋 */
const SPOTS: [number, number, number][] = [[-10.2, -4.4, 1], [-9.7, -0.8, 2], [-9.3, 5, 1], [9.8, -5.4, 7], [9.2, 0.2, 7], [9.3, 4.6, 6]]
export const crew = (...ids: string[]): Mon[] => ids.map((defId, i) => ({ defId, star: 3, x: SPOTS[i][0], z: SPOTS[i][1], dir: SPOTS[i][2] }))

// ── 여러 맵이 쓰는 소품 ───────────────────────────────

/** 물이나 용암에 잠긴 바위. 색은 어두운 것부터 다섯, foot 은 둘레에 닿는 것의 밝은 색과 어두운 색 */
export const crag = (rock: string[], foot: [string, string]) => () => {
  const s = sprite(44, 32)
  const tones = rock.map(s.ink)
  // 꼭대기에서 아래로 넓어지는 각진 바위. 능선 왼쪽은 밝고 오른쪽은 어둡다.
  const peak = (cx: number, y0: number, y1: number, left: number, right: number, seed: number) => {
    for (let y = y0; y < y1; y++) {
      const t = ((y - y0 + 1) / (y1 - y0)) ** 0.62
      const step = Math.floor(y / 4)
      const [a, b] = [Math.round(cx - left * t - hash(step, seed) * 2), Math.round(cx + right * t + hash(seed, step) * 2)]
      const ridge = Math.round(cx + Math.sin(y * 0.45 + seed) * 2 + t * 2)
      for (let x = a; x <= b; x++) {
        const crack = hash(Math.floor((x + y) / 5) + seed, Math.floor(y / 5))
        const tone = x === a || x === b || y === y0 ? 0 : x < ridge ? (y < y0 + 4 || crack > 0.7 ? 4 : 3) : crack > 0.62 ? 1 : 2
        tones[y > y1 - 4 && tone > 1 ? tone - 1 : tone](x, y)
      }
    }
  }
  peak(31, 12, 28, 9, 8, 5)
  peak(15, 2, 29, 12, 12, 2)
  for (let x = 1; x < 43; x++) {
    const y = 27 + Math.round(hash(x >> 2, 4) * 2)
    s.ink(foot[0])(x, y, 1, 2)
    if (hash(x >> 1, 8) > 0.4) s.ink(foot[1])(x, y + 2)
  }
  return s
}
export function parasol(): Sprite {
  const s = sprite(40, 40)
  s.ink('#5a4a4a')(18, 14, 4, 26)
  s.ink('#f4efe4')(19, 14, 2, 25)
  for (let y = 0; y < 18; y++) {
    const half = Math.round(Math.sqrt(1 - ((17 - y) / 18) ** 2) * 19)
    for (let x = -half; x < half; x++) {
      const band = Math.floor((x / Math.max(1, half)) * 2.5 + 2.5) % 2
      s.ink(x === -half || x === half - 1 || y === 17 ? '#6c2430' : band ? (x > half * 0.4 ? '#d9d5cf' : '#fbf8ef') : x > half * 0.4 ? '#c23a3c' : '#e8604e')(20 + x, y)
    }
  }
  return s
}
export const mushrooms = (caps = ['#1f5a70', '#2c8c9c', '#4cc0c0', '#8ce8d8', '#e0fff0']) => (): Sprite => {
  const s = sprite(20, 16)
  for (const [x, y, r] of [[6, 5, 5.5], [15, 9, 4]]) {
    s.ink('#3c4a5a')(x - 2, y, 4, 16 - y)
    s.ink('#d8ecd8')(x - 1, y, 2, 15 - y)
    blob(s, x, y, r, r * 0.75, caps)
  }
  return s
}
export const blossom = (petal: string, low: string) => () => {
  const s = sprite(20, 14)
  for (const [x, y] of [[1, 1], [11, 3], [6, 7]]) stamp(s, ['.PP.PP.', '.PPYPP.', '..LYL..', '.PL.LP.', '...G...', '..GG...'], { P: petal, L: low, Y: '#f8d860', G: '#2f6144' }, x, y)
  return s
}
