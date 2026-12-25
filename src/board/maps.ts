// 맵 네 개. 기본은 1번 도로(road)다. 나머지는 나중에 게임 머니로 사는 맵이고, 지금은 개발 화면에서 ?map=stadium | sea | ruins 로만 본다.
import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import { HEX_WIDTH, hexToWorld, posToWorld } from './coords'
import { type Sprite, sprite, stamp } from './canvas'
import { PX, fenceSprite, signSprite, tallGrassSprite, treeSprite } from './pixels'

/** 땅 그림이 덮는 자리. 월드 1 이 도트 16개다. */
export const MAP = { x0: -26, z0: -32, w: 52, h: 46 }
/** 육각 칸 그림이 덮는 자리. 땅 그림과 도트가 맞게 칸 단위로 잡는다. */
export const COURT = { x0: -8, z0: -7, w: 16, h: 14 }
export interface Place {
  x: number
  z: number
}

type RGB = [number, number, number]
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const pal = (...hs: string[]) => hs.map(rgb)
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
/** 격자점 값은 여러 도트가 함께 쓴다. 한 번만 구해 두면 땅을 그리는 시간이 크게 준다. */
const lattice = new Float64Array(512 * 512).fill(-1)
const knot = (i: number, j: number) => {
  const k = (j & 511) * 512 + (i & 511)
  return lattice[k] < 0 ? (lattice[k] = hash(i, j)) : lattice[k]
}
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const f = (t: number) => t * t * (3 - 2 * t)
  const [u, v] = [f(x - i), f(y - j)]
  const row = (k: number) => knot(i, j + k) * (1 - u) + knot(i + 1, j + k) * u
  return row(0) * (1 - v) + row(1) * v
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** 어두운 색에서 밝은 색까지 단계로 고른다. 경계는 도트를 섞어 잇는다. */
const ramp = (cs: RGB[], v: number, x: number, y: number, mix = 0.5) =>
  cs[clamp(Math.floor(clamp(v) * (cs.length - 1) + 0.5 + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * mix), 0, cs.length - 1)]
const times = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

/** 네 번째 값은 투명도(0~1). 없으면 불투명하다. */
type Pixel = (x: number, y: number, wx: number, wz: number) => RGB | [...RGB, number] | null
type Solid = (x: number, y: number, wx: number, wz: number) => RGB
function paint(w: number, h: number, x0: number, z0: number, at: Pixel): Sprite {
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
function slab(x: number, y: number, w: number, h: number) {
  const row = Math.floor(y / h)
  const sx = x + (row % 2 ? w / 2 : 0)
  const col = Math.floor(sx / w)
  const [ex, ey] = [sx - col * w, y - row * h]
  return { id: hash(col, row), seam: ex === 0 || ey === 0, lit: ex === 1 || ey === 1, low: ex === w - 1 || ey === h - 1 }
}

// ── 경기장 단 ─────────────────────────────────────────

/** 돌담 안쪽 바닥의 반너비와 반깊이 */
const FIELD = { x: 6.78, z: 6.55 }
const DECK = { x: 8.3, z0: -8.4, z1: 8.6, wall: 1.3, cut: 0.9 }
/** 단 가장자리까지의 거리. 안쪽이 음수다. */
const fromDeck = (x: number, z: number, drop = 0) => {
  const [mid, half] = [(DECK.z0 + DECK.z1 + drop) / 2, (DECK.z1 + drop - DECK.z0) / 2]
  const [ax, az] = [Math.abs(x) - DECK.x, Math.abs(z - mid) - half]
  return Math.max(ax, az, (ax + az + DECK.cut) * 0.72)
}
interface DeckStyle {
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
function deck(s: DeckStyle): (...at: Parameters<Solid>) => RGB | null {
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

/** 배치할 때 내 쪽에만 뜨는 얇은 육각 테두리. 바닥 그림이 그대로 비친다. */
function hexLines(line: RGB): Sprite {
  const centers = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS })).filter((h) => h.r >= ROWS / 2).map(hexToWorld)
  const half = HEX_WIDTH / 2
  return paint(COURT.w, COURT.h, COURT.x0, COURT.z0, (_x, _y, wx, wz) => {
    const d = Math.min(...centers.map((c) => Math.max(Math.abs(wx - c.x), Math.abs(wx - c.x) / 2 + (Math.abs(wz - c.z) * Math.sqrt(3)) / 2)))
    if (d > half - 0.03) return null
    if (d > half - 0.13) return [...line, 0.85]
    if (d > half - 0.2) return [16, 28, 40, 0.28]
    return [...line, 0.07]
  })
}

