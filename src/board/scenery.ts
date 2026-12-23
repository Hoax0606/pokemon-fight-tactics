import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import { Rng } from '../game/rng'
import { HEX_RADIUS, hexToWorld, posToWorld } from './coords'

/** 반복해서 놓는 물건 하나 */
export interface Prop {
  x: number
  y: number
  z: number
  s?: number | [number, number, number]
  turn?: number
  color: string
}

// ── 지형 ─────────────────────────────────────────────

export const WATER_Y = -0.95
const ARENA = { x: 7.55, z: 7.85, cz: 0.78, corner: 1.5 }

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const smooth = THREE.MathUtils.smoothstep
function noise(x: number, z: number): number {
  const [ix, iz] = [Math.floor(x), Math.floor(z)]
  const [u, v] = [smooth(x - ix, 0, 1), smooth(z - iz, 0, 1)]
  const row = (k: number) => hash(ix, iz + k) * (1 - u) + hash(ix + 1, iz + k) * u
  return row(0) * (1 - v) + row(1) * v
}
/** 경기장 바깥 테두리까지의 거리. 안쪽은 음수다. */
function fromArena(x: number, z: number): number {
  const qx = Math.abs(x) - ARENA.x + ARENA.corner
  const qz = Math.abs(z - ARENA.cz) - ARENA.z + ARENA.corner
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - ARENA.corner
}
/** 호수 건너 숲으로 들어간 거리. 물 쪽은 음수다. */
const intoForest = (x: number, z: number) =>
  Math.max(Math.abs(x) - 11.7, -z - 10.2) + (noise(x * 0.35 + 9, z * 0.35) - 0.5) * 3.2

export function groundHeight(x: number, z: number): number {
  const d = fromArena(x, z) + (noise(x * 0.6, z * 0.6 + 40) - 0.5) * 1.1
  const f = intoForest(x, z)
  const island = -0.45 - smooth(d, 0.5, 2.4) * 1.9
  const forest = -2.4 + smooth(f, -1.8, 0.6) * 1.95 + smooth(f, 1, 9) * 1.7
  return Math.max(island, forest) + (noise(x * 0.9, z * 0.9) - 0.5) * 0.16
}

const [LAND_W, LAND_D] = [84, 52]
const LAND_Z = -4

export function landGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(LAND_W, LAND_D, 210, 130).rotateX(-Math.PI / 2).translate(0, 0, LAND_Z)
  const p = g.attributes.position
  const colors = new Float32Array(p.count * 3)
  const [c, grass, moss, sand, deep] = ['#000', '#7cc653', '#4f9d49', '#ecd79a', '#2f8f96'].map((s) => new THREE.Color(s))
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    const y = groundHeight(x, z)
    p.setY(i, y)
    c.copy(grass).lerp(moss, smooth(noise(x * 0.4 + 3, z * 0.4), 0.3, 0.8) * 0.8)
    c.lerp(sand, 1 - smooth(y, WATER_Y + 0.12, WATER_Y + 0.34))
    c.lerp(deep, 1 - smooth(y, WATER_Y - 1.1, WATER_Y - 0.05))
    c.toArray(colors, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

/** 물결 그림자가 물가를 알 수 있도록 점마다 깊이를 넣는다. */
export function waterGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(46, 40, 184, 160).rotateX(-Math.PI / 2).translate(0, WATER_Y, 0)
  const p = g.attributes.position
  const depth = Float32Array.from({ length: p.count }, (_, i) => WATER_Y - groundHeight(p.getX(i), p.getZ(i)))
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1))
  return g
}

// ── 모양 만들기 ───────────────────────────────────────

