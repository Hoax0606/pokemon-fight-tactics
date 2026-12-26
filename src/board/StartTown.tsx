import { useEffect, useRef } from 'react'
import { UNITS, unitDef } from '../data/units'
import { LEAF, type Ramp, TUFT, crown, hash, ramp, tone } from './plants'
import { SHEET_URLS, dirOf, frameAt, sheetOf } from './sheets'
import { step, stray } from './wander'

/**
 * 처음 화면의 도트 마을. 화면을 640×360 도트로 보고 창에 맞게 키운다.
 * 좌표 (0, 0)은 그 640×360 화면의 왼쪽 위다. 마을은 가운데 가로 80% · 세로 65% 쯤(x 64~576 · y 66~296)의 빈터에 모여 있고 둘레는 숲이다.
 * 로고, 친구 창, 플레이 단추는 숲 위에 놓인다. 친구 창과 겹치지 않게 빨간 지붕 집은 x 482 를 넘지 않는다.
 */
const [W, H, OX, OY] = [1384, 800, 372, 200]
const GRASS = ramp('62b052', '6cb958', '78c462', '84ce6c')
const STONE = ramp('565468', '7c7a8c', 'a3a1ac', 'c6c4c8', 'e4e2de')
const WATER = ramp('2a5aa0', '3474bc', '4592d2', '66b4e4', 'a6e0f2')
const WALL = ramp('8a6a58', 'c4a588', 'e6d2b0', 'f6ead0', 'fffaea')
const WOOD = ramp('4a2c28', '74463a', '9c6644', 'c08a58', 'dcb07c')
const TEAL = ramp('1e4058', '2a647c', '38889c', '54aeb8', '8cd8d4')
const CORAL = ramp('6a2c34', '9c4440', 'c8644c', 'e68c60', 'f8bc88')
const SLATE = ramp('2e3050', '464a78', '6066a0', '868cc4', 'b8c0e4')
const SOIL = ramp('56382e', '7a5240', '966a50')
const GLASS = ramp('3c5c8c', '5c90c0', '98cce8', 'e0f6fa')
const [PINK, GOLD, WHITE] = [ramp('b04870', 'f088a8', 'ffc8d4'), ramp('b87430', 'f4c04c', 'fff0a0'), ramp('8c94b8', 'e8ecf8', 'ffffff')]