interface Ground {
  inner: RGB[]
  outer: RGB[]
  /** 0 이면 바깥 색이 없고, 커질수록 안으로 들어온다. */
  spread: number
  rock: RGB[]
  /** 가운데 x, z, 반지름 x, z */
  rocks: number[][]
}
/** 가운데는 닳은 흙, 가장자리는 풀이나 젖은 모래, 군데군데 넓적한 바위가 드러난 바닥 */
function terrain(g: Ground): Solid {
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

function benchOn(s: Sprite, tones: string[]) {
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
export interface GameMap {
  sky: string
  ground: () => Sprite
  /** 육각 테두리 색 */
  line: string
  props: Standee[]
}

/** 그림 전체에 색을 곱한다. */
function tint(s: Sprite, color: string): Sprite {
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
function blob(s: Sprite, cx: number, cy: number, rx: number, ry: number, tones: string[]) {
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
const brazier = (stone: string[], fire: string[]) => () => {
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
const CORNERS: Place[] = [-7.5, 7.5].flatMap((x) => [{ x, z: -7.1 }, { x, z: 7.95 }])
const shadowed = (c: RGB, d: number, wx: number, wz: number): RGB => {
  // 단이 오른쪽 아래로 떨구는 그림자
  const s = fromDeck(wx - 0.7, wz - 0.5, DECK.wall)
  return d > 0 && s < 0 ? times(c, 0.62) : c
}

// ── 1. 리그 경기장 ────────────────────────────────────

const clay = terrain({
  inner: pal('#a8745c', '#b8836a', '#c69378', '#d2a388'), outer: pal('#8a5c52', '#9a6a5c', '#a87866'), spread: 0.02,
  rock: pal('#7c5048', '#96685a', '#a47666', '#b08474'), rocks: [],
})
/** 흙 경기장에 닳은 분필 선으로 그린 몬스터볼 */
const arena: Solid = (x, y, wx, wz) => {
  const c = clay(x, y, wx, wz)
  const r = Math.hypot(wx, wz)
  const chalk = Math.abs(r - 4.6) < 0.09 || Math.abs(r - 1.5) < 0.09 || (Math.abs(wz) < 0.09 && r > 1.5) || Math.abs(Math.max(Math.abs(wx) - 6.2, Math.abs(wz) - 5.9)) < 0.07
  if (chalk && noise(wx * 1.7, wz * 1.7) + hash(x, y) * 0.3 > 0.42) return rgb('#ecd9c4')
  return r < 4.6 && r > 1.5 ? times(c, 0.93) : c
}
const stadiumDeck = deck({
  field: arena,
  top: pal('#39446a', '#414d76', '#4a5782', '#5a6894'), seam: rgb('#2c3557'), size: [32, 16],
  trim: pal('#8a5a24', '#c98a34', '#eab54c', '#ffe59a'), wall: pal('#151a33', '#222a4c', '#2d3760', '#3f4b7a'),
})
function stadiumGround(): Sprite {
  const floor = pal('#141830', '#1a2040', '#212950', '#2b3562', '#384476')
  const step = pal('#171b36', '#202648', '#2b335c', '#3b4674')
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const top = stadiumDeck(x, y, wx, wz)
    if (top) return top
    const d = fromDeck(wx, wz)
    // 관중석 계단: 옆은 바깥으로, 위는 뒤로 올라간다.
    const out = Math.max(Math.abs(wx) - 10.1, -wz - 8.7)
    if (out > 0) {
      const k = out % 1.3
      const level = clamp(1 - out / 9)
      const c = k < 0.12 ? step[3] : k > 1.05 ? step[0] : ramp(step.slice(0, 3), level, x, y)
      return times(c, 0.65 + level * 0.35)
    }
    if (out > -0.35) return out > -0.1 ? rgb('#0f1226') : (Math.floor((wx + wz) * 1.5) & 1) ? rgb('#c8433c') : rgb('#e8e2d6')
    const b = slab(x, y, 24, 24)
    const c = b.seam ? floor[0] : ramp(floor, 0.75 - d * 0.22 + (b.id - 0.5) * 0.12, x, y)
    return shadowed(c, d, wx, wz)
  })
  benchOn(s, ['#151a33', '#24305c', '#3c6aa8', '#8fd0f4', '#2f5590'])
  return s
}
const FANS = [
  ['#c8554c', '#5a3428'], ['#4c86c8', '#2c2430'], ['#e0b04a', '#7a4a2c'], ['#58a86c', '#3a2a3a'], ['#9a6cc0', '#c89a58'], ['#d8d4cc', '#4a3a34'],
]
const fan = ([shirt, hair]: string[], up: boolean) => () => {
  const s = sprite(12, 15)
  stamp(s, [
    '...KKKKK....', '..KHHHHHK...', '..KHHHHHK...', '..KHFFFHK...', '..KFKFKFK...', '..KFFFFFK...', '...KFFFK....',
    '..KSSSSSK...', '.KSSSSSSSK..', '.KFSSSSSFK..', '.KKSSSSSKK..', '..KSSSSSK...', '..KKKKKKK...',
  ], { K: '#12152a', H: hair, F: '#e8b48c', S: shirt }, 0, up ? 0 : 2)
  if (up) stamp(s, ['F.........F', 'F.........F', 'S.........S', 'SS.......SS'], { F: '#e8b48c', S: shirt }, 0, 5)
  return tint(s, '#666c9e')
}
const seats: Place[] = []
for (const side of [-1, 1]) for (let k = 0; k < 7; k++) for (let z = -8; z < 12; z += 0.86) seats.push({ x: side * (10.75 + k * 1.3), z: z + (k % 2) * 0.5 })
for (let k = 0; k < 6; k++) for (let x = -9; x <= 9; x += 0.86) seats.push({ x: x + (k % 2) * 0.5, z: -8.95 - k * 1.3 })
const crowd = seats.filter((p) => hash(p.x * 3.1, p.z * 5.7) > 0.08)
const banner = (main: string, high: string, low: string) => () => {
  const s = sprite(22, 44)
  const [line, gold, a, b, c] = ['#0e1124', '#eab54c', main, high, low].map(s.ink)
  line(0, 0, 22, 4)
  gold(1, 1, 20, 2)
  for (let y = 4; y < 42; y++) {
    const cut = y > 33 ? y - 33 : 0
    for (let x = 1; x < 21; x++) if (Math.abs(x - 10.5) >= cut - 0.5) (x < 3 ? b : x > 17 ? c : a)(x, y)
  }
  // 몬스터볼 무늬
  for (let y = -6; y <= 6; y++)
    for (let x = -6; x <= 6; x++) {
      const r = Math.hypot(x, y)
      if (r > 6.4) continue
      s.ink(r > 5.3 || Math.abs(y) < 1 ? '#0e1124' : y < 0 ? high : '#f4efe4')(11 + x, 17 + y)
      if (r < 2.4) s.ink(r < 1.5 ? '#f4efe4' : '#0e1124')(11 + x, 17 + y)
    }
  return s
}

const stadium: GameMap = {
  sky: '#0f1226',
  ground: stadiumGround,
  line: '#8fe6ff',
  props: [
    { art: brazier(['#151a33', '#8a5a24', '#c98a34', '#ffe59a'], ['#2f6fd0', '#4ca8f0', '#a0e4ff', '#ffffff']), at: CORNERS },
    ...FANS.map((f, i) => ({ art: fan(f, i % 3 === 0), at: crowd.filter((p) => Math.floor(hash(p.x, p.z) * FANS.length) === i) })),
    { art: banner('#c23a3c', '#e4604e', '#8a2430'), at: [{ x: -5.6, z: -8.1 }, { x: 5.6, z: -8.1 }] },
    { art: banner('#3a68b8', '#5a90dc', '#26407c'), at: [{ x: -9.6, z: 9.9 }, { x: 9.6, z: 9.9 }] },
  ],
}

// ── 2. 바다 위 경기장 ──────────────────────────────────

const seaDeck = deck({
  field: terrain({
    inner: pal('#d2b07c', '#dfc08c', '#e8cc9a', '#f0d8aa'), outer: pal('#4c9a94', '#62b0a4', '#7cc4b2', '#9cd8c2'), spread: -0.02,
    rock: pal('#94866e', '#b4a88e', '#c2b69a', '#d2c8ae'), rocks: [[-4.2, -3.2, 2.6, 1.7], [4.4, -1.8, 1.9, 1.5], [-3.6, 3.2, 2.3, 1.8], [3.9, 3.8, 2.7, 1.6], [0.6, 0.6, 1.4, 1]],
  }),
  top: pal('#b9a78c', '#c9b799', '#d6c6a8', '#e6d8bc'), seam: rgb('#9c8a72'), size: [24, 12],
  trim: pal('#7c8c94', '#c4ced0', '#e4e9e4', '#ffffff'), wall: pal('#4c5a68', '#74838c', '#97a4a6', '#c4ccc6'),
})
/** 모래밭 안쪽이 양수 */
const beach = (wx: number, wz: number) => {
  const n = (noise(wx * 0.45 + 7, wz * 0.45) - 0.5) * 2.6
  return Math.max(-wz - 9.6 - Math.max(0, wx) * 0.22, -wx - 11.2 - wz * 0.28) + n
}
function seaGround(): Sprite {
  const water = pal('#1f6f9c', '#2684ac', '#2f9cbc', '#48b8c8', '#74d2d2', '#a4e6da')
  const sand = pal('#d9b77c', '#e8cb92', '#f3dcaa', '#fbeac2')
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const top = seaDeck(x, y, wx, wz)
    if (top) return top
    const d = fromDeck(wx, wz, DECK.wall)
    // 모래밭과 이어지는 나무다리
    if (Math.abs(wx) < 1.5 && wz < DECK.z0) {
      const [e, p] = [Math.abs(wx) > 1.32, y % 8]
      return e ? rgb(p < 4 ? '#7a4e34' : '#8f6040') : p === 0 ? rgb('#6e452f') : p === 1 ? rgb('#d8a672') : hash(x >> 3, y >> 3) > 0.7 ? rgb('#b57f52') : rgb('#c48e5e')
    }
    const b = beach(wx, wz)
    if (b > 0) {
      if (b < 0.35) return rgb('#cfa870')
      const speck = hash(x, y)
      return speck > 0.985 ? sand[0] : ramp(sand, 0.35 + b * 0.16 + noise(wx * 1.4, wz * 1.4) * 0.35, x, y, 0.6)
    }
    const shore = Math.min(-b, Math.max(0, d) * 1.6)
    const wob = noise(wx * 1.8, wz * 1.8) * 0.22
    if (-b < 0.14 + wob || (d > 0 && d < 0.1 + wob * 0.8)) return rgb('#f2fbf6')
    if (Math.abs(-b - 0.75 - wob * 2) < 0.06) return rgb('#c6f0e6')
    let c = ramp(water, 0.92 - shore * 0.17 + (noise(wx * 0.5, wz * 0.5 + 20) - 0.5) * 0.35, x, y, 0.7)
    // 옆으로 누운 물결 도트
    const [cx, cy] = [Math.floor(x / 22 + (Math.floor(y / 9) % 2) / 2), Math.floor(y / 9)]
    const lx = (x + (cy % 2) * 11) % 22
    if (hash(cx, cy) > 0.45 && y % 9 === 4 && lx > 4 && lx < 4 + hash(cy, cx) * 13) c = times(c, 1.22).map((v) => Math.min(255, v)) as RGB
    return shadowed(c, fromDeck(wx, wz), wx, wz)
  })
  benchOn(s, ['#6e452f', '#8f6040', '#c48e5e', '#ecc48e', '#a8744a'])
  return s
}
function palm(): Sprite {
  const s = sprite(60, 66)
  const [line, dark, mid, high] = ['#4a3230', '#8a5a40', '#b37c52', '#dcaa72'].map(s.ink)
  for (let y = 22; y < 66; y++) {
    const cx = 27 + Math.round(Math.sin((y - 22) / 26) * 5)
    line(cx - 1, y, 8, 1)
    ;(y % 5 === 0 ? dark : mid)(cx, y, 6, 1)
    if (y % 5) high(cx + 1, y, 2, 1)
  }
  const leaf = ['#17544c', '#23765a', '#38985e', '#66bb62', '#a8dc72'].map(s.ink)
  for (const [ex, ey, bend] of [[-26, 14, -13], [-24, -4, -10], [-9, -17, -7], [13, -17, -7], [27, -3, -10], [28, 15, -13], [-13, 24, -5], [15, 24, -5]])
    for (let i = 0; i <= 44; i++) {
      const t = i / 44
      const [cx, cy] = [30 + ex * t, 22 + ey * t + bend * Math.sin(t * Math.PI)]
      const wide = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 4.6
      for (let k = -Math.ceil(wide); k <= wide; k++) leaf[k > wide - 1.4 ? 0 : k < -wide + 1.6 ? 4 : Math.abs(k) < 1 ? 1 : (i + k) % 4 === 0 ? 2 : 3](cx, cy + k)
    }
  blob(s, 27, 25, 3.5, 3.5, ['#4a3230', '#6b4434', '#8a5a40', '#b37c52', '#dcaa72'])
  blob(s, 34, 26, 3.5, 3.5, ['#4a3230', '#6b4434', '#8a5a40', '#b37c52', '#dcaa72'])
  return s
}
const ROCK = ['#3c4a5a', '#5a6a78', '#7c8c94', '#a4b0ae', '#d4dad0']
function seaRock(): Sprite {
  const s = sprite(44, 32)
  const tones = ROCK.map(s.ink)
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
    s.ink('#f2fbf6')(x, y, 1, 2)
    if (hash(x >> 1, 8) > 0.4) s.ink('#a4e6da')(x, y + 2)
  }
  return s
}
function parasol(): Sprite {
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
const sea: GameMap = {
  sky: '#1f6f9c',
  ground: seaGround,
  line: '#fffbe0',
  props: [
    { art: brazier(['#4c5a68', '#97a4a6', '#c4ced0', '#ffffff'], ['#e0702c', '#f8a83c', '#ffdc70', '#fffbe0']), at: CORNERS },
    { art: palm, at: [{ x: -12.4, z: -9.8 }, { x: -9.2, z: -11.4 }, { x: -13.6, z: 1.2 }, { x: -12.6, z: 6.6 }, { x: 5.5, z: -13 }, { x: -5, z: -13 }, { x: -16, z: -4 }, { x: -17, z: 8 }] },
    { art: seaRock, at: [{ x: 11.4, z: 4.6 }, { x: 13.6, z: 8.2 }, { x: 10.7, z: -6.8 }, { x: 14.6, z: -4 }, { x: -10.6, z: 9.8 }, { x: 17, z: 2 }] },
    { art: parasol, at: [{ x: -11.4, z: 3.6 }, { x: -4.6, z: -11 }] },
  ],
}

// ── 3. 숲속 유적 ──────────────────────────────────────

const MOSS = pal('#2f5a44', '#417450', '#588c56', '#7aa862')
const ruinDeck = deck({
  field: terrain({
    inner: pal('#80704c', '#907e56', '#9e8b60', '#ac996c'), outer: pal('#47703f', '#578448', '#699652', '#80aa60'), spread: 0.06,
    rock: pal('#5a6050', '#858a72', '#949880', '#a6a98e'), rocks: [[-4, -3.4, 2.7, 1.6], [4.3, -2.6, 2, 1.8], [-4.1, 2.8, 2.4, 2], [4.2, 3.4, 2.6, 1.7], [0.4, -0.2, 1.5, 1]],
  }),
  top: pal('#6a706c', '#787e76', '#868b80', '#9a9e8e'), seam: rgb('#4c5452'), size: [28, 14],
  trim: pal('#4c5452', '#868c80', '#a6aa98', '#c8cab2'), wall: pal('#25332f', '#3c4a44', '#525f56', '#72806c'),
  over: (x, y, wx, wz, d) => {
    const n = noise(wx * 1.1 + 3, wz * 1.1) + noise(wx * 3, wz * 3) * 0.4 + clamp(d + 1.3) * 0.45
    return n > 1.12 ? ramp(MOSS, (n - 1.05) * 2.4, x, y) : null
  },
})
const POOLS = [[-11.5, 5.4, 2.6], [12.2, 6.2, 3], [11.6, -5.4, 2.2], [-11, -6.4, 2.4], [0, -11, 2.6]]
function ruinGround(): Sprite {
  const soil = pal('#122a2c', '#173634', '#1f463c', '#2a5844', '#3a6e4c', '#548a56', '#7eac64')
  const pond = pal('#14404e', '#1c5662', '#2a7078', '#4c9a94')
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const top = ruinDeck(x, y, wx, wz)
    if (top) return top
    const d = fromDeck(wx, wz)
    // 나뭇잎 사이로 드는 빛
    const sun = Math.max(...POOLS.map(([a, b, r]) => 1 - Math.hypot(wx - a, (wz - b) * 1.25) / r), 0)
    const w = Math.hypot((wx - 13.4) * 0.8, wz - 1) + (noise(wx * 0.8, wz * 0.8) - 0.5) * 1.6
    if (w < 2.5) {
      if (w > 2.32) return rgb('#8aa072')
      const wave = y % 10 === 3 && hash(Math.floor(x / 14), Math.floor(y / 10)) > 0.5 && x % 14 > 3
      return wave ? pond[3] : ramp(pond, w / 3.4, x, y)
    }
    // 부서진 돌길
    const path = Math.abs(wx + Math.sin(wz * 0.6) * 0.5) < 1.7 && wz < DECK.z0
    const b = slab(x, y, 20, 14)
    if (path && b.id > 0.22 && !b.seam) return shadowed(times(rgb(b.lit ? '#a6aa98' : b.low ? '#5a645e' : '#7e867a'), 0.75 + sun * 0.35), d, wx, wz)
    const n = noise(wx * 0.6, wz * 0.6 + 50) * 0.4 + noise(wx * 2.2, wz * 2.2) * 0.22
    let v = 0.14 + n * 0.5 + sun * 0.55 - clamp(d / 14) * 0.25
    // 풀잎
    const [gx, gy] = [Math.floor(x / 8), Math.floor(y / 8)]
    const [ox, oy] = [Math.floor(hash(gx, gy) * 5), Math.floor(hash(gy, gx) * 5)]
    const [bx, by] = [x - gx * 8 - ox, y - gy * 8 - oy]
    if (hash(gx + 9, gy) > 0.45 && by >= 0 && by < 3 && (bx === 0 || bx === 2 || (bx === 1 && by === 2))) v += 0.17
    return shadowed(ramp(soil, v, x, y, 0.8), d, wx, wz)
  })
  benchOn(s, ['#2c3a36', '#4c5a52', '#7c8678', '#b4b89c', '#667064'])
  return s
}
const STONE = ['#33413e', '#56625a', '#7a8476', '#a0a690', '#ccceb0']
const pillar = (high: number) => () => {
  const s = sprite(26, high + 14)
  const [line, low, mid, lit, top] = STONE.map(s.ink)
  const base = high + 14
  line(0, base - 10, 26, 10)
  mid(1, base - 9, 24, 8)
  lit(1, base - 9, 24, 2)
  low(18, base - 7, 7, 6)
  for (let x = 4; x < 22; x++) {
    // 위쪽은 부서져 들쭉날쭉하다.
    const y0 = 4 + Math.floor(hash(x >> 2, high) * 9)
    line(x, y0, 1, base - 10 - y0)
    if (x > 4 && x < 21) (x < 8 ? lit : x > 16 ? low : x % 4 === 0 ? low : mid)(x, y0 + 1, 1, base - 11 - y0)
    if (x > 4 && x < 21) top(x, y0 + 1, 1, 2)
  }
  for (let y = 18; y < base - 12; y += 13) line(5, y, 16, 1)
  const moss = ['#2f5a44', '#588c56', '#8cb868'].map(s.ink)
  for (let i = 0; i < 70; i++) {
    const [x, y] = [5 + Math.floor(hash(i, high) * 15), Math.floor(hash(high, i) ** 1.7 * (base - 14)) + 10]
    moss[i % 3](x, y, 2, 1)
  }
  for (let x = 1; x < 25; x++) moss[x % 3](x, base - 10, 1, 1 + Math.floor(hash(x, 3) * 5))
  return s
}
function fern(): Sprite {
  const s = sprite(28, 18)
  const tones = ['#173c38', '#2a6448', '#4c8c54', '#86b868'].map(s.ink)
  for (const [ex, ey] of [[-13, -4], [-10, -11], [-4, -15], [4, -15], [10, -11], [13, -4]])
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      const [x, y] = [14 + ex * t, 16 + ey * Math.sin(t * 1.9)]
      const w = (1 - t) * 2.4
      tones[0](x, y + w, 1, 1)
      tones[2](x, y - w * 0.4, 1, 2)
      if (i % 3 === 0) tones[3](x, y - w, 1, 1)
      if (i % 3 === 1) tones[1](x, y + 1, 1, 2)
    }
  return s
}
function mushrooms(): Sprite {
  const s = sprite(20, 16)
  for (const [x, y, r] of [[6, 5, 5.5], [15, 9, 4]]) {
    s.ink('#3c4a5a')(x - 2, y, 4, 16 - y)
    s.ink('#d8ecd8')(x - 1, y, 2, 15 - y)
    blob(s, x, y, r, r * 0.75, ['#1f5a70', '#2c8c9c', '#4cc0c0', '#8ce8d8', '#e0fff0'])
  }
  return s
}
const woods: Place[] = []
for (let z = -21; z <= 14; z += 2)
  for (let x = -24; x <= 24; x += 2.3) {
    const [px, pz] = [x + (hash(x, z) - 0.5) * 1.2, z + (hash(z, x) - 0.5) * 0.8]
    const edge = Math.max(Math.abs(px) - 13.4, -pz - 10.6)
    if (edge > 0 && !(Math.abs(px) < 2.6) && Math.hypot(px - 13.4, pz - 1) > 4) woods.push({ x: px, z: pz })
  }