/** 아래는 어둡고 위는 밝게 칠한다. 색은 놓을 때 정한 색에 곱해진다. */
function shade(g: THREE.BufferGeometry, low: string, high = low): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g
  flat.computeBoundingBox()
  const { min, max } = flat.boundingBox!
  const p = flat.attributes.position
  const [a, b, c] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()]
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, (p.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  flat.deleteAttribute('uv')
  return flat
}
const join = (...parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!
const facet = (g: THREE.BufferGeometry) => {
  g.computeVertexNormals()
  return g
}
/** 공이나 돌의 겉을 울퉁불퉁하게 만든다. 법선은 공의 것을 써서 부드럽게 보인다. */
function lump(radius: number, detail: number, rough: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + (noise((v.x / radius) * 1.9 + seed, (v.y / radius) * 1.9 + (v.z / radius) * 2.7 + seed * 3) - 0.5) * rough
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  return g
}

const hexSlab = facet(
  new THREE.LatheGeometry(
    [[0, 0], [HEX_RADIUS * 0.86, 0], [HEX_RADIUS * 0.95, -0.08], [HEX_RADIUS * 0.95, -0.32]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(),
    6,
  ).toNonIndexed(),
)
/** 윗면 가장자리에 밝은 띠를 두른 육각 타일 */
function hexTile(): THREE.BufferGeometry {
  const g = shade(hexSlab, '#8a8a8a', '#ffffff')
  const [p, c] = [g.attributes.position, g.attributes.color]
  const top = shade(facet(new THREE.CircleGeometry(HEX_RADIUS * 0.74, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6).translate(0, 0.004, 0).toNonIndexed()), '#e9efe4')
  for (let i = 0; i < c.count; i++) if (p.getY(i) > -0.01) c.setXYZ(i, 1.12, 1.12, 1.08)
  return join(g, top)
}
const plank = (x: number, tone: string) => shade(new RoundedBoxGeometry(0.42, 0.24, 1.34, 1, 0.04).translate(x, -0.12, 0), tone)
const leaf = (r: number, x: number, y: number, z: number, seed: number) =>
  shade(lump(r, 2, 0.5, seed).scale(1, 0.86, 1).translate(x, y, z), '#8b979f', '#ffffff')

const pillarParts = () => {
  const block = (w: number, h: number, y: number, tone: string) =>
    shade(new RoundedBoxGeometry(w, h, w, 1, 0.06).translate(0, y, 0), tone, '#ffffff')
  return join(block(1.1, 0.5, 0, '#8f8f8f'), block(0.72, 0.8, 0.55, '#9a9a9a'), block(0.95, 0.22, 1.02, '#b5b5b5'))
}

export const SHAPES = {
  tile: hexTile(),
  bench: join(plank(-0.45, '#f0f0f0'), plank(0, '#ffffff'), plank(0.45, '#e2e2e2')),
  stone: shade(new RoundedBoxGeometry(1, 1, 1, 2, 0.14), '#8d8d8d', '#ffffff'),
  pillar: pillarParts(),
  lamp: join(
    shade(new THREE.OctahedronGeometry(0.34, 0).scale(1, 1.25, 1).translate(0, 1.5, 0), '#ff8a1e', '#ffe07a'),
    // 등불이 기둥 윗면에 비친 빛
    shade(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2).translate(0, 1.14, 0), '#ecd2a4'),
  ),
  tree: join(
    shade(new THREE.CylinderGeometry(0.13, 0.24, 1.3, 7).translate(0, 0.6, 0), '#5b3b25', '#8a5c38'),
    leaf(0.95, 0, 1.75, 0, 1), leaf(0.68, 0.72, 1.4, 0.25, 2), leaf(0.66, -0.66, 1.45, 0.3, 3), leaf(0.6, 0.1, 1.45, -0.7, 4), leaf(0.6, 0.15, 2.4, 0.1, 5),
  ),
  pine: join(
    shade(new THREE.CylinderGeometry(0.12, 0.2, 0.9, 6).translate(0, 0.35, 0), '#5b3b25', '#7b5233'),
    ...[0, 1, 2, 3].map((i) =>
      shade(facet(new THREE.ConeGeometry(1.02 - i * 0.22, 1.15 - i * 0.1, 9).toNonIndexed().rotateY(i * 0.5).translate(0, 1.15 + i * 0.62, 0)), '#6d9a86', '#ffffff'),
    ),
  ),
  bush: join(leaf(0.5, 0, 0.3, 0, 6), leaf(0.38, 0.42, 0.22, 0.1, 7), leaf(0.36, -0.4, 0.2, 0.14, 8)),
  rock: shade(facet(lump(0.6, 1, 0.9, 11).scale(1.1, 0.75, 1)), '#7f8a88', '#ffffff'),
  tuft: join(
    ...[0, 1, 2, 3, 4].map((i) =>
      shade(new THREE.ConeGeometry(0.055, 0.46 + (i % 3) * 0.12, 3).translate(0, 0.22, 0).rotateZ((i - 2) * 0.2).rotateY(i * 1.3).translate((i - 2) * 0.05, 0, (i % 2) * 0.07), '#4d7a45', '#ffffff'),
    ),
  ),
  flower: join(
    ...[0, 1, 2, 3, 4].map((i) => shade(new THREE.SphereGeometry(0.075, 6, 4).scale(1, 0.5, 1).translate(0.1, 0.3, 0).rotateY((i * Math.PI) / 2.5), '#ffffff')),
    shade(new THREE.SphereGeometry(0.06, 6, 4).translate(0, 0.33, 0), '#ffe08a'),
  ),
  lily: shade(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14, 1, false, 0.3, Math.PI * 2 - 0.6), '#ffffff'),
  post: shade(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 7).translate(0, 0.2, 0), '#a5a5a5', '#ffffff'),
}