const noise = (x: number, y: number) => {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = (x - i) * (x - i) * (3 - 2 * (x - i))
  const v = (y - j) * (y - j) * (3 - 2 * (y - j))
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u
  return top * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

type Point = readonly [x: number, y: number]
/** 위쪽 풀숲 어귀(GATE)에서 같은 거리에 두 줄로 세운다. 왼쪽은 집·꽃밭·연못, 오른쪽은 집의 중심.
 * 연구소와 울타리(LAB)는 친구 창 아래라 더 넓게 쓰고, 왼쪽 끝을 빨간 지붕 집에 맞춘다. */
const [LEFT, GATE, RIGHT, LAB] = [164, 296, 428, 446]
/** 네모난 연못. 1 보다 작으면 물 */
const waterAt = (x: number, y: number) => Math.max(Math.abs(x - LEFT) / 52, Math.abs(y - 256) / 34)
/** 숲으로 나가는 위쪽 어귀. 첫 번째 나무 줄을 지나야 키 큰 풀이 시작되고, 양옆은 나무 뒤로 들어간다. */
const inWild = (x: number, y: number) => Math.abs(x - GATE) < 84 && y + noise(x / 9, 8) * 12 < 40
/** 꽃밭: x, y, 폭, 꽃 줄 수 */
const BEDS = [[LEFT - 60, 160, 120, 5]] as const

/** 바람에 휘는 것들의 그림판. 가로는 휜 정도, 세로는 나무 네 가지와 풀 한 가지다. */
const [CELL_W, CELL_H, BENDS, STEPS] = [64, 56, 3, 12]
const GRASS_KIND = 4
const FOOT = (kind: number) => (kind === GRASS_KIND ? [2, 8] : [30, 55])
function drawPlants() {
  const canvas = document.createElement('canvas')
  canvas.width = CELL_W * (STEPS + 1)
  canvas.height = CELL_H * (GRASS_KIND + 1)
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(canvas.width, canvas.height)
  const buf = new Uint32Array(image.data.buffer)
  for (let kind = 0; kind <= GRASS_KIND; kind++) {
    const [fx, fy] = FOOT(kind)
    const [dots, low, tall] = kind === GRASS_KIND ? [TUFT, 0, 8] : [crown(kind), 7, 47]
    for (let step = 0; step <= STEPS; step++)
      for (const [x, y, c] of dots) {
        // 위로 갈수록 많이 휜다. 줄마다 다른 때에 한 도트씩 옮겨 가서 부드럽게 보인다.
        const lean = Math.round(((step * BENDS) / STEPS) * (Math.max(0, -y - low) / tall) ** 1.4)
        buf[(kind * CELL_H + Math.round(y) + fy) * canvas.width + step * CELL_W + Math.round(x) + lean + fx] = c
      }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

function drawTown() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(W, H)
  const buf = new Uint32Array(image.data.buffer)
  const put = (x: number, y: number, c: number) => {
    const [i, j] = [Math.round(x) + OX, Math.round(y) + OY]
    if (i >= 0 && j >= 0 && i < W && j < H) buf[j * W + i] = c
  }
  const box = (x: number, y: number, w: number, h: number, c: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c)
  }
  /** 바닥을 한 단계 어둡게 눌러 그림자를 만든다. */
  const shade = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) {
        if ((x / rx) ** 2 + (y / ry) ** 2 > 1) continue
        const i = Math.round(cx + x) + OX
        if (i < 0 || i >= W) continue
        const k = (Math.round(cy + y) + OY) * W + i
        const c = buf[k]
        if (c) buf[k] = (0xff000000 | (((c >> 16) & 255) * 0.86) << 16 | (((c >> 8) & 255) * 0.74) << 8 | (c & 255) * 0.66) >>> 0
      }
  }

  // ── 바닥 ──
  for (let y = -OY; y < H - OY; y++)
    for (let x = -OX; x < W - OX; x++) {
      const water = waterAt(x, y)
      // 깎은 잔디: 기계가 오간 줄이 번갈아 밝고 어둡고, 짧은 잎 끝만 드문드문 보인다.
      const light = Math.floor((x + 12 + (hash(7, y >> 1) > 0.5 ? 1 : 0)) / 24) & 1
      const blade = hash(x, y >> 1)
      let c = GRASS[blade > 0.955 ? light + 2 : blade < 0.045 ? light : light + 1]
      if (inWild(x, y)) c = LEAF[hash(x >> 1, y >> 1) > 0.7 ? 2 : 1]
      if (water < 1) c = tone(WATER, water > 0.88 ? 0.95 : water > 0.74 ? 0.7 : 0.2 + water * 0.3 + noise(x / 14, y / 5) * 0.22)
      put(x, y, c)
    }
  // 물가의 돌
  const banks: Point[] = Array.from({ length: 28 }, (_, k) => [LEFT - 58 + (k % 14) * 9, k < 14 ? 219 : 292])
  for (let y = 228; y < 290; y += 9) banks.push([LEFT - 58, y], [LEFT + 59, y + 3])
  banks.forEach(([cx, cy], k) => {
    const r = 5 + hash(k, 5) * 1.6
    for (let y = -r; y <= r; y++)
      for (let x = -r - 2; x <= r + 2; x++) {
        const d = Math.hypot(x / (r + 1), y / (r * 0.8))
        if (d < 1) put(cx + x, cy + y, tone(STONE, d > 0.82 ? 0.1 : 0.62 - (x * 0.35 + y) / r / 2.6))
      }
  })

  // ── 서 있는 것 ──
  /** 바람에 휘므로 여기서 그리지 않고 자리만 모아 둔다. 뒤에 있는 것부터 */
  const plants: [x: number, y: number, kind: number][] = []
  const tree = (cx: number, by: number) => {
    shade(cx + 5, by, 20, 7)
    for (let y = -14; y <= 0; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) < 3.6 + (y > -3 ? 1 : 0)) put(cx + x, by + y, tone(WOOD, Math.abs(x) > 3 ? 0 : 0.55 - x * 0.09))
    plants.push([cx, by, Math.floor(hash(cx, by) * 4)])
  }
  const bloom = (x: number, y: number, c: Ramp) => {
    for (const [i, j] of [[0, 3], [0, 4], [-1, 5], [1, 4], [2, 3]]) put(x + i, y + j, LEAF[2])
    for (const [i, j] of [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2], [0, -1], [-1, 0], [1, 0], [0, 1]]) put(x + i, y + j, j > 0 ? c[0] : j < -1 ? c[2] : c[1])
    put(x, y, c === GOLD ? WOOD[2] : GOLD[2])
  }
  const fence = (x0: number, y: number, n: number) => {
    shade(x0 + n * 4 + 2, y, n * 4 + 3, 2)
    for (const j of [-9, -5]) {
      box(x0, y + j, n * 8, 2, WALL[3])
      box(x0, y + j + 2, n * 8, 1, WALL[1])
    }
    for (let i = 0; i < n; i++) {
      box(x0 + i * 8 + 1, y - 12, 5, 13, WALL[0])
      box(x0 + i * 8 + 2, y - 13, 3, 13, WALL[4])
      box(x0 + i * 8 + 4, y - 12, 1, 12, WALL[2])
    }
  }
  const bed = (x0: number, y0: number, w: number, rows: number) => {
    const h = rows * 8 + 3
    fence(x0, y0 - 2, Math.floor(w / 8))
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const corner = Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y)
        if (corner > 2) put(x0 + x, y0 + y, corner < 5 || y > h - 3 ? SOIL[0] : SOIL[hash(x >> 1, y) > 0.8 ? 2 : 1])
      }
    for (let r = 0; r < rows; r++) for (let i = 0; i * 11 + 8 < w - 4; i++) bloom(x0 + 7 + i * 11 + (r % 2) * 3, y0 + 3 + r * 8, [PINK, WHITE, GOLD][(i + r) % 3])
  }
  const house = (cx: number, by: number, w: number, h: number, roof: Ramp, doorX: number, windows: readonly number[]) => {
    const [x0, top] = [cx - w / 2, by - h]
    shade(cx + 12, by - 6, w / 2 + 4, 12)
    // 벽
    for (let y = by - 34; y <= by; y++)
      for (let x = x0 + 9; x < x0 + w - 9; x++) {
        const side = Math.min(x - x0 - 9, x0 + w - 10 - x)
        const beam = side < 4 || Math.abs(y - by + 15) < 1.5
        const base = y > by - 6
        const c = side === 0 || y === by ? WOOD[0] : base ? tone(STONE, (x + ((y >> 1) % 2) * 4) % 9 === 0 ? 0.25 : 0.62) : beam ? WOOD[side === 3 ? 1 : 2] : tone(WALL, y < by - 24 ? 0.35 : hash(x >> 2, y >> 1) > 0.93 ? 0.55 : 0.72)
        put(x, y, c)
      }
    for (const wx of windows.map((d) => doorX + d)) {
      box(wx - 9, by - 24, 18, 15, WOOD[0])
      box(wx - 8, by - 23, 16, 13, WALL[4])
      for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) put(wx - 6 + i, by - 21 + j, tone(GLASS, (i + j) % 11 < 3 ? 0.9 : 0.25 + (8 - j) * 0.05))
      box(wx - 9, by - 10, 18, 4, WOOD[1])
      for (let i = -6; i <= 6; i += 4) box(wx + i, by - 12, 2, 2, (i & 4 ? PINK : GOLD)[1])
    }
    for (let y = 0; y < 27; y++)
      for (let x = -9; x <= 9; x++) {
        const round = Math.hypot(x, Math.min(0, y - 9))
        if (round > 9.4) continue
        put(doorX + x, by - 26 + y, round > 8 || Math.abs(x) === 9 ? WOOD[0] : Math.abs(x) > 6 || round > 6.6 ? WOOD[4] : x % 4 === 0 ? WOOD[1] : WOOD[3])
      }
    box(doorX + 3, by - 12, 2, 2, GOLD[2])
    box(doorX - 12, by, 24, 5, STONE[0])
    box(doorX - 11, by, 22, 3, STONE[4])
    // 지붕
    for (let y = top; y <= by - 27; y++) {
      const t = (y - top) / (h - 27)
      const inset = Math.round(15 * (1 - t) ** 1.4)
      for (let x = x0 + inset; x < x0 + w - inset; x++) {
        const side = Math.min(x - x0 - inset, x0 + w - 1 - inset - x)
        const line = Math.floor((y - top) / 8)
        const [u, v] = [(((x - x0 + (line % 2) * 5) % 10) + 10) % 10, (y - top) % 8]
        const lip = v === 7 || (v === 6 && (u === 0 || u === 9)) || (u === 0 && v > 1)
        const light = 0.56 + (cx - x) * 0.0024 - v * 0.02 + (hash(Math.floor((x - x0 + (line % 2) * 5) / 10), line + cx) - 0.5) * 0.16 + (v < 2 ? 0.12 : 0) + (t < 0.09 ? 0.3 : 0)
        put(x, y, side === 0 || y === top || y === by - 27 ? roof[0] : y > by - 31 ? WALL[y === by - 28 ? 1 : 4] : tone(roof, lip ? 0.25 : light - (side < 4 && x > cx ? 0.2 : 0)))
      }
    }
  }
  const chimney = (hx: number, hy: number) => {
    box(hx - 7, hy, 14, 20, STONE[0])
    for (let y = 1; y < 19; y++) for (let x = -6; x < 6; x++) put(hx + x, hy + y, y < 4 ? STONE[4] : (y % 5 === 0 || (x + (Math.floor(y / 5) % 2) * 3 + 6) % 6 === 0) ? STONE[1] : STONE[x > 2 ? 2 : 3])
  }
  const sign = (x: number, y: number) => {
    shade(x + 3, y, 9, 3)
    box(x - 2, y - 8, 4, 9, WOOD[0])
    box(x - 1, y - 8, 2, 8, WOOD[3])
    box(x - 11, y - 20, 22, 13, WOOD[0])
    box(x - 10, y - 19, 20, 11, WOOD[3])
    box(x - 10, y - 19, 20, 1, WOOD[4])
    for (const [i, j, n] of [[-7, -16, 13], [-7, -13, 9]]) box(x + i, y + j, n, 1, WOOD[1])
  }
  /** 연구소 지붕 위의 천문대 돔. 가운데 틈으로 망원경이 나온다. */
  const dome = (cx: number, by: number) => {
    box(cx - 22, by - 1, 44, 6, STONE[0])
    box(cx - 21, by, 42, 3, STONE[4])
    for (let y = -20; y < 0; y++)
      for (let x = -20; x <= 20; x++) {
        const d = Math.hypot(x, y)
        if (d <= 20.3) put(cx + x, by + y, d > 19 ? STONE[0] : Math.abs(x - 5) < 4 ? (Math.abs(x - 5) === 3 ? STONE[0] : GLASS[y < -12 ? 2 : 0]) : tone(STONE, 0.72 - x * 0.016 - (y + 10) * 0.014))
      }
    for (let i = 0; i < 13; i++) box(cx + 4 + i, by - 11 - i, 4, 4, i > 10 ? GOLD[1] : i % 5 === 4 ? WOOD[1] : WOOD[3])
  }
  const things: [y: number, draw: () => unknown][] = [
    [134, () => (house(LEFT, 134, 108, 60, TEAL, LEFT + 22, [-50, -26]), chimney(LEFT - 26, 69))],
    [134, () => (house(RIGHT, 134, 108, 60, CORAL, RIGHT + 22, [-50, -26]), chimney(RIGHT - 26, 69))],
    [222, () => (house(LAB, 222, 140, 78, SLATE, LAB, [-48, -25, 25, 48]), dome(LAB, 177))],
    [208, () => sign(LEFT + 78, 208)],
    [254, () => (fence(LAB - 72, 254, 18), sign(LAB, 256))],
    ...BEDS.map(([x, y, w, rows]) => [y, () => bed(x, y, w, rows)] as [number, () => void]),
  ]
  for (let j = 0; j < 27; j++)
    for (let i = 0; i < 40; i++) {
      const [x, y] = [-OX + i * 36 + (j % 2) * 18, -OY + 40 + j * 28]
      // 마을은 네모난 빈터다. 옆 가장자리 줄은 아래에서 따로 반듯하게 심는다.
      const open = x > 16 && x < 624 && y > 66 && y < 342
      if (open || (Math.abs(x - GATE) < 50 && y < 76)) continue
      things.push([y, () => tree(x, y)])
    }
  for (let y = 92; y < 342; y += 28) for (const x of [36, 604]) things.push([y, () => tree(x, y)])
  for (let y = 69; y > -OY; y -= 7)
    for (let i = 0; i < 14; i++) {
      const [x, by] = [GATE - 81 + i * 12 + (y & 1) * 6 + Math.floor(hash(i, y) * 3), y + Math.floor(hash(y, i) * 4)]
      if (inWild(x + 6, by - 3)) things.push([by, () => plants.push([x, by, GRASS_KIND])])
    }
  for (let i = 0; i < 22; i++) things.push([272 + (i % 2) * 13, () => bloom(LAB - 65 + (i >> 1) * 13, 268 + (i % 2) * 13, [PINK, WHITE, GOLD][(i >> 1) % 3])])
  for (let i = 0; i < 90; i++) {
    const [x, y] = [Math.floor(hash(i, 71) * 490) + 75, Math.floor(hash(i, 72) * 214) + 76]
    const busy = inWild(x, y - 10) || waterAt(x, y) < 1.3 || BEDS.some(([bx, by, w, rows]) => x > bx - 8 && x < bx + w + 8 && y > by - 22 && y < by + rows * 8 + 10) || (Math.abs(x - LAB) < 84 && y > 136 && y < 316) || (y < 144 && (Math.abs(x - LEFT) < 66 || Math.abs(x - RIGHT) < 66))
    if (!busy && hash(i, 73) > 0.45) things.push([y, () => bloom(x, y, [PINK, GOLD, WHITE][i % 3])])
  }
  things.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw())
  ctx.putImageData(image, 0, 0)
  return { canvas, plants }
}