const ruins: GameMap = {
  sky: '#122a2c',
  ground: ruinGround,
  line: '#8ff0dc',
  props: [
    { art: brazier(['#25332f', '#525f56', '#868c80', '#c8cab2'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: () => tint(treeSprite(), '#7ca8a4'), at: woods },
    { art: pillar(58), at: [{ x: -9.6, z: -7.4 }, { x: 9.6, z: -7.4 }, { x: 3.4, z: -10.4 }] },
    { art: pillar(34), at: [{ x: -10.6, z: 1.2 }, { x: 10.2, z: 8.2 }, { x: -3.4, z: -10.4 }] },
    { art: pillar(16), at: [{ x: -10.2, z: 7.6 }, { x: 10.4, z: -3.4 }] },
    { art: fern, at: [{ x: -11.8, z: 8.6 }, { x: -12.4, z: 3.4 }, { x: 11.8, z: 8.9 }, { x: 11.2, z: 5 }, { x: -11.4, z: -4.6 }, { x: 12.6, z: -5.6 }, { x: -6, z: -9 }, { x: 6.4, z: -9.2 }] },
    { art: mushrooms, at: [{ x: -11.4, z: 2.2 }, { x: 11.2, z: 6.8 }, { x: -9.8, z: 9.4 }, { x: -8, z: -8.8 }, { x: 11.6, z: -2.6 }] },
  ],
}

// ── 1번 도로 (기본 맵) ─────────────────────────────────

const TURF = pal('#2f6144', '#3c7648', '#4c8a50', '#61a05a', '#7ab568', '#98ca7c')
const DIRT = pal('#a98458', '#bd9766', '#cca674', '#d9b684', '#e6c899')
const [LAWN, SPROUT, SOIL] = [TURF.slice(1), TURF.slice(2), DIRT.slice(1)]
/** 뛰어내리는 턱. 왼쪽 끝, 오른쪽 끝, z */
const LEDGES = [[-15, -9.6, 3.1], [9.4, 17, 7.4], [-17, -3.4, -9.3], [3.4, 19, -9.3]]
/** 키 큰 풀숲. 왼쪽, 위, 오른쪽, 아래. 풀 한 포기가 한 칸이라 정수로 적는다. */
const WEEDS = [[-14, 5, -10, 9], [10, -2, 14, 4], [-14, -7, -10, -2], [4, -14, 10, -11], [-12, -14, -5, -11]]
/** 흙길 안쪽이 양수 */
const onRoad = (wx: number, wz: number) => {
  const box = (x: number, z: number, hx: number, hz: number, round: number) => {
    const [a, b] = [Math.abs(wx - x) - hx + round, Math.abs(wz - z) - hz + round]
    return round - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0)
  }
  const bend = Math.sin(wz * 0.32 + 2.6) * 1.4
  return Math.max(
    box(0, 0.1, 8.6, 8.9, 2.2),
    wz < -7 ? 2.3 - Math.abs(wx - bend - 0.4) : -9,
    // 왼쪽과 오른쪽으로 빠지는 샛길
    wx < -7 ? 1.25 - Math.abs(wz - 1.1 - Math.sin(wx * 0.5) * 0.3) : -9,
    wx > 7 ? 1.25 - Math.abs(wz + 4.6 - Math.sin(wx * 0.45) * 0.4) : -9,
  )
}
function roadGround(): Sprite {
  const cliff = pal('#5c4433', '#7d5c40', '#9c7650', '#ba9464')
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const fine = noise(wx * 2.4 + 30, wz * 2.4) * 0.5 + noise(wx * 0.6, wz * 0.6 + 9) * 0.5
    // 멀어질수록 어두워 가운데가 먼저 보인다.
    const away = clamp((Math.max(Math.abs(wx) - 9, -wz - 8.5) - 0.5) / 9)
    for (const [a, b, z] of LEDGES) {
      if (wx < a || wx > b || wz < z - 0.14 || wz > z + 1.11) continue
      const t = wz - z - (hash(x >> 2, z) > 0.6 ? 0.06 : 0)
      if (t < -0.14 || t > 1.05) continue
      const tip = Math.min(wx - a, b - wx)
      if (tip < 0.3 && t > 0.5 + tip) continue
      if (t < 0) return TURF[5]
      if (t < 0.12) return TURF[1]
      if (t < 0.72) return cliff[t < 0.2 ? 3 : (x + Math.floor(hash(x >> 3, z) * 5)) % 8 === 0 ? 0 : t > 0.6 ? 1 : 2]
      return times(ramp(TURF, 0.3 + fine * 0.2, x, y), 0.72)
    }
    const d = onRoad(wx, wz) + (noise(wx * 1.3, wz * 1.3) - 0.5) * 0.9 + (noise(wx * 4, wz * 4) - 0.5) * 0.22
    if (d > 0) {
      // 풀이 길보다 조금 높다. 가장자리에 그늘이 진다.
      if (d < 0.1) return DIRT[0]
      const above = onRoad(wx - 0.18, wz - 0.3) + (noise((wx - 0.18) * 1.3, (wz - 0.3) * 1.3) - 0.5) * 0.9
      if (above < 0) return DIRT[1]
      // 북쪽 길에 난 수레 자국
      const rut = wz < -7.6 && Math.abs(Math.abs(wx - Math.sin(wz * 0.32 + 2.6) * 1.4 - 0.4) - 1.15) < 0.17 && noise(wx * 0.9, wz * 0.9 + 70) > 0.4
      const worn = clamp(d / 4) * 0.22
      // 길 가운데에 돋은 풀
      const tuft = noise(wx * 0.75 + 60, wz * 0.75) + noise(wx * 3.2, wz * 3.2) * 0.22
      if (tuft > 0.98) return ramp(SPROUT, 0.2 + fine * 0.6, x, y, 0.6)
      if (tuft > 0.955) return DIRT[1]
      // 자갈: 두 도트짜리 돌과 그림자
      const [gx, gy] = [Math.floor(x / 9), Math.floor(y / 9)]
      if (hash(gx + 3, gy) > 0.86) {
        const [bx, by] = [x - gx * 9 - Math.floor(hash(gx, gy) * 5), y - gy * 9 - Math.floor(hash(gy, gx) * 5)]
        if (bx >= 0 && bx < 3 && by >= 0 && by < 3) return by === 2 ? DIRT[0] : bx + by === 0 ? rgb('#f4e4c4') : rgb('#c8b498')
      }
      return ramp(SOIL, 0.16 + fine * 0.55 + worn - (rut ? 0.3 : 0), x, y, 0.6)
    }
    if (d > -0.09) return TURF[0]
    if (d > -0.2) return TURF[4]
    const weed = WEEDS.some(([a, b, c, e]) => wx > a && wx < c && wz > b && wz < e)
    if (weed) return TURF[0]
    const [gx, gy] = [Math.floor(x / 8), Math.floor(y / 8)]
    const [bx, by] = [x - gx * 8 - Math.floor(hash(gx, gy) * 5), y - gy * 8 - Math.floor(hash(gy, gx) * 5)]
    const blade = hash(gx + 9, gy) > 0.5 && by >= 0 && by < 3 && (bx === 0 || bx === 2 || (bx === 1 && by === 2))
    return times(ramp(LAWN, 0.2 + fine * 0.42 + (blade ? 0.25 : 0), x, y, 0.6), 1 - away * 0.3)
  })
  benchOn(s, ['#6e5038', '#94704a', '#b48c5c', '#dcb882', '#a27c50'])
  // 세워 둔 것들의 그림자. 해는 왼쪽 위에 있다.
  s.ctx.fillStyle = 'rgba(20, 44, 52, 0.32)'
  const shade = (p: Place, w: number, h: number) => {
    for (let y = -h; y <= h; y++) {
      const half = Math.round(Math.sqrt(1 - (y / (h + 0.5)) ** 2) * w)
      s.ctx.fillRect(Math.round((p.x - MAP.x0) * PX) - half + 4, Math.round((p.z - MAP.z0) * PX) + y - 1, half * 2, 1)
    }
  }
  for (const t of PINES) shade(t, 15, 5)
  for (const f of RAILS) shade(f, 8, 2)
  for (const g of BOARDS) shade(g, 8, 3)
  return s
}
const PINES: Place[] = []
// 나무는 두 칸 간격으로 줄을 맞춘다. 길, 풀숲, 턱 자리는 비운다.
for (let z = -26; z <= 14; z += 2)
  for (let x = -25; x <= 25; x += 2.1) {
    const outside = Math.abs(x) > 14.5 || z < -14 || (Math.abs(x) > 11.4 && z > 10)
    const clear = onRoad(x, z) < -1.5 && onRoad(x, z - 1.4) < -1
    const ledge = LEDGES.some(([a, b, lz]) => x > a - 1 && x < b + 1 && Math.abs(z - lz - 0.4) < 1.5)
    if (outside && clear && !ledge) PINES.push({ x, z })
  }
