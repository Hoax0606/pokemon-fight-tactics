// 시즌 1 패스로 받는 맵. 모험이 시작되는 태초마을이다.
import { type Sprite, sprite } from './canvas'
import { type GameMap, MAP, type Place, blossom, clamp, crew, hash, noise, pal, ramp, rgb } from './mapKit'
import { PX, fenceSprite, signSprite, tallGrassSprite, treeSprite } from './pixels'
import { at, isBlade, scene } from './typeMaps'

/** 바닥 가운데의 몬스터볼. mapKit 의 문양은 첫 도형을 바탕으로 보고 건너뛴다. */
const ballIcon = `<svg xmlns="http://www.w3.org/2000/svg"><style>.cls-1 { fill: #fff; }</style><circle class="cls-2" cx="128" cy="128" r="128"/><path class="cls-1" d="M18,118A110,110 0 0 1 238,118L172,118A45,45 0 0 0 84,118Z"/><path class="cls-1" d="M18,138A110,110 0 0 0 238,138L172,138A45,45 0 0 1 84,138Z"/><path class="cls-2" d="M40,150A92,92 0 0 0 216,150L180,150A55,55 0 0 1 76,150Z"/><circle class="cls-1" cx="128" cy="128" r="27"/></svg>`

const WOOD = ['#4a2c28', '#74463a', '#9c6644', '#c08a58', '#dcb07c']
const WALL = ['#8a6a58', '#c4a588', '#e6d2b0', '#f6ead0', '#fffaea']
const STONE = ['#565468', '#7c7a8c', '#a3a1ac', '#c6c4c8', '#e4e2de']
const GLASS = ['#3c5c8c', '#5c90c0', '#98cce8', '#e0f6fa']
const RED = ['#6a2430', '#a03840', '#d05048', '#ec7c5c', '#fcb488']
const BLUE = ['#24406c', '#33609c', '#4484c4', '#68ace0', '#a4d8f4']
const SLATE = ['#3c4058', '#5c6280', '#8088a4', '#a4acc4', '#d0d6e4']
const tone = (c: string[], v: number) => c[Math.floor(clamp(v, 0, 0.999) * c.length)]

/** 앞에서 본 집. 지붕은 wide×roofH, 벽은 wallH. 문과 창은 가운데에서의 거리다. */
const house = (wide: number, roofH: number, wallH: number, roof: string[], door: number, windows: number[], top = 0, extra?: (s: Sprite, mid: number) => void) => () => {
  const H = top + roofH + wallH
  const s = sprite(wide, H + 3)
  const mid = wide / 2
  const box = (c: string, x: number, y: number, w: number, h: number) => s.ink(c)(x, y, w, h)
  const wallTop = top + roofH
  for (let y = wallTop - 4; y < H; y++)
    for (let x = 6; x < wide - 6; x++) {
      const side = Math.min(x - 6, wide - 7 - x)
      const base = y > H - 7
      box(side === 0 || y === H - 1 ? WOOD[0] : base ? tone(STONE, (x + ((y >> 1) % 2) * 4) % 9 === 0 ? 0.25 : 0.62) : side < 4 ? WOOD[side === 3 ? 1 : 2] : tone(WALL, y < wallTop + 4 ? 0.3 : (y - wallTop) % 7 === 0 ? 0.5 : 0.72), x, y, 1, 1)
    }
  for (const d of windows) {
    const [x, y] = [mid + d, wallTop + 7]
    box(WOOD[0], x - 9, y - 1, 18, 15)
    box(WALL[4], x - 8, y, 16, 13)
    for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) box(tone(GLASS, (i + j) % 11 < 3 ? 0.9 : 0.3 + (8 - j) * 0.04), x - 6 + i, y + 2 + j, 1, 1)
    box(WOOD[1], x - 9, y + 13, 18, 3)
  }
  const [dx, dy] = [mid + door, H - 24]
  box(WOOD[0], dx - 9, dy, 18, 24)
  box(WOOD[4], dx - 8, dy + 1, 16, 23)
  box(WOOD[3], dx - 6, dy + 3, 12, 21)
  for (const x of [-3, 1]) box(WOOD[2], dx + x, dy + 3, 1, 21)
  box('#fff0a0', dx + 3, dy + 13, 2, 2)
  box(STONE[0], dx - 11, H - 1, 22, 4)
  box(STONE[4], dx - 10, H - 1, 20, 2)
  // 지붕: 위가 조금 좁고 기와 줄이 있다.
  for (let y = 0; y < roofH; y++) {
    const inset = Math.round(9 * (1 - y / roofH) ** 1.3)
    for (let x = inset; x < wide - inset; x++) {
      const side = Math.min(x - inset, wide - 1 - inset - x)
      const row = Math.floor(y / 7)
      const [u, v] = [(x + (row % 2) * 5) % 10, y % 7]
      const lip = v === 6 || (u === 0 && v > 1)
      const light = 0.6 - ((x - mid) / wide) * 0.22 + (v < 2 ? 0.14 : 0) + (hash(Math.floor((x + (row % 2) * 5) / 10), row + wide) - 0.5) * 0.14 + (y < 4 ? 0.24 : 0)
      box(side === 0 || y === 0 || y === roofH - 1 ? roof[0] : y > roofH - 4 ? WALL[y === roofH - 2 ? 1 : 4] : tone(roof, lip ? 0.25 : light - (side < 4 && x > mid ? 0.2 : 0)), x, top + y, 1, 1)
    }
  }
  extra?.(s, mid)
  return s
}
const chimney = (x: number) => (s: Sprite) => {
  s.ink(STONE[0])(x, 0, 13, 20)
  for (let y = 1; y < 19; y++) for (let i = 1; i < 12; i++) s.ink(y < 4 ? STONE[4] : y % 5 === 0 || (i + (Math.floor(y / 5) % 2) * 3) % 6 === 0 ? STONE[1] : STONE[i > 8 ? 2 : 3])(x + i, y)
}
/** 연구소 문 위의 몬스터볼 간판 */
const ballPlate = (s: Sprite, mid: number) => {
  const cy = 30
  for (let y = -9; y <= 9; y++)
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x, y)
      if (d > 9.3) continue
      s.ink(d > 8 || Math.abs(y) < 1 || (d > 2.2 && d < 3.6) ? '#2c2c40' : d <= 2.2 ? '#ffffff' : y < 0 ? (x + y < -7 ? '#ff9c80' : '#e04840') : x > 4 ? '#c8cce0' : '#f8f8ff')(mid + x, cy + y)
    }
}
const home = (roof: string[], flip: number) => house(92, 34, 34, roof, 20 * flip, flip > 0 ? [-27, -4] : [27, 4], 8, chimney(flip > 0 ? 14 : 65))
const lab = house(92, 42, 36, SLATE, -24, [2, 25], 0, (s, mid) => ballPlate(s, mid - 24))