/** t 초에 그 자리가 휜 정도(도트). 바람 띠가 비스듬히 오른쪽으로 지나가고, 띠 안에서는 잎이 살랑거린다. */
const bendAt = (x: number, y: number, t: number) => {
  const along = (x + y * 0.4 + noise(y / 46, 5) * 60 - t * 95) / 620
  const gust = Math.floor(along)
  const swell = along - gust < 0.6 ? Math.sin(((along - gust) / 0.6) * Math.PI) ** 2 : 0
  const strength = swell * (0.55 + 0.45 * noise(y / 58, gust * 7))
  return strength * (2.1 + 0.6 * Math.sin(t * 4.2 - x * 0.05)) + 0.25 * (1 + Math.sin(t * 1.3 - x * 0.03 - y * 0.02))
}

/** 연못에 반짝이는 물결: x, y, 박자 */
const RIPPLES = Array.from({ length: 14 }, (_, i) => [Math.floor(hash(i, 3) * 84) + LEFT - 44, Math.floor(hash(i, 4) * 56) + 228, i % 4] as const)

/** 따라큐는 늘 나오고, 나머지는 이번 시즌에서 무작위로 뽑는다. */
function runners() {
  const others = UNITS.filter((u) => u.id !== 'mimikyu')
  const picked = [unitDef('mimikyu'), ...Array.from({ length: 5 }, () => others.splice(Math.floor(Math.random() * others.length), 1)[0])]
  return picked.map(({ id, dex }) => {
    const image = new Image()
    image.src = SHEET_URLS[dex[0]] ?? ''
    // 움직임을 시작하는 때가 겹치지 않게 저마다 다른 시각에서 센다.
    return { ...stray(), image, sheet: sheetOf(id, 1), dir: dirOf(0, 1), age: Math.random() * 9, cell: {} as ReturnType<typeof frameAt> }
  })
}