/** 경기장 바닥. 타일 사이와 테두리 안쪽에 보인다. */
export function floorGeometry(): THREE.BufferGeometry {
  const { x, z, corner: r } = ARENA
  const s = new THREE.Shape()
    .moveTo(-x + r, -z).lineTo(x - r, -z).quadraticCurveTo(x, -z, x, -z + r)
    .lineTo(x, z - r).quadraticCurveTo(x, z, x - r, z).lineTo(-x + r, z).quadraticCurveTo(-x, z, -x, z - r)
    .lineTo(-x, -z + r).quadraticCurveTo(-x, -z, -x + r, -z)
  return shade(new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -1.16, ARENA.cz), '#8c8674')
}

// ── 놓는 자리 ─────────────────────────────────────────

const rng = new Rng(20261223)
const pick = <T,>(xs: readonly T[]) => rng.pick(xs)
const range = (a: number, b: number) => a + rng.float() * (b - a)

export const TILES: Prop[] = Array.from({ length: ROWS * COLS }, (_, i) => {
  const [r, c] = [Math.floor(i / COLS), i % COLS]
  const mine = r >= ROWS / 2
  return { ...hexToWorld({ r, c }), y: 0, color: pick(mine ? ['#93d264', '#8bcb5e', '#9ad86c'] : ['#fbdc9c', '#f5d392', '#ffe3a8']) }
})
export const BENCH: Prop[] = Array.from({ length: CONFIG.benchSize }, (_, slot) => ({
  ...posToWorld({ zone: 'bench', slot }), y: 0, color: pick(['#c98d56', '#c2854f', '#d0955e']),
}))

/** 경기장 둘레를 따라 돌을 놓는다. */
function rim(out: number, y: number, size: [number, number, number], tones: string[]): Prop[] {
  const stones: Prop[] = []
  const [hx, hz, r] = [ARENA.x + out, ARENA.z + out, ARENA.corner + out]
  const [sx, sz, arc] = [2 * (hx - r), 2 * (hz - r), (Math.PI / 2) * r]
  const total = 2 * (sx + sz) + 4 * arc
  const n = Math.round(total / size[0])
  for (let i = 0; i < n; i++) {
    let t = (i / n) * total
    let side = 0
    while (t > (side % 2 ? sz : sx) + arc) t -= (side++ % 2 ? sz : sx) + arc
    const len = side % 2 ? sz : sx
    // 위쪽 변을 기준으로 놓고 90도씩 돌린다.
    const [w, h] = side % 2 ? [hz, hx] : [hx, hz]
    const a = Math.max(0, (t - len) / r)
    const lx = t < len ? -w + r + t : w - r + Math.sin(a) * r
    const lz = t < len ? -h : -h + r - Math.cos(a) * r
    const turn = side * (Math.PI / 2)
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    stones.push({
      x: lx * cos - lz * sin, z: lx * sin + lz * cos + ARENA.cz, y: y + range(-0.03, 0.03), turn: -turn - a + range(-0.05, 0.05),
      s: [size[0] * range(0.9, 0.98), size[1] * range(0.92, 1.08), size[2] * range(0.92, 1.05)], color: pick(tones),
    })
  }
  return stones
}
export const RIM: Prop[] = [
  ...rim(0.05, -0.08, [0.8, 0.5, 0.62], ['#d9d5c4', '#cfcab8', '#e3dfcf', '#c7c4b6']),
  ...rim(0.32, -0.62, [0.98, 0.66, 0.7], ['#a3a698', '#969a8f', '#adb0a1']),
]
/** 뒤쪽 깃발은 위쪽 막대에 가리지 않게 낮게 단다. */
const corner = (x: number, z: number) => ({ x: x * (ARENA.x - 0.35), y: 0, z })
export const PILLARS: (Prop & { flag: string; high: number })[] = [
  { ...corner(-1, -6.75), color: '#d9d5c4', flag: '#d8412f', high: 0.75 }, { ...corner(1, -6.75), color: '#d9d5c4', flag: '#d8412f', high: 0.75 },
  { ...corner(-1, 6.0), color: '#d9d5c4', flag: '#1f7ae0', high: 1.85 }, { ...corner(1, 6.0), color: '#d9d5c4', flag: '#1f7ae0', high: 1.85 },
]

export const LAMPS: Prop[] = PILLARS.map((p) => ({ ...p, color: '#ffffff' }))