const GRASS = pal('#4f9a58', '#5fac5c', '#72bc66', '#88cc74', '#a4dc88')
const SAND = pal('#c4a070', '#d6b684', '#e4ca9a', '#f0dcb2')
const SEA = pal('#2f68b4', '#3f82cc', '#549ade', '#74b6ec', '#a8dcf8')
const HOMES = [{ x: -13.1, z: -3.6 }, { x: 12.5, z: -6.1 }]
const LAB: Place = { x: 12.9, z: 7.3 }
/** 마을 앞 물가. 안쪽이 양수 */
const pond = (wx: number, wz: number) => Math.min(-10.4 - wx, wz - 3.9) + (noise(wx * 0.9, wz * 0.9) - 0.5) * 0.5
/** 길까지의 거리. 안쪽이 양수. 문 앞과 북쪽 어귀를 잇는다. */
const path = (wx: number, wz: number) => {
  const box = (x: number, z: number, hx: number, hz: number) => Math.min(hx - Math.abs(wx - x), hz - Math.abs(wz - z))
  return Math.max(
    box(0, 0.4, 10.1, 10.2), box(0, -14, 2, 6),
    box(-11.2, -2.6, 2.6, 0.95), box(11.2, -5.1, 2.6, 0.95), box(11.8, 8.5, 3.4, 1),
  ) + (noise(wx * 1.4, wz * 1.4) - 0.5) * 0.7
}
const ground = scene({
  icon: ballIcon,
  floor: { inner: pal('#d8bc8c', '#e0c698', '#e8d0a4', '#f0dcb4'), outer: pal('#68b060', '#78be6a', '#8ccc78'), spread: 0.05, rock: pal('#b89c78', '#c8ac84', '#d4bc94', '#e0caa4'), rocks: [[-5.3, -4.9, 1.1, 0.9], [5.4, 4.7, 1.1, 0.9]] },
  mark: ['#bc8c68', '#d4a07c', '#dca884', '#e6b690'],
  deck: { top: pal('#c89464', '#d4a272', '#e0b080', '#f0c898'), seam: rgb('#94603c'), size: [30, 12], trim: pal('#7c2430', '#c83c40', '#ec6450', '#ffc0a0'), wall: pal('#5c3628', '#80503a', '#a06c4a', '#c08c60') },
  bench: ['#5c3628', '#a03840', '#e0584c', '#ffd0b0', '#a06c4a'],
  out: (x, y, wx, wz) => {
    const w = pond(wx, wz)
    if (w > 0) {
      if (w < 0.12) return rgb('#f4fcff')
      if (w < 0.3) return SEA[4]
      if (y % 9 === 3 && hash(Math.floor(x / 12), Math.floor(y / 9)) > 0.66) return SEA[3]
      return ramp(SEA, 0.5 - clamp(w / 5) * 0.34 + noise(wx * 0.8, wz * 2) * 0.16, x, y, 0.5)
    }
    if (w > -0.55) return ramp(SAND, 0.45 + noise(wx * 3, wz * 3) * 0.4, x, y)
    const fine = noise(wx * 0.7, wz * 0.7 + 20) * 0.5 + noise(wx * 2.6, wz * 2.6) * 0.3
    const d = path(wx, wz)
    if (d > 0) return d < 0.1 ? SAND[0] : ramp(SAND, 0.3 + fine * 0.6, x, y, 0.6)
    if (d > -0.1) return GRASS[0]
    // 깎은 잔디의 줄무늬
    const mown = Math.floor(wx / 1.5 + 100) % 2 ? 0.1 : 0
    return ramp(GRASS, 0.24 + fine * 0.3 + mown + (isBlade(x, y) ? 0.22 : 0), x, y, 0.5)
  },
})
const TREES: Place[] = []
for (let z = -26; z <= 14; z += 2)
  for (let x = -25.2; x <= 25.2; x += 2.1) {
    const [side, north] = [Math.abs(x) > 17.6, z < -9.4 && Math.abs(x) > 2.9]
    if ((side || north) && pond(x, z) < -0.8) TREES.push({ x, z })
  }