/** 게임을 하고 돌아올 때마다 다시 그리지 않게 남겨 둔다. */
let drawn: { town: ReturnType<typeof drawTown>; plants: HTMLCanvasElement } | undefined

export default function StartTown() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const { town, plants } = (drawn ??= { town: drawTown(), plants: drawPlants() })
    const team = runners()
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let [time, last, frame] = [0, 0, 0]
    const draw = () => {
      // 도트 하나의 크기(px). 창을 따라 부드럽게 커지되 3 에서 멈추고, 그보다 큰 창에는 숲을 더 보여 준다.
      // 아주 넓거나 긴 창에서만 그려 둔 마을이 모자라지 않게 더 키운다.
      const fit = Math.min(3, Math.max(1.5, Math.min(innerWidth / 640, innerHeight / 360)))
      const scale = Math.max(fit, innerWidth / (W - 4), innerHeight / (356 + OY * 2))
      const [w, h] = [Math.ceil(innerWidth / scale), Math.ceil(innerHeight / scale)]
      // 배율이 딱 떨어지지 않으면 도트 굵기가 들쭉날쭉해지므로, 세 배로 그린 뒤 부드럽게 맞춘다.
      const exact = Number.isInteger(scale * devicePixelRatio)
      // 4K 처럼 큰 창에서는 두 배로 낮춰 그릴 픽셀 수를 묶어 둔다.
      const fine = exact ? 1 : w * h * 9 > 3.75e6 ? 2 : 3
      if (canvas.width !== w * fine || canvas.height !== h * fine) {
        canvas.width = w * fine
        canvas.height = h * fine
      }
      canvas.style.width = `${w * scale}px`
      canvas.style.imageRendering = exact ? 'pixelated' : 'auto'
      ctx.setTransform(fine, 0, 0, fine, 0, 0)
      ctx.imageSmoothingEnabled = false
      // 640×360 을 화면 가운데에 둔다.
      const [x, y] = [Math.round((w - 640) / 2), Math.round((h - 360) / 2)]
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(town.canvas, x - OX, y - OY)
      for (const r of team) frameAt(r.sheet, r.rest > 0 ? 'idle' : 'walk', r.dir, r.age, r.cell)
      // 아래쪽에 있는 포켓몬이 앞에 보이게 뒤부터 그린다.
      team.sort((a, b) => a.y - b.y)
      for (const { image, cell: c, x: left, y: foot } of team) {
        const [rx, ry] = [Math.round(left), Math.round(foot)]
        if (!image.naturalWidth) continue
        ctx.fillStyle = '#1d4a2c66'
        ctx.fillRect(x + rx - 8, y + ry - 2, 16, 4)
        ctx.fillRect(x + rx - 6, y + ry - 3, 12, 6)
        ctx.save()
        ctx.translate(x + rx + Math.round(c.left), y + ry - Math.round(c.top))
        // 왼쪽을 보는 그림은 오른쪽 그림을 뒤집어 쓴다.
        if (c.flip) {
          ctx.translate(c.w, 0)
          ctx.scale(-1, 1)
        }
        ctx.drawImage(image, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h)
        ctx.restore()
      }
      for (const [px, py, kind] of town.plants) {
        const [fx, fy] = FOOT(kind)
        const [dx, dy] = [px + x - fx, py + y - fy]
        if (dx <= -CELL_W || dy <= -CELL_H || dx >= w || dy >= h) continue
        const step = Math.max(0, Math.min(STEPS, Math.round((bendAt(px, py, time) * STEPS) / BENDS)))
        ctx.drawImage(plants, step * CELL_W, kind * CELL_H, CELL_W, CELL_H, dx, dy, CELL_W, CELL_H)
      }
      const beat = Math.floor(time / 0.38)
      ctx.fillStyle = '#c8f0f8'
      for (const [rx, ry, phase] of RIPPLES) if ((beat + phase) % 4 < 2) ctx.fillRect(x + rx + ((beat + phase) % 4), y + ry, 5, 1)
    }
    draw()
    // 1초에 많아야 60번 그린다. 탭이 가려지면 브라우저가 알아서 멈춘다.
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (now - last < 15) return
      const passed = Math.min(0.1, (now - last) / 1000)
      last = now
      if (calm.matches) return
      time += passed
      for (const r of team) {
        step(r, passed)
        r.age += passed * (r.rest > 0 ? 1 : r.pace / 34)
        if (r.rest <= 0) r.dir = dirOf(r.toX - r.x, r.toY - r.y)
      }
      draw()
    }
    frame = requestAnimationFrame(loop)
    window.addEventListener('resize', draw)
    // 움직임을 줄이면 다시 그리지 않으므로 그림을 받는 대로 그린다.
    for (const r of team) r.image.onload = () => calm.matches && draw()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', draw)
    }
  }, [])
  return <canvas ref={ref} />
}
