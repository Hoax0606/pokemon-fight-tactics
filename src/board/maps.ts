// 맵들. 기본은 1번 도로(road)이고 나머지는 상점에서 판다. 이름은 src/data/shop.ts, 타입별로 나중에 더한 맵은 typeMaps.ts 에 있다. 그림을 바꾸면 node tools/maps.mjs 로 상점의 사진도 다시 찍는다.
import fireIcon from '../assets/types/fire.svg?raw'
import grassIcon from '../assets/types/grass.svg?raw'
import normalIcon from '../assets/types/normal.svg?raw'
import waterIcon from '../assets/types/water.svg?raw'
import { type Sprite, sprite, stamp } from './canvas'
import { CORNERS, DECK, type GameMap, MAP, type Place, type RGB, type Solid, benchOn, blob, blossom, brand, branded, brazier, clamp, crag, crew, deck, fromDeck, hash, hexLines, mushrooms, noise, paint, pal, parasol, ramp, rgb, shadowed, shelf, slab, terrain, times, tint } from './mapKit'
import { PX, fenceSprite, signSprite, tallGrassSprite, treeSprite } from './pixels'
import { pallet } from './pallet'
import { TYPE_MAPS } from './typeMaps'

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
  field: branded(terrain({
    inner: pal('#d2b07c', '#dfc08c', '#e8cc9a', '#f0d8aa'), outer: pal('#4c9a94', '#62b0a4', '#7cc4b2', '#9cd8c2'), spread: -0.02,
    rock: pal('#94866e', '#b4a88e', '#c2b69a', '#d2c8ae'), rocks: [[-4.2, -3.2, 2.6, 1.7], [4.4, -1.8, 1.9, 1.5], [-3.6, 3.2, 2.3, 1.8], [3.9, 3.8, 2.7, 1.6], [0.6, 0.6, 1.4, 1]],
  }), waterIcon, pal('#2f7f9c', '#4c9ab0', '#5eaabc', '#74bac8')),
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
const seaRock = crag(['#3c4a5a', '#5a6a78', '#7c8c94', '#a4b0ae', '#d4dad0'], ['#f2fbf6', '#a4e6da'])
const sea: GameMap = {
  sky: '#1f6f9c',
  ground: seaGround,
  line: '#fffbe0',
  type: 'water',
  mons: crew('blastoise', 'swampert', 'slowbro', 'starmie', 'golisopod', 'pelipper'),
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
  field: branded(terrain({
    inner: pal('#80704c', '#907e56', '#9e8b60', '#ac996c'), outer: pal('#47703f', '#578448', '#699652', '#80aa60'), spread: 0.06,
    rock: pal('#5a6050', '#858a72', '#949880', '#a6a98e'), rocks: [[-4, -3.4, 2.7, 1.6], [4.3, -2.6, 2, 1.8], [-4.1, 2.8, 2.4, 2], [4.2, 3.4, 2.6, 1.7], [0.4, -0.2, 1.5, 1]],
  }), grassIcon, pal('#2f5f38', '#47783f', '#568a48', '#689c54')),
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
  type: 'grass',
  mons: crew('venusaur', 'bellossom', 'sawsbuck', 'victreebel', 'cacturne', 'cradily'),
  props: [
    { art: brazier(['#25332f', '#525f56', '#868c80', '#c8cab2'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: () => tint(treeSprite(), '#7ca8a4'), at: woods },
    { art: pillar(58), at: [{ x: -9.6, z: -7.4 }, { x: 9.6, z: -7.4 }, { x: 3.4, z: -10.4 }] },
    { art: pillar(34), at: [{ x: -12.4, z: 1.2 }, { x: 12.6, z: 8.2 }, { x: -3.4, z: -10.4 }] },
    { art: pillar(16), at: [{ x: -10.2, z: 7.6 }, { x: 11.9, z: -3.4 }] },
    { art: fern, at: [{ x: -11.8, z: 8.6 }, { x: -12.4, z: 3.4 }, { x: 11.8, z: 8.9 }, { x: 11.2, z: 5 }, { x: -11.4, z: -4.6 }, { x: 12.6, z: -5.6 }, { x: -6, z: -9 }, { x: 6.4, z: -9.2 }] },
    { art: mushrooms(), at: [{ x: -11.4, z: 2.2 }, { x: 11.2, z: 6.8 }, { x: -9.8, z: 9.4 }, { x: -8, z: -8.8 }, { x: 11.6, z: -2.6 }] },
  ],
}

// ── 4. 화산 분화구 (불꽃) ─────────────────────────────

const BASALT = pal('#1f1519', '#2f2124', '#422e2f', '#573d3b', '#6e504a')
const LAVA = pal('#8c2415', '#b93a18', '#dd5a1e', '#f4832a', '#ffb244', '#ffe08a')
const ash = terrain({
  inner: pal('#8d6a5a', '#9c7766', '#a98473', '#b89482'), outer: pal('#5d4240', '#6b4d48', '#7a5950', '#8b675a'), spread: 0.04,
  rock: pal('#4f3836', '#6d504a', '#7c5d55', '#8c6b60'), rocks: [[-5.2, -4.8, 1.5, 1.2], [5.4, 4.6, 1.5, 1.3], [5.2, -5, 1.2, 1], [-5.4, 4.9, 1.2, 1]],
})
const volcanoDeck = deck({
  field: branded(ash, fireIcon, pal('#8a3f2c', '#a8553a', '#b86443', '#c6754f')),
  top: pal('#3d3034', '#483a3d', '#544448', '#665458'), seam: rgb('#2a1f23'), size: [28, 14],
  trim: pal('#3a1d1c', '#7c3a28', '#b0583a', '#f0a468'), wall: pal('#170f13', '#2a1d21', '#382a2d', '#4b393b'),
  // 돌 틈으로 비치는 용암
  over: (_x, _y, wx, wz) => {
    const crack = Math.abs(noise(wx * 0.9 + 60, wz * 0.9) - 0.5)
    return noise(wx * 0.35, wz * 0.35 + 70) < 0.5 ? null : crack < 0.012 ? LAVA[4] : crack < 0.03 ? LAVA[2] : null
  },
})
/** 분화구의 벽. 안쪽이 양수다. */
const crater = (wx: number, wz: number) => -wz - 10.4 - Math.abs(noise(wx * 0.5 + 3, 8) - 0.5) * 1.6 + clamp((Math.abs(wx) - 9) * 0.22, 0, 2.6)
/** 벽에서 용암이 떨어지는 곳 */
const FALLS = [[-7.6, 1.1], [7.9, 1.4], [-14.8, 1.5], [15.5, 1.2]]
function volcanoGround(): Sprite {
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const top = volcanoDeck(x, y, wx, wz)
    if (top) return top
    const d = fromDeck(wx, wz)
    const fall = Math.min(...FALLS.map(([a, w]) => (Math.abs(wx - a + (noise(a, wz * 0.9) - 0.5) * 0.5)) / w))
    const up = crater(wx, wz)
    if (up > 0) {
      if (fall < 1) {
        const streak = noise(wx * 4.5, wz * 0.7 + 40)
        return fall > 0.86 ? LAVA[1] : ramp(LAVA.slice(2), 0.25 + streak * 0.75 - fall * 0.25, x, y)
      }
      // 층층이 갈라진 벽. 아래쪽은 용암 빛을 받는다.
      const layer = up + noise(wx * 0.8, wz * 0.4) * 0.5
      const k = layer % 1.1
      const glow = clamp(1 - up / 1.6)
      const c = ramp(BASALT, (k < 0.14 ? 0.85 : k > 0.92 ? 0.05 : 0.28) + noise(wx * 2.4, wz * 1.2) * 0.25 - up * 0.05, x, y)
      return [c[0] + glow * 62, c[1] + glow * 16, c[2]]
    }
    // 경기장이 놓인 바위섬. 구경꾼이 설 만큼 넓다. 그 밖은 용암 호수다.
    const isle = shelf(wx, wz, 3.5)
    const pool = Math.min(-isle, 30)
    if (isle < 0) {
      // 식어서 굳은 검은 껍질이 떠 있다.
      const plate = noise(wx * 0.62 + 80, wz * 0.9) + (noise(wx * 2.3, wz * 2.3 + 12) - 0.5) * 0.3
      if (pool > 0.5 && plate > 0.62) return plate < 0.645 ? LAVA[4] : plate < 0.67 ? BASALT[0] : ramp(BASALT.slice(1, 4), (plate - 0.64) * 2.6, x, y)
      if (pool < 0.1) return LAVA[5]
      if (pool < 0.24) return LAVA[4]
      const vein = Math.abs(noise(wx * 0.9, wz * 1.3 + 90) - 0.5)
      return ramp(LAVA.slice(0, 5), (vein < 0.03 ? 0.95 : vein < 0.06 ? 0.7 : 0.32) + noise(wx * 1.6, wz * 1.6) * 0.28 - clamp(pool / 16) * 0.3, x, y, 0.7)
    }
    const glow = clamp(1 - isle / 0.9)
    const crack = Math.abs(noise(wx * 0.7 + 15, wz * 0.7 + 33) - 0.5)
    if (crack < 0.01 && noise(wx * 0.4, wz * 0.4) > 0.45) return LAVA[3]
    if (isle < 0.12) return BASALT[0]
    const pebble = hash(x >> 1, y >> 1)
    const c = pebble > 0.985 ? BASALT[4] : ramp(BASALT, 0.3 + noise(wx * 1.5, wz * 1.5) * 0.5 - (crack < 0.02 ? 0.25 : 0), x, y, 0.7)
    return shadowed([c[0] + glow * 58, c[1] + glow * 14, c[2]], d, wx, wz)
  })
  benchOn(s, ['#1f1216', '#5c2a22', '#a04c34', '#f0a468', '#7c3a2a'])
  return s
}
const lavaRock = crag(['#1a1115', '#33252a', '#4d3a3d', '#6c5250', '#96706a'], ['#ffb244', '#dd5a1e'])
/** 김을 뿜는 작은 분화구 */
function vent(): Sprite {
  const s = sprite(34, 40)
  const puff = ['#5a484c', '#705c5e', '#877173', '#a08a88', '#bca6a0']
  blob(s, 21, 7, 6, 5, puff)
  blob(s, 14, 14, 5, 4.4, puff)
  blob(s, 18, 21, 3.6, 3.2, puff)
  const [line, low, mid, high] = ['#1a1115', '#33252a', '#4d3a3d', '#7a5c58'].map(s.ink)
  for (let y = 24; y < 40; y++) {
    const half = 5 + Math.round((y - 24) * 0.68)
    for (let x = -half; x <= half; x++) (Math.abs(x) === half || y === 39 ? line : x < -half * 0.35 ? high : x > half * 0.3 ? low : mid)(17 + x, y)
  }
  s.ink('#b93a18')(13, 24, 9, 2)
  s.ink('#ffb244')(14, 24, 7, 1)
  // 옆으로 흘러내린 용암
  ;[[19, 26], [19, 27], [20, 28], [20, 29], [20, 30], [21, 31], [21, 32], [21, 33]].forEach(([x, y]) => (s.ink('#dd5a1e')(x, y, 2, 1), s.ink('#ffb244')(x, y)))
  return s
}
const volcano: GameMap = {
  sky: '#1f1519',
  ground: volcanoGround,
  line: '#ffe2b0',
  props: [
    { art: brazier(['#170f13', '#382a2d', '#7c3a28', '#f0a468'], ['#d8442c', '#f88434', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: lavaRock, at: [{ x: 14.2, z: 2.2 }, { x: -14.8, z: -1.6 }, { x: 15.8, z: -6.4 }, { x: -15.6, z: 6.2 }, { x: 13.8, z: 9.6 }] },
    { art: vent, at: [{ x: -11, z: -7 }, { x: 11.2, z: -3.2 }, { x: -10.8, z: 9.6 }] },
  ],
  type: 'fire',
  mons: crew('turtonator', 'charizard', 'volcarona', 'armarouge', 'incineroar', 'infernape'),
}

// ── 1번 도로 (기본 맵) ─────────────────────────────────

const TURF = pal('#2f6144', '#3c7648', '#4c8a50', '#61a05a', '#7ab568', '#98ca7c')
const DIRT = pal('#a98458', '#bd9766', '#cca674', '#d9b684', '#e6c899')
const [LAWN, SPROUT, SOIL] = [TURF.slice(1), TURF.slice(2), DIRT.slice(1)]
const roadMark = brand(normalIcon, pal('#94714a', '#aa8558', '#b48f60', '#bf9a69'))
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
      return roadMark(x, y, wx, wz) ?? ramp(SOIL, 0.16 + fine * 0.55 + worn - (rut ? 0.3 : 0), x, y, 0.6)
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
  ...Array.from({ length: 3 }, (_, i) => ({ x: 11.6 + i, z: 5.6 })),
]
const BOARDS: Place[] = [{ x: -9.9, z: 2.7 }, { x: 3.6, z: -9.2 }]
const BLADES: Place[] = WEEDS.flatMap(([a, b, c, e]) =>
  Array.from({ length: (c - a) * (e - b) }, (_, i) => ({ x: a + 0.5 + (i % (c - a)), z: b + 1 + Math.floor(i / (c - a)) })),
)
const road: GameMap = {
  sky: '#2f6144',
  ground: roadGround,
  line: '#fffbe6',
  type: 'normal',
  mons: crew('wyrdeer', 'lopunny', 'sawsbuck', 'swellow', 'chatot', 'porygon-z'),
  props: [
    { art: treeSprite, at: PINES },
    { art: tallGrassSprite, at: BLADES },
    { art: fenceSprite, at: RAILS },
    { art: signSprite, at: BOARDS },
    { art: blossom('#f07868', '#c04c50'), at: [{ x: -11.6, z: 9.6 }, { x: 11, z: 6.7 }, { x: -10.4, z: -8 }, { x: 12.8, z: 6.8 }] },
    { art: blossom('#fbf6ea', '#c8c4cc'), at: [{ x: -9.9, z: 9.5 }, { x: 11.8, z: 9.4 }, { x: 10.2, z: -6.9 }, { x: -11.6, z: -0.7 }] },
  ],
}

export const MAPS: Record<string, GameMap> = { road, stadium, sea, ruins, volcano, ...TYPE_MAPS, pallet }
/** 모르는 이름이면 1번 도로 */
export const mapOf = (id: string): GameMap => (Object.hasOwn(MAPS, id) ? MAPS[id] : road)

/** 땅은 그리는 데 시간이 걸려 맵마다 한 번만 그린다. */
const painted = new Map<GameMap, HTMLCanvasElement>()
export function groundOf(m: GameMap): HTMLCanvasElement {
  if (!painted.has(m)) painted.set(m, m.ground().canvas)
  return painted.get(m)!
}
/** 배치할 때 내 쪽에 뜨는 육각 테두리 */
export const hexesOf = (m: GameMap) => hexLines(rgb(m.line))