PINES.push({ x: -12.4, z: -0.9 }, { x: 11.2, z: -7 }, { x: 13.3, z: -7 })
const RAILS: Place[] = [
  ...Array.from({ length: 5 }, (_, i) => ({ x: -8.4 + i, z: -9.55 })),
  ...Array.from({ length: 5 }, (_, i) => ({ x: 4.4 + i, z: -9.55 })),
  ...Array.from({ length: 4 }, (_, i) => ({ x: 10.2 + i, z: 5.6 })),
]
const BOARDS: Place[] = [{ x: -9.9, z: 2.7 }, { x: 3.6, z: -9.2 }]
const BLADES: Place[] = WEEDS.flatMap(([a, b, c, e]) =>
  Array.from({ length: (c - a) * (e - b) }, (_, i) => ({ x: a + 0.5 + (i % (c - a)), z: b + 1 + Math.floor(i / (c - a)) })),
)
const blossom = (petal: string, low: string) => () => {
  const s = sprite(20, 14)
  for (const [x, y] of [[1, 1], [11, 3], [6, 7]]) stamp(s, ['.PP.PP.', '.PPYPP.', '..LYL..', '.PL.LP.', '...G...', '..GG...'], { P: petal, L: low, Y: '#f8d860', G: '#2f6144' }, x, y)
  return s
}
const road: GameMap = {
  sky: '#2f6144',
  ground: roadGround,
  line: '#fffbe6',
  props: [
    { art: treeSprite, at: PINES },
    { art: tallGrassSprite, at: BLADES },
    { art: fenceSprite, at: RAILS },
    { art: signSprite, at: BOARDS },
    { art: blossom('#f07868', '#c04c50'), at: [{ x: -11.6, z: 9.6 }, { x: 10.4, z: 6.7 }, { x: -10.4, z: -8 }, { x: 12.8, z: 6.8 }] },
    { art: blossom('#fbf6ea', '#c8c4cc'), at: [{ x: -9.9, z: 9.5 }, { x: 11.8, z: 9.4 }, { x: 10.2, z: -6.9 }, { x: -10.6, z: -0.7 }] },
  ],
}

export const MAPS: Record<string, GameMap> = { road, stadium, sea, ruins }
/** 배치할 때 내 쪽에 뜨는 육각 테두리 */
export const hexesOf = (m: GameMap) => hexLines(rgb(m.line))