/** 1번 도로로 나가는 북쪽 어귀의 풀숲 */
const WILD = Array.from({ length: 24 }, (_, i) => ({ x: -1.5 + (i % 4), z: -16 + Math.floor(i / 4) }))
const FENCE: Place[] = [
  ...Array.from({ length: 5 }, (_, i) => ({ x: -15.6 + i, z: 0.6 })),
  ...Array.from({ length: 5 }, (_, i) => ({ x: 11.6 + i, z: -0.5 })),
  ...[-5.9, -4.9, -3.9, 3.9, 4.9, 5.9].map((x) => ({ x, z: -9.2 })),
]
export const pallet: GameMap = {
  sky: '#4f9a58',
  line: '#fffbe6',
  ground: () => {
    const s = ground()
    s.ctx.fillStyle = 'rgba(20, 44, 52, 0.3)'
    const shade = (p: Place, w: number, h: number) => {
      for (let y = -h; y <= h; y++) {
        const half = Math.round(Math.sqrt(1 - (y / (h + 0.5)) ** 2) * w)
        s.ctx.fillRect(Math.round((p.x - MAP.x0) * PX) - half + 4, Math.round((p.z - MAP.z0) * PX) + y - 1, half * 2, 1)
      }
    }
    TREES.forEach((t) => shade(t, 15, 5))
    FENCE.forEach((f) => shade(f, 8, 2))
    HOMES.forEach((h) => shade({ x: h.x + 0.5, z: h.z - 0.3 }, 47, 9))
    shade({ x: LAB.x + 0.5, z: LAB.z - 0.3 }, 47, 10)
    return s
  },
  props: [
    { art: home(RED, 1), at: [HOMES[0]] },
    { art: home(BLUE, -1), at: [HOMES[1]] },
    { art: lab, at: [LAB] },
    { art: () => treeSprite(), at: TREES },
    { art: tallGrassSprite, at: WILD },
    { art: fenceSprite, at: FENCE },
    { art: signSprite, at: at([-9.9, -6.4], [10.2, 9.9], [2.9, -9]) },
    { art: blossom('#f07868', '#c04c50'), at: at([-15.1, 1.7], [-13.1, 1.7], [-11.1, 1.7], [12.1, 0.6], [14.1, 0.6], [16.1, 0.6], [-9.8, 9.2]) },
    { art: blossom('#ffd85c', '#d09830'), at: at([-14.1, 2.1], [-12.1, 2.1], [13.1, 1], [15.1, 1], [10.9, 2.4], [-9.9, -8]) },
  ],
  mons: crew('raichu', 'charizard', 'blastoise', 'sylveon', 'venusaur', 'slowbro').map((m, i) => ({ ...m, star: i === 0 ? 2 : 1 })),
}