/** 조건에 맞는 땅에 서로 떨어뜨려 놓는다. */
function scatter(n: number, gap: number, ok: (x: number, z: number, y: number) => boolean, make: (x: number, z: number, y: number) => Prop): Prop[] {
  const out: Prop[] = []
  for (let i = 0; i < n * 30 && out.length < n; i++) {
    const [x, z] = [range(-24, 24), range(-20, 12)]
    const y = groundHeight(x, z)
    if (ok(x, z, y) && out.every((p) => Math.hypot(p.x - x, p.z - z) > gap)) out.push(make(x, z, y))
  }
  return out
}
const onBridge = (x: number, z: number) => Math.abs(x) < 2.6 && z < -6
const dry = (y: number) => y > WATER_Y + 0.3
const forest = (x: number, z: number) => intoForest(x, z)

export const TREES = scatter(120, 1.75, (x, z, y) => dry(y) && forest(x, z) > 0.9 && !onBridge(x, z), (x, z, y) => ({
  x, y: y - 0.1, z, s: range(0.95, 1.6), turn: range(0, 6), color: rng.float() < 0.13 ? '#f7a9c4' : pick(['#6cc04f', '#58ad4b', '#84cc55', '#4a9f50']),
}))
export const PINES = scatter(80, 1.6, (x, z, y) => dry(y) && forest(x, z) > 2.6 && !onBridge(x, z) && TREES.every((t) => Math.hypot(t.x - x, t.z - z) > 1.7), (x, z, y) => ({
  x, y: y - 0.1, z, s: range(1.1, 1.8), turn: range(0, 6), color: pick(['#3f9a62', '#358a5c', '#4aa866']),
}))
const nearShore = (x: number, z: number) => fromArena(x, z) > 0.75 && fromArena(x, z) < 1.7
export const BUSHES = scatter(130, 0.95, (x, z, y) => dry(y) && !onBridge(x, z) && (nearShore(x, z) || forest(x, z) > 0.4), (x, z, y) => ({
  x, y: y - 0.05, z, s: range(0.6, 1.15), turn: range(0, 6), color: pick(['#7ccb58', '#62b550', '#93d463']),
}))
export const ROCKS = scatter(80, 0.9, (x, z, y) => fromArena(x, z) > 0.8 && y > WATER_Y - 0.5 && !onBridge(x, z), (x, z, y) => ({
  x, y: y + 0.05, z, s: range(0.35, 1.15), turn: range(0, 6), color: pick(['#c3c8bd', '#b2b9b3', '#d2d3c4']),
}))
export const TUFTS = [
  ...scatter(1300, 0.2, (x, z, y) => dry(y) && fromArena(x, z) > 0.7 && !onBridge(x, z), (x, z, y) => ({ x, y, z, s: range(0.9, 1.7), turn: range(0, 6), color: pick(['#8ed85c', '#75c552', '#a5e06a']) })),
  // 경기장 안쪽 가장자리
  ...Array.from({ length: 45 }, () => {
    const s = rng.float() < 0.5 ? -1 : 1
    return { x: s * range(6.62, 7.05), y: -0.27, z: range(-6.2, 6.3), s: range(0.6, 0.95), turn: range(0, 6), color: pick(['#8ed85c', '#75c552']) }
  }),
]
export const FLOWERS = scatter(420, 0.3, (x, z, y) => dry(y) && fromArena(x, z) > 0.75 && !onBridge(x, z), (x, z, y) => ({
  x, y, z, s: range(0.9, 1.5), turn: range(0, 6), color: pick(['#ffffff', '#ff8aa0', '#ffd23f', '#b79bff']),
}))
export const LILIES = scatter(46, 0.8, (_x, _z, y) => y < WATER_Y - 0.35 && y > WATER_Y - 1.35, (x, z) => ({
  x, y: WATER_Y + 0.02, z, s: range(0.7, 1.35), turn: range(0, 6), color: pick(['#5cb85a', '#74c95f', '#4aa556']),
}))

const bridgeZ = (i: number) => -7.35 - i * 0.42
export const BRIDGE: Prop[] = Array.from({ length: 17 }, (_, i) => ({
  x: range(-0.04, 0.04), y: -0.2 + Math.sin((i / 16) * Math.PI) * 0.25, z: bridgeZ(i), s: [3.0, 0.14, 0.36], turn: range(-0.02, 0.02), color: pick(['#c98d56', '#b97d49', '#d39a63']),
}))
export const POSTS: Prop[] = [1, 5, 9, 13].flatMap((i) => [-1.5, 1.5].map((x) => ({ x, y: -0.1 + Math.sin((i / 16) * Math.PI) * 0.25, z: bridgeZ(i), color: '#a56c3f' })))
