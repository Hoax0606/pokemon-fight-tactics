// 타입마다 하나씩 있는 맵. 불꽃, 물, 풀, 노말은 maps.ts 에 있다. 모두 같은 단 위에 타입 문양을 새기고, 둘레에 그 타입의 포켓몬을 세운다.
import bugIcon from '../assets/types/bug.svg?raw'
import darkIcon from '../assets/types/dark.svg?raw'
import dragonIcon from '../assets/types/dragon.svg?raw'
import electricIcon from '../assets/types/electric.svg?raw'
import fairyIcon from '../assets/types/fairy.svg?raw'
import fightingIcon from '../assets/types/fighting.svg?raw'
import flyingIcon from '../assets/types/flying.svg?raw'
import ghostIcon from '../assets/types/ghost.svg?raw'
import groundIcon from '../assets/types/ground.svg?raw'
import iceIcon from '../assets/types/ice.svg?raw'
import poisonIcon from '../assets/types/poison.svg?raw'
import psychicIcon from '../assets/types/psychic.svg?raw'
import rockIcon from '../assets/types/rock.svg?raw'
import steelIcon from '../assets/types/steel.svg?raw'
import { type Sprite, sprite, stamp } from './canvas'
import { CORNERS, type DeckStyle, type GameMap, type Ground, MAP, type Place, type RGB, benchOn, blob, blossom, branded, brazier, clamp, crag, crew, deck, fromDeck, hash, mushrooms, noise, paint, pal, ramp, rgb, shadowed, shelf, slab, terrain, times } from './mapKit'
import { treeSprite } from './pixels'

interface Scene {
  icon: string
  floor: Ground
  /** 문양의 색: 테두리, 어두운 것, 중간, 밝은 것 */
  mark: string[]
  deck: Omit<DeckStyle, 'field'>
  bench: string[]
  /** 단 바깥의 땅. d 는 단까지의 거리다. */
  out: (x: number, y: number, wx: number, wz: number, d: number) => RGB
}
export const scene = ({ icon, floor, mark, deck: style, bench, out }: Scene) => () => {
  const top: ReturnType<typeof deck> = deck({ ...style, field: branded(terrain(floor), icon, pal(...mark)) })
  const s = paint(MAP.w, MAP.h, MAP.x0, MAP.z0, (x, y, wx, wz) => {
    const d = fromDeck(wx, wz)
    return top(x, y, wx, wz) ?? shadowed(out(x, y, wx, wz, d), d, wx, wz)
  })
  benchOn(s, bench)
  return s
}
export const at = (...xz: [number, number][]): Place[] => xz.map(([x, z]) => ({ x, z }))
/** 네 귀퉁이의 드러난 바위 */
const CHIPS = [[-5.2, -4.8, 1.5, 1.2], [5.4, 4.6, 1.5, 1.3], [5.2, -5, 1.2, 1], [-5.4, 4.9, 1.2, 1]]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** 무늬 결이 한곳으로 모이는 가는 금. 0 에 가까울수록 금 위다. */
const vein = (wx: number, wz: number, size: number, seed: number) => Math.abs(noise(wx * size + seed, wz * size + seed * 2) - 0.5)
/** 칸마다 하나씩 흩어 놓은 점. 칸 안의 위치와 칸의 난수를 준다. */
const scatter = (x: number, y: number, cell: number) => {
  const [gx, gy] = [Math.floor(x / cell), Math.floor(y / cell)]
  return { id: hash(gx + 17, gy + 5), dx: x - gx * cell - cell / 2 - (hash(gx, gy) - 0.5) * cell * 0.5, dy: y - gy * cell - cell / 2 - (hash(gy, gx) - 0.5) * cell * 0.5 }
}
export const isBlade = (x: number, y: number) => {
  const [gx, gy] = [Math.floor(x / 8), Math.floor(y / 8)]
  const [bx, by] = [x - gx * 8 - Math.floor(hash(gx, gy) * 5), y - gy * 8 - Math.floor(hash(gy, gx) * 5)]
  return hash(gx + 9, gy) > 0.5 && by >= 0 && by < 3 && (bx === 0 || bx === 2 || (bx === 1 && by === 2))
}
/** 둘레를 빽빽하게 채우는 자리. from 은 가운데에서 좌우로 비워 둘 거리 */
const grove = (from: number, gap = 2.3): Place[] => {
  const spots: Place[] = []
  for (let z = -21; z <= 14; z += 2)
    for (let x = -24; x <= 24; x += gap) {
      const p = { x: x + (hash(x, z) - 0.5) * 1.2, z: z + (hash(z, x) - 0.5) * 0.8 }
      if (Math.max(Math.abs(p.x) - from, -p.z - 10.6) > 0) spots.push(p)
    }
  return spots
}

// ── 소품을 만드는 틀 ──────────────────────────────────

/** 위에서 아래로 쌓은 둥근 마디. [반너비, 높이, 색(테두리, 어두운 것, 중간, 밝은 것)] */
const stack = (parts: [number, number, string[]][], head = 0, extra?: (s: Sprite, mid: number) => void) => (): Sprite => {
  const half = Math.max(...parts.map((p) => p[0]), extra ? 9 : 0)
  const s = sprite(half * 2, head + parts.reduce((n, p) => n + p[1], 0))
  let y = head
  for (const [w, h, tones] of parts) {
    const [line, low, mid, lit] = tones.map(s.ink)
    line(half - w, y, w * 2, h)
    for (let x = 1; x < w * 2 - 1; x++) (x < w * 0.55 ? lit : x < w * 1.35 ? mid : low)(half - w + x, y + 1, 1, h - 1)
    lit(half - w + 1, y + 1, w * 2 - 2)
    y += h
  }
  extra?.(s, half)
  return s
}
/** 굵은 선을 이은 모양. [x0, y0, x1, y1, 굵기], 색은 테두리, 중간, 밝은 것 */
const strokes = (w: number, h: number, lines: number[][], tones: string[], extra?: (s: Sprite) => void) => (): Sprite => {
  const s = sprite(w, h)
  const inks = tones.map(s.ink)
  for (const pass of [0, 1, 2])
    for (const [x0, y0, x1, y1, t] of lines) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0))
      for (let i = 0; i <= n; i++) {
        const [x, y] = [x0 + ((x1 - x0) * i) / n - t / 2, y0 + ((y1 - y0) * i) / n - t / 2]
        if (pass === 0) inks[0](x - 1, y - 1, t + 2, t + 2)
        else inks[pass](x, y, pass === 1 ? t : Math.max(1, Math.floor(t / 3)), t)
      }
    }
  extra?.(s)
  return s
}
/** 앞면과 윗면이 보이는 상자. 색은 테두리, 어두운 것, 중간, 밝은 것 */
const block = (w: number, h: number, top: number, tones: string[], extra?: (s: Sprite) => void) => (): Sprite => {
  const s = sprite(w, h)
  const [line, low, mid, lit] = tones.map(s.ink)
  line(0, 0, w, h)
  lit(1, 1, w - 2, top)
  mid(1, top + 2, w - 2, h - top - 3)
  low(w - 4, top + 2, 3, h - top - 3)
  low(1, h - 4, w - 2, 3)
  extra?.(s)
  return s
}
/** 모난 수정 세 개. 색은 어두운 것부터 다섯 */
const crystal = (tones: string[], tall = 36) => (): Sprite => {
  const s = sprite(36, tall + 6)
  const inks = tones.map(s.ink)
  const shard = (cx: number, y0: number, y1: number, half: number, lean: number) => {
    for (let y = Math.round(y0); y < y1; y++) {
      const k = (y - y0) / (y1 - y0)
      const w = Math.min(1, k * 3.4) * half * (k > 0.86 ? 1 - (k - 0.86) * 2.4 : 1)
      const mid = cx + lean * (1 - k)
      const [a, b] = [Math.round(mid - w), Math.round(mid + w)]
      for (let x = a; x <= b; x++) inks[x === a || x === b || k > 0.97 ? 0 : x < mid - w * 0.25 ? (k < 0.3 ? 4 : 3) : x < mid + w * 0.4 ? (k < 0.24 ? 3 : 2) : 1](x, y)
    }
  }
  shard(9, tall * 0.48, tall + 3, 5, -5)
  shard(27, tall * 0.38, tall + 4, 5, 5)
  shard(18, 1, tall + 6, 7, 0)
  return s
}
const boulder = (tones: string[], w = 30, h = 22) => (): Sprite => {
  const s = sprite(w, h)
  blob(s, w * 0.66, h * 0.62, w * 0.32, h * 0.38, tones)
  blob(s, w * 0.38, h * 0.5, w * 0.37, h * 0.5, tones)
  return s
}
/** 잎이 없는 나무 */
const deadTree = (tones: string[]) =>
  strokes(44, 52, [[22, 50, 21, 30, 7], [21, 32, 24, 18, 5], [24, 20, 20, 6, 3], [22, 30, 9, 20, 4], [10, 21, 4, 10, 2], [12, 22, 13, 11, 2], [23, 25, 35, 15, 4], [34, 16, 40, 8, 2], [33, 17, 32, 6, 2], [18, 49, 13, 50, 3], [26, 49, 32, 50, 3]], tones)
const flameOn = (s: Sprite, x: number, y: number, [low, mid, high, core]: string[]) =>
  stamp(s, ['....a.....', '...aa..a..', '..aba.aa..', '..abbaba..', '.abbcbbba.', '.abccccba.', '.abcddcba.', '..abddba..', '...abba...'], { a: low, b: mid, c: high, d: core }, x, y)
const lampPost = (metal: string[], glow: string[]) =>
  strokes(24, 62, [[9, 60, 9, 8, 3], [9, 8, 17, 5, 2], [5, 60, 13, 60, 3]], metal, (s) => {
    blob(s, 17, 12, 6, 6, glow)
  })

// ── 전기: 발전소 ──────────────────────────────────────

const STEEL = ['#14181f', '#2c343f', '#465260', '#748392']
const VOLT = ['#4a3a10', '#b08a1c', '#e0b830', '#fff08a']
const coil = stack([[6, 4, VOLT], [3, 3, STEEL], [8, 4, VOLT], [3, 3, STEEL], [8, 4, VOLT], [3, 3, STEEL], [8, 4, VOLT], [4, 8, STEEL], [11, 9, STEEL]], 14, (s, mid) => {
  blob(s, mid, 8, 6.5, 6.5, ['#6a5210', '#b08a1c', '#e0b830', '#ffe45c', '#fffbd0'])
  // 공에서 튀는 전기
  for (const [x, y] of [[-9, 2], [-8, 3], [-9, 4], [-7, 5], [8, 1], [7, 2], [8, 3], [6, 4]]) s.ink('#fffbd0')(mid + x, y, 2, 1)
})
const generator = block(38, 34, 7, STEEL, (s) => {
  for (let x = 1; x < 37; x++) for (let y = 28; y < 33; y++) s.ink(Math.floor((x + y) / 4) % 2 ? '#e0b830' : '#1a1a1e')(x, y)
  s.ink('#14181f')(5, 12, 18, 12)
  for (const [i, c] of ['#58e08c', '#ffe45c', '#58e08c', '#4cc8f0', '#ffe45c', '#e4604e'].entries()) s.ink(c)(7 + (i % 3) * 5, 14 + Math.floor(i / 3) * 5, 3, 3)
  for (const y of [12, 15, 18, 21]) s.ink('#14181f')(26, y, 7, 2)
})
const pylon = strokes(40, 64, [[9, 62, 17, 8, 2], [31, 62, 23, 8, 2], [10, 56, 29, 42, 1], [30, 56, 11, 42, 1], [13, 40, 27, 26, 1], [27, 40, 13, 26, 1], [4, 14, 36, 14, 2], [7, 26, 33, 26, 2], [17, 8, 23, 8, 2]], ['#14181f', '#5c6b7a', '#9aa9b6'], (s) => {
  for (const [x, y] of [[4, 15], [36, 15], [7, 27], [33, 27]]) s.ink('#ffe45c')(x - 1, y, 3, 4)
})
const PLATE = pal('#1d232c', '#28303b', '#323c48', '#3d4856', '#4c5967')
const power: GameMap = {
  sky: '#1d232c',
  type: 'electric',
  line: '#fff3a0',
  ground: scene({
    icon: electricIcon,
    floor: { inner: pal('#7f8288', '#8b8e93', '#979a9e', '#a5a8ab'), outer: pal('#5a6068', '#666c74', '#727880'), spread: 0.02, rock: pal('#4a4f57', '#686e76', '#747a82', '#82888f'), rocks: CHIPS },
    mark: ['#8f6c12', '#c49a24', '#d6ac34', '#e8c450'],
    deck: {
      top: pal('#39414c', '#434c58', '#4e5865', '#5f6a78'), seam: rgb('#272d36'), size: [32, 16], trim: pal(...VOLT), wall: pal('#12151b', '#232a34', '#2f3843', '#414c59'),
      over: (x, y, _wx, _wz, d) => (d < -0.5 && d > -0.78 ? rgb(Math.floor((x + y) / 6) % 2 ? '#e0b830' : '#1a1a1e') : null),
    },
    bench: ['#14181f', '#2c343f', '#4a5766', '#ffe45c', '#35404c'],
    out: (x, y, wx, wz, d) => {
      const dim = 1 - clamp((d - 4) / 12) * 0.45
      // 바닥에 묻힌 전선. 군데군데 밝은 전기가 지나간다.
      const cable = Math.min(...[10.9, 13.9].map((c) => Math.abs(Math.abs(wx) - c)), Math.abs(wx) > 10.9 ? Math.min(...[-7, -2.4, 2.8, 8].map((c) => Math.abs(wz - c))) : 9, wz < 0 ? Math.abs(wz + 10) : 9)
      if (cable < 0.1) return noise(wx * 0.8, wz * 0.8 + 11) > 0.52 ? rgb('#fffbd0') : rgb('#e0b830')
      if (cable < 0.2) return rgb('#8a6a14')
      if (cable < 0.34) return PLATE[0]
      const b = slab(x, y, 48, 24)
      const [ex, ey] = [(x + (Math.floor(y / 24) % 2 ? 24 : 0)) % 48, y % 24]
      const rivet = (ex === 4 || ex === 44) && (ey === 4 || ey === 20)
      const c = b.seam ? PLATE[0] : rivet ? rgb('#8492a0') : b.lit ? PLATE[4] : b.low ? PLATE[1] : ramp(PLATE.slice(1, 4), b.id * 0.7 + noise(wx * 1.4, wz * 1.4) * 0.35, x, y)
      return times(mix(c, rgb('#d8b030'), clamp(0.9 - cable) * 0.28), dim)
    },
  }),
  props: [
    { art: brazier(['#14181f', '#343e4a', '#8a6c18', '#ffe45c'], ['#3c8ce0', '#6cc8ff', '#fff08a', '#ffffff']), at: CORNERS },
    { art: coil, at: at([-11.9, -6.4], [-12.3, 2.2], [12, 3.2], [11.6, 9.3], [13, -6.6], [-15.6, 7]) },
    { art: generator, at: at([-11.6, 9.2], [12.5, -1.6], [-15.2, -2], [15.8, 5.6], [16, -8]) },
    { art: pylon, at: at([-14.4, -7.4], [15.2, 1], [-13.6, 6.2], [-17.6, 2.4], [5, -11], [-5, -11]) },
  ],
  mons: crew('galvantula', 'raichu', 'electivire', 'arctozolt', 'emolga', 'pachirisu'),
}

// ── 얼음: 얼어붙은 호수 ───────────────────────────────

const ICE = pal('#3f7fae', '#5c9cc6', '#7cb7d8', '#9dcfe6', '#c4e6f2', '#eefaff')
const SNOW = pal('#a8c8de', '#c4dcea', '#dcebf4', '#eef6fa', '#ffffff')
const GLACIER = ['#2f6a9a', '#4f94c0', '#7cbcdc', '#b0e0f0', '#f2fcff']
const igloo = (): Sprite => {
  const s = sprite(52, 34)
  blob(s, 26, 32, 25, 31, ['#5c8cb0', '#a8c8de', '#cfe2ee', '#e8f3f8', '#ffffff'])
  for (const y of [9, 17, 25]) for (let x = 3; x < 49; x++) if (s.ctx.getImageData(x, y, 1, 1).data[3]) s.ink('#9cc0d8')(x, y)
  for (let i = 0; i < 9; i++) s.ink('#9cc0d8')(7 + i * 5 + (i % 2) * 2, 10 + (i % 3) * 8, 1, 7)
  blob(s, 26, 34, 11, 16, ['#5c8cb0', '#a8c8de', '#cfe2ee', '#e8f3f8', '#ffffff'])
  blob(s, 26, 36, 7, 13, ['#16304a', '#1f4160', '#1f4160', '#1f4160', '#1f4160'])
  return s
}
const lake: GameMap = {
  sky: '#9dcfe6',
  type: 'ice',
  line: '#f6fdff',
  ground: scene({
    icon: iceIcon,
    floor: { inner: pal('#7ba6c4', '#88b2cd', '#97bed6', '#a8cbdf'), outer: pal('#b0cee0', '#c0d9e7', '#d0e4ee'), spread: 0.04, rock: pal('#5a8cb0', '#7cb0d0', '#8cbedb', '#a0cee6'), rocks: CHIPS },
    mark: ['#2f6a9c', '#427fb0', '#508dbd', '#629cca'],
    deck: {
      top: pal('#7c9cb6', '#8caac2', '#9cb8cd', '#b6cedd'), seam: rgb('#5c7c98'), size: [28, 14], trim: pal('#3f6f98', '#8cc0dc', '#c4e6f2', '#ffffff'), wall: pal('#2c5478', '#4c7ea4', '#68a0c4', '#a0d0e8'),
      // 단 위에 쌓인 눈
      over: (x, y, wx, wz, d) => (noise(wx * 1.1 + 3, wz * 1.1) + clamp(d + 1.3) * 0.5 > 0.98 ? ramp(SNOW.slice(1), 0.4 + noise(wx * 3, wz * 3) * 0.6, x, y) : null),
    },
    bench: ['#2c5478', '#5c8cb0', '#9cc8e0', '#ffffff', '#7cb0d0'],
    out: (x, y, wx, wz) => {
      const bank = shelf(wx, wz, 2.9)
      const drift = noise(wx * 0.9, wz * 0.9 + 40)
      if (bank > 0) {
        if (bank < 0.16) return SNOW[0]
        if (hash(x, y) > 0.994) return ICE[3]
        return ramp(SNOW, 0.42 + drift * 0.5 + clamp(bank / 3) * 0.15, x, y, 0.7)
      }
      // 얼음 사이로 드러난 물
      const hole = noise(wx * 0.42 + 31, wz * 0.42 + 7)
      if (-bank > 1 && hole > 0.7) return hole < 0.715 ? SNOW[3] : hole < 0.735 ? ICE[1] : ramp(pal('#1c4a74', '#26608c', '#3478a4'), noise(wx * 1.5, wz * 3), x, y)
      const crack = Math.min(vein(wx, wz, 0.5, 9), vein(wx, wz, 0.9, 23))
      if (crack < 0.008) return SNOW[4]
      if (crack < 0.018) return ICE[1]
      // 눈이 얇게 쓸린 얼음
      if (drift > 0.68) return ramp(SNOW.slice(0, 3), drift - 0.3, x, y, 0.9)
      const shine = (x + y * 2) % 46 < 3 && noise(wx * 0.7 + 3, wz * 0.7) > 0.56
      return shine ? ICE[5] : ramp(ICE.slice(1, 5), 0.25 + noise(wx * 0.5 + 8, wz * 0.5) * 0.75, x, y, 0.7)
    },
  }),
  props: [
    { art: brazier(['#2c5478', '#68a0c4', '#a0d0e8', '#ffffff'], ['#2f7fc8', '#5cb8f0', '#b4ecff', '#ffffff']), at: CORNERS },
    { art: () => treeSprite(['#2f6078', '#6fa4b8', '#b8d8e4', '#e2f0f5', '#ffffff']), at: grove(14.6, 2.6).filter((p) => hash(p.x, p.z) > 0.35).concat(at([-13, 9.6], [12.6, 8.6], [-12.8, -7.6])) },
    { art: crystal(GLACIER, 40), at: at([-12.2, 2.4], [12.4, -2.2], [13.2, 4.2], [11.6, -8], [-13.6, -2.8]) },
    { art: crag(GLACIER, ['#ffffff', '#c4e6f2']), at: at([-12.6, 7], [14.6, 1.4], [-15, 3]) },
    { art: igloo, at: at([12.9, 11], [-16, -4.6]) },
  ],
  mons: crew('aurorus', 'weavile', 'abomasnow', 'lapras', 'jynx', 'arctozolt'),
}

// ── 격투: 도장 ────────────────────────────────────────

const WOOD = pal('#5a3826', '#74492f', '#8a5a3a', '#a06c46', '#b88458')
const BEAM = ['#2c1a16', '#5a3826', '#84553a', '#b07a50']
const RED = ['#4a1618', '#8c2c28', '#bc4236', '#e4705a']
const sandbag = strokes(30, 58, [[5, 56, 5, 4, 3], [4, 4, 20, 4, 3], [2, 56, 12, 56, 3], [20, 5, 20, 14, 1]], [BEAM[0], BEAM[2], BEAM[3]], (s) => {
  const [line, low, mid, lit] = RED.map(s.ink)
  line(13, 14, 15, 32)
  mid(14, 15, 13, 30)
  lit(15, 16, 4, 28)
  low(24, 16, 3, 28)
  for (const y of [21, 37]) s.ink('#f0dcb8')(14, y, 13, 3)
})
const dummy = strokes(34, 46, [[17, 44, 17, 12, 6], [5, 20, 29, 20, 4], [11, 44, 23, 44, 3]], ['#3c2618', '#c49a5c', '#ecc98c'], (s) => {
  blob(s, 17, 8, 7, 7, ['#3c2618', '#9a7440', '#c49a5c', '#e0bb7c', '#f8e0a8'])
  for (const y of [25, 31]) s.ink('#a83a30')(14, y, 7, 2)
  s.ink('#3c2618')(14, 7, 2, 2)
  s.ink('#3c2618')(19, 7, 2, 2)
})
const drum = stack([[15, 26, RED], [9, 5, BEAM]], 0, (s, mid) => {
  blob(s, mid, 13, 11, 11, ['#7a5230', '#dcc49c', '#ecd8b4', '#f6e8cc', '#fff8e4'])
  for (const a of [-4, 0, 4]) s.ink('#4a1618')(mid + a - 1, 10 + (a ? 3 : 0), 3, 3)
})
const scroll = block(24, 46, 2, ['#2c1a16', '#d8c49c', '#f2e4c4', '#a83a30'], (s) => {
  s.ink('#a83a30')(1, 42, 22, 3)
  // 붓으로 그린 몬스터볼
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
    const r = Math.hypot(x, y)
    if ((r < 7.4 && r > 5.4) || (r < 6 && Math.abs(y) < 1) || r < 2.4) s.ink('#2c1a16')(12 + x, 21 + y)
  }
})
const dojo: GameMap = {
  sky: '#3a241c',
  type: 'fighting',
  line: '#fff0d0',
  ground: scene({
    icon: fightingIcon,
    floor: { inner: pal('#a8865c', '#b49268', '#c09e74', '#ccac84'), outer: pal('#8c6a48', '#987652', '#a4825c'), spread: -0.02, rock: pal('#8c6a48', '#a4825c', '#b08e68', '#bc9a74'), rocks: [] },
    mark: ['#7c3422', '#a04c34', '#ae5a40', '#bc6a4e'],
    deck: { top: pal('#6b4630', '#7a5238', '#8a5f42', '#9c7050'), seam: rgb('#4a2e20'), size: [48, 8], trim: pal('#4a1618', '#a83a30', '#cf5644', '#f6b088'), wall: pal('#24140f', '#3e261a', '#543526', '#714a34') },
    bench: ['#2c1a16', '#6e2a24', '#b04038', '#f0a080', '#8c2c28'],
    out: (x, y, wx, wz, d) => {
      const dim = 1 - clamp((d - 3) / 12) * 0.4
      // 북쪽 벽: 나무 틀에 종이를 바른 문
      if (wz < -10.6) {
        const [u, v] = [((x % 40) + 40) % 40, (-wz - 10.6) * 16]
        if (v < 5 || u < 4) return rgb(v < 2 ? '#24140f' : u === 1 ? '#a06c46' : '#5a3826')
        return rgb(u % 9 === 4 || Math.floor(v) % 14 === 12 ? '#8a5a3a' : Math.floor(x / 40) % 3 ? '#efdfbc' : '#f8eccf')
      }
      // 다다미
      const [mx, mz] = [Math.abs(wx) - 9.7, (((wz + 20) % 3.9) + 3.9) % 3.9]
      if (mx > 0 && mx < 3.5 && mz < 3.6) {
        const rim = Math.min(mx, 3.5 - mx)
        if (rim < 0.24) return times(rgb(rim < 0.06 ? '#26301f' : '#3f5236'), dim)
        if (mz < 0.07 || mz > 3.53) return times(rgb('#6e7444'), dim)
        return times(ramp(pal('#949a5c', '#a4a968', '#b2b676', '#c0c286'), noise(wx * 1.2, wz * 1.2 + 12) * 0.6 + (y % 2 ? 0.28 : 0.08), x, y, 0.3), dim)
      }
      const [row, board] = [Math.floor(y / 11), Math.floor((x + hash(Math.floor(y / 11), 3) * 90) / 74)]
      if (y % 11 === 0 || Math.floor(x + hash(row, 3) * 90) % 74 === 0) return times(WOOD[0], dim)
      const grain = noise(wx * 0.9 + row * 7, wz * 9)
      return times(y % 11 === 1 ? WOOD[4] : ramp(WOOD.slice(1, 4), hash(row, board) * 0.55 + grain * 0.45, x, y, 0.4), dim)
    },
  }),
  props: [
    { art: brazier(['#24140f', '#5a3826', '#a83a30', '#f6b088'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: sandbag, at: at([-12.4, -6.4], [12.6, 3.4], [-15.4, 4.6], [15.8, -2]) },
    { art: dummy, at: at([-12.4, 2.4], [12.4, -2], [-12.4, 9.4], [-15.2, -1.4], [15.4, 7.4]) },
    { art: drum, at: at([12.6, 9.2], [-15, 9.8], [13, -7.6], [-15.8, -7.4]) },
    { art: scroll, at: at([-9.4, -10.1], [-3.2, -10.1], [3.2, -10.1], [9.4, -10.1], [-14.8, -10.1], [14.8, -10.1]) },
  ],
  mons: crew('medicham', 'lucario', 'pangoro', 'scrafty', 'marshadow', 'infernape'),
}

// ── 독: 독 늪 ─────────────────────────────────────────

const MUD = pal('#2c2a30', '#3c3a3e', '#4c4a48', '#5f5c52', '#767260')
const GOO = pal('#3c1c5c', '#522878', '#6c3894', '#8a50b0', '#ac74cc', '#d8a8ec')
const VILE = ['#3c1c5c', '#6c3894', '#9c5cc0', '#c88ce0', '#f4d4ff']
const barrel = stack([[10, 7, ['#1c1a20', '#4c4a50', '#6a6870', '#96949c']], [10, 8, ['#2c1440', '#5a2c7c', '#7c42a4', '#a868cc']], [10, 7, ['#1c1a20', '#4c4a50', '#6a6870', '#96949c']]], 4, (s, mid) => {
  blob(s, mid - 2, 4, 7, 4, VILE)
  s.ink('#9c5cc0')(mid - 6, 6, 3, 12)
  s.ink('#c88ce0')(mid - 6, 6, 1, 10)
})
const swamp: GameMap = {
  sky: '#2c2a30',
  type: 'poison',
  line: '#f0c8ff',
  ground: scene({
    icon: poisonIcon,
    floor: { inner: pal('#85788a', '#918495', '#9d90a0', '#ab9fad'), outer: pal('#585a50', '#64665a', '#707264'), spread: 0.06, rock: pal('#544c5a', '#736a78', '#7f7684', '#8d8492'), rocks: CHIPS },
    mark: ['#54297a', '#7544a0', '#8351ae', '#9462be'],
    deck: {
      top: pal('#4c4854', '#585460', '#64606c', '#7a7682'), seam: rgb('#34303c'), size: [28, 14], trim: pal('#34184c', '#6c3894', '#9c5cc0', '#dca8f4'), wall: pal('#1a1620', '#2f2a38', '#3e3848', '#544c60'),
      // 단 위로 기어오른 독
      over: (x, y, wx, wz, d) => {
        const n = noise(wx * 0.9 + 44, wz * 0.9) + noise(wx * 3, wz * 3) * 0.2 + clamp(d + 1.2) * 0.25
        return n < 0.98 ? null : n < 1 ? GOO[1] : ramp(GOO.slice(2, 5), (n - 0.98) * 3, x, y)
      },
    },
    bench: ['#1a1620', '#3c2850', '#6c4690', '#d09cec', '#543670'],
    out: (x, y, wx, wz) => {
      const isle = shelf(wx, wz, 3.2)
      if (isle > 0) {
        if (isle < 0.14) return GOO[0]
        if (isle < 0.3) return GOO[3]
        const puddle = noise(wx * 0.8 + 70, wz * 0.8)
        if (puddle > 0.76) return puddle < 0.78 ? GOO[1] : ramp(GOO.slice(2, 5), (puddle - 0.76) * 3, x, y)
        return ramp(MUD, 0.3 + noise(wx * 1.3, wz * 1.3) * 0.5 + (isBlade(x, y) ? 0.25 : 0), x, y, 0.7)
      }
      // 부글거리는 거품
      const b = scatter(x, y, 22)
      const [r, size] = [Math.hypot(b.dx, b.dy), 2 + b.id * 5]
      if (b.id > 0.55 && r < size) return r > size - 1.2 ? GOO[5] : b.dx < 0 && b.dy < 0 && r > size - 3 ? GOO[5] : GOO[4]
      if (-isle < 0.12) return GOO[5]
      if (-isle < 0.26) return GOO[4]
      const swirl = noise(wx * 0.5 + noise(wx * 0.9, wz * 0.9) * 2.4, wz * 0.9 + 15)
      return Math.abs(swirl - 0.5) < 0.025 ? GOO[4] : ramp(GOO.slice(0, 4), 0.2 + swirl * 0.75, x, y, 0.7)
    },
  }),
  props: [
    { art: brazier(['#1a1620', '#3e3848', '#6c3894', '#dca8f4'], ['#4c9a3c', '#7cc848', '#c4f070', '#f8ffd0']), at: CORNERS },
    { art: deadTree(['#1c1820', '#4a4048', '#7a6c70']), at: at([-12.4, -6.6], [12.8, 3.6], [-13.4, 8.8], [14.8, -4.4], [-16, 0.6], [16.4, 8]) },
    { art: mushrooms(VILE), at: at([-12, 2.2], [11.8, -2.4], [11.4, 9.4], [-9.8, 9.4], [-12.2, -2.6], [11.4, -7.6], [13.2, 6.4]) },
    { art: barrel, at: at([13, -0.8], [-12.8, 4], [12.8, -7.8]) },
  ],
  mons: crew('clodsire', 'venomoth', 'venusaur', 'nihilego', 'salazzle', 'victreebel'),
}

// ── 땅: 사막 유적 ─────────────────────────────────────

const SAND = pal('#a87844', '#be8e56', '#d0a268', '#e0b67c', '#eecb94', '#f8e0b0')
const CLAY = ['#5a3820', '#946236', '#c08c50', '#dcae6c', '#f6d69a']
const pyramid = (): Sprite => {
  const s = sprite(92, 54)
  const inks = CLAY.map(s.ink)
  for (let y = 0; y < 54; y++) {
    const half = Math.round((y + 2) * 0.84)
    for (let x = -half; x < half; x++) {
      const [ridge, course] = [Math.round(half * 0.22), y % 6]
      const joint = (x + Math.floor(y / 6) * 5 + 200) % 13 === 0
      const tone = x === -half || x === half - 1 || y === 53 ? 0 : x < ridge ? (course === 0 || joint ? 2 : course === 1 ? 4 : 3) : course === 0 || joint ? 0 : 1
      inks[tone](46 + x, y)
    }
  }
  inks[0](28, 40, 13, 14)
  s.ink('#2c1a12')(30, 42, 9, 12)
  return s
}
const cactus = strokes(30, 42, [[14, 40, 14, 6, 7], [14, 25, 4, 25, 4], [4, 25, 4, 15, 4], [14, 20, 25, 20, 4], [25, 20, 25, 9, 4]], ['#1f4a34', '#4a9250', '#90cc68'], (s) => {
  for (let y = 7; y < 38; y += 5) s.ink('#eef4b8')(16, y)
  stamp(s, ['.P.', 'PYP', '.P.'], { P: '#f07890', Y: '#ffe48c' }, 12, 1)
})
const obelisk = stack([[3, 4, CLAY], [5, 7, CLAY], [6, 30, CLAY], [9, 5, CLAY], [11, 6, CLAY]], 0, (s, mid) => {
  for (const [y, w] of [[14, 6], [19, 3], [23, 7], [28, 4], [33, 6]]) s.ink(CLAY[0])(mid - 3, y, w, 2)
})
const ribs = strokes(42, 24, [[4, 20, 36, 20, 2], [9, 20, 7, 8, 2], [7, 8, 12, 3, 2], [18, 20, 16, 6, 2], [16, 6, 21, 2, 2], [27, 20, 25, 8, 2], [25, 8, 30, 4, 2]], ['#6a5440', '#e4d4b4', '#fff8e4'])
const desert: GameMap = {
  sky: '#d0a268',
  type: 'ground',
  line: '#fff6d8',
  ground: scene({
    icon: groundIcon,
    floor: { inner: pal('#b08a5c', '#bc9666', '#c8a272', '#d4b080'), outer: pal('#c49a62', '#d2a870', '#deb67e'), spread: 0.03, rock: pal('#8c6a44', '#a88458', '#b49064', '#c29e72'), rocks: CHIPS },
    mark: ['#6e4522', '#8c5c32', '#98683c', '#a67648'],
    deck: {
      top: pal('#b08654', '#bc9260', '#c89e6c', '#dcb684'), seam: rgb('#8a6238'), size: [28, 14], trim: pal('#6a4426', '#b47c44', '#d8a664', '#f8dca4'), wall: pal('#5a3820', '#8a5c34', '#a47242', '#c89658'),
      over: (x, y, wx, wz, d) => (noise(wx * 0.9 + 12, wz * 0.9) + clamp(d + 1.2) * 0.35 > 1.0 ? ramp(SAND.slice(2, 5), noise(wx * 3, wz * 3), x, y) : null),
    },
    bench: ['#5a3820', '#8a5c34', '#c89658', '#f8dca4', '#a47242'],
    out: (x, y, wx, wz) => {
      // 모래에 반쯤 묻힌 돌바닥
      const ruin = noise(wx * 0.42 + 5, wz * 0.42 + 60)
      if (ruin > 0.63) {
        const b = slab(x, y, 24, 16)
        if (ruin < 0.645) return SAND[5]
        if (b.id > 0.14) return b.seam ? rgb('#8a6238') : ramp(pal('#a87c4c', '#b88c58', '#c89c66', '#dab27c'), b.id * 0.6 + (b.lit ? 0.35 : b.low ? -0.2 : 0.1), x, y, 0.3)
      }
      // 바람이 만든 모래 물결
      const ridge = Math.sin(wz * 2.6 + wx * 0.5 + noise(wx * 0.45, wz * 0.45) * 9)
      const big = noise(wx * 0.22 + 2, wz * 0.3) * 0.5
      if (hash(x >> 1, y >> 1) > 0.995) return SAND[0]
      return ramp(SAND, 0.22 + big + ridge * 0.16 + (ridge > 0.86 ? 0.2 : 0), x, y, 0.7)
    },
  }),
  props: [
    { art: brazier(['#5a3820', '#a47242', '#d8a664', '#f8dca4'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: pyramid, at: at([-15.4, -7.6], [15.6, -5.6], [0, -12]) },
    { art: cactus, at: at([-12.2, 2], [12.4, 3.4], [11.2, 9.4], [-14.6, 5], [14.8, -0.4], [-10.6, -8.2]) },
    { art: obelisk, at: at([12.2, -2.2], [-12.6, -3.2], [-12.4, 9]) },
    { art: ribs, at: at([13.6, 7.2], [-14.8, 0.6], [-10.2, 9.6], [11.4, -8.2]) },
  ],
  mons: crew('golurk', 'excadrill', 'rhyperior', 'seismitoad', 'clodsire', 'swampert'),
}

// ── 비행: 하늘 기둥 꼭대기 ────────────────────────────

const CLOUD = pal('#8cb4dc', '#a8cae8', '#c6def2', '#e2eff9', '#ffffff')
const AIR = pal('#3c78bc', '#4c8ccc', '#62a2da', '#7cb8e6', '#98ccf0')
const MARBLE = ['#5c7894', '#9cb0c4', '#c8d6e2', '#eaf2f8']
const GOLD = ['#6a4c1c', '#b8862c', '#e4b848', '#fff0a8']
const puff = (): Sprite => {
  const s = sprite(58, 30)
  const t = ['#9cc0e2', '#b8d4ee', '#d8e8f6', '#eef6fc', '#ffffff']
  for (const [x, y, rx, ry] of [[14, 19, 13, 9], [44, 20, 13, 8], [22, 13, 12, 11], [36, 14, 13, 12], [29, 21, 18, 8]]) blob(s, x, y, rx, ry, t)
  return s
}
const spire = stack([[4, 5, GOLD], [8, 5, MARBLE], [6, 34, MARBLE], [9, 4, GOLD], [11, 7, MARBLE]], 0, (s, mid) => {
  for (const x of [-3, 1]) s.ink('#9cb0c4')(mid + x, 12, 1, 30)
})
const pennant = strokes(38, 58, [[5, 56, 5, 4, 3]], ['#3c5068', '#c8d6e2', '#ffffff'], (s) => {
  const [line, a, b] = ['#1f4c84', '#4c94dc', '#eaf4fc'].map(s.ink)
  for (let x = 0; x < 28; x++) {
    const [y, h] = [6 + Math.round(Math.sin(x * 0.32) * 2), 18 - Math.round(x * 0.42)]
    line(7 + x, y - 1, 1, h + 2)
    a(7 + x, y, 1, h)
    b(7 + x, y + Math.round(h * 0.36), 1, Math.max(1, Math.round(h * 0.28)))
  }
  s.ink('#e4b848')(3, 1, 5, 4)
})
const sky: GameMap = {
  sky: '#62a2da',
  type: 'flying',
  line: '#ffffff',
  ground: scene({
    icon: flyingIcon,
    floor: { inner: pal('#8ea4b4', '#9ab0be', '#a7bcc8', '#b6c9d4'), outer: pal('#7c94a8', '#889fb2', '#95abbc'), spread: 0, rock: pal('#647c92', '#8098ac', '#8ca4b6', '#9ab0c0'), rocks: CHIPS },
    mark: ['#2f689c', '#4580b4', '#528dc0', '#639dce'],
    deck: { top: pal('#a4b6c6', '#b2c2d0', '#c0ceda', '#d8e3ec'), seam: rgb('#7c94aa'), size: [32, 16], trim: pal('#6a4c1c', '#c4943a', '#eac45c', '#fff4bc'), wall: pal('#48627e', '#7c96ae', '#9cb4c8', '#c8d8e4') },
    bench: ['#48627e', '#5c8cbc', '#8cc0ec', '#ffffff', '#6ca4d8'],
    out: (x, y, wx, wz) => {
      // 단을 받치는 구름. 왼쪽 위가 밝다.
      const thick = (a: number, b: number) => clamp(shelf(a, b, 4) / 3.4, -0.5, 1) * 0.34 + noise(a * 0.5 + 9, b * 0.7) * 0.62 + noise(a * 1.5, b * 1.9) * 0.24
      const t = thick(wx, wz)
      if (t > 0.5) return t < 0.52 ? CLOUD[1] : ramp(CLOUD, 0.66 + (t - thick(wx - 0.34, wz - 0.44)) * 2.6, x, y, 0.7)
      // 아래로 멀리 보이는 엷은 구름
      const low = noise(wx * 0.3 + 50, wz * 0.55)
      if (low > 0.66) return ramp(AIR.slice(2), (low - 0.6) * 3, x, y)
      return ramp(AIR, 0.5 - (wz + 10) * 0.018 + noise(wx * 0.2, wz * 0.25 + 30) * 0.3, x, y, 0.9)
    },
  }),
  props: [
    { art: brazier(['#48627e', '#9cb4c8', '#eac45c', '#fff4bc'], ['#3c8ce0', '#6cc8ff', '#c4f0ff', '#ffffff']), at: CORNERS },
    { art: puff, at: at([-13.2, -7], [13.6, 7.4], [-14.2, 8.8], [14.4, -3.6], [-15.6, 1.4], [16, 2.4], [5.4, -11], [-6, -10.6], [12.4, 10.8]) },
    { art: spire, at: at([-11.8, 2], [11.8, -2.4], [-12, -7], [11.9, 9]) },
    { art: pennant, at: at([12.8, 3], [-12.4, -2.4], [-11.6, 9.4], [12.4, -7.6]) },
  ],
  mons: crew('dragonite', 'pelipper', 'swellow', 'charizard', 'emolga', 'chatot'),
}

// ── 에스퍼: 떠 있는 수정 신전 ─────────────────────────

const COSMOS = pal('#140f30', '#1f1745', '#2e205c', '#462a76', '#6a3a90', '#9a54a8')
const PINK = ['#6a2458', '#b04488', '#e070ac', '#f8a8d0', '#fff0fa']
const LILAC = ['#2a1f4a', '#5c4c88', '#8878b4', '#c0b0e0']
const orb = (): Sprite => {
  const s = sprite(26, 46)
  blob(s, 13, 12, 10, 10, PINK)
  s.ink('#fff0fa')(8, 6, 4, 3)
  // 공을 도는 고리
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2
    if (Math.sin(a) > -0.2) s.ink(i % 3 ? '#f8e08c' : '#fffbe0')(13 + Math.cos(a) * 12, 13 + Math.sin(a) * 4, 2, 1)
  }
  for (let y = 38; y < 42; y++) s.ink(y < 40 ? '#e070ac' : '#6a3a90')(13 - (42 - y) * 2, y, (42 - y) * 4, 1)
  return s
}
const rune = stack([[7, 5, LILAC], [8, 34, LILAC], [11, 6, LILAC]], 0, (s, mid) => {
  stamp(s, ['..PP..', '.P..P.', 'P.PP.P', 'P.PP.P', '.P..P.', '..PP..', '......', '.PPPP.', '...P..', '..P...', '.PPPP.'], { P: '#f8a8d0' }, mid - 3, 12)
})
const crystalMap: GameMap = {
  sky: '#140f30',
  type: 'psychic',
  line: '#ffd8f0',
  ground: scene({
    icon: psychicIcon,
    floor: { inner: pal('#8c7fa8', '#998cb3', '#a699be', '#b5a9ca'), outer: pal('#74689a', '#8074a4', '#8c80ae'), spread: 0.02, rock: pal('#5c5084', '#7c70a0', '#887cac', '#968ab8'), rocks: CHIPS },
    mark: ['#96306c', '#bc4e88', '#c95c96', '#d86ea6'],
    deck: { top: pal('#5c5088', '#685c94', '#7468a0', '#8c80b4'), seam: rgb('#443870'), size: [28, 14], trim: pal('#5c1f4c', '#b04488', '#e478b4', '#ffd0ec'), wall: pal('#1f1745', '#3c2f6a', '#4f4280', '#6c5e9c') },
    bench: ['#1f1745', '#5c3478', '#9c58ac', '#ffc0e8', '#7c4494'],
    out: (x, y, wx, wz) => {
      // 네모 돌이 떠 있는 섬. 바깥쪽 돌은 떨어져 나가 흩어진다.
      const [tx, tz] = [Math.floor(wx / 1.5), Math.floor(wz / 1.5)]
      const [fx, fz] = [wx - tx * 1.5, wz - tz * 1.5]
      const solid = (a: number, b: number) => 4.3 + (hash(a, b) - 0.5) * 3.2 - Math.max(fromDeck(a * 1.5 + 0.75, b * 1.5 + 0.75), 0) > 0
      if (solid(tx, tz)) {
        const rim = Math.min(fx, fz, 1.5 - fx, 1.5 - fz)
        if (rim < 0.07) return rgb(hash(tx, tz + 9) > 0.55 ? '#f8a8d0' : '#443870')
        if (rim < 0.14) return rgb(fx < 0.14 || fz < 0.14 ? '#9c90c4' : '#4c4078')
        const core = hash(tx + 3, tz) > 0.78 && Math.abs(Math.abs(fx - 0.75) + Math.abs(fz - 0.75) - 0.36) < 0.06
        return core ? rgb('#f8a8d0') : ramp(pal('#5c5088', '#6a5e98', '#786ca6', '#887cb4'), hash(tx, tz) * 0.5 + noise(wx * 2, wz * 2) * 0.5, x, y)
      }
      // 섬의 옆면
      if (solid(tx, tz - 1) && fz < 0.75) return fz < 0.08 ? rgb('#f8a8d0') : ramp(pal('#2a1f4a', '#3c2f6a', '#4f4280'), 0.9 - fz * 1.1, x, y)
      const star = hash(x, y)
      if (star > 0.9975) return rgb(star > 0.999 ? '#ffffff' : '#f8c8e8')
      const cloud = noise(wx * 0.28 + noise(wx * 0.5, wz * 0.5) * 1.6, wz * 0.4 + 21)
      return ramp(COSMOS, clamp(cloud * 1.5 - 0.42), x, y, 0.9)
    },
  }),
  props: [
    { art: brazier(['#1f1745', '#4f4280', '#b04488', '#ffd0ec'], ['#8c3cc8', '#d070e8', '#ffb8f0', '#ffffff']), at: CORNERS },
    { art: crystal(PINK, 42), at: at([-12, -6.8], [12.6, 3.4], [-13.2, 8.6], [15, -5.6], [-15.4, -1.4]) },
    { art: crystal(['#2c2c7c', '#4c5cc0', '#78a0e8', '#b0dcfc', '#f4fcff'], 32), at: at([12, -2.2], [-12.4, 3], [11.2, 9.4], [15.4, 6.6]) },
    { art: orb, at: at([-12.2, -2], [13.8, 0], [11.9, -7.4], [-16, 4.8], [4.6, -10.6], [-4.6, -10.6]) },
    { art: rune, at: at([13, 7.6], [-10.6, 9.5], [-14.2, -5.4]) },
  ],
  mons: crew('medicham', 'starmie', 'slowbro', 'armarouge', 'jynx', 'wyrdeer'),
}

// ── 벌레: 거미줄 숲 ───────────────────────────────────

const LITTER = pal('#1f2a1a', '#2c3a20', '#3c4c28', '#506230', '#6a7c3a', '#8c9c4c')
const WEBS = [[-11.6, 2.4, 2.5], [11.9, -3, 2.3], [12, 8.2, 2.7], [-12.2, -7, 2.4], [-11.4, 9.6, 2]]
/** 거미줄 위면 밝기, 아니면 0 */
const webAt = (wx: number, wz: number) => {
  for (const [a, b, r] of WEBS) {
    const [u, v] = [wx - a, (wz - b) * 1.15]
    const d = Math.hypot(u, v)
    if (d > r) continue
    const turn = (Math.atan2(v, u) / Math.PI) * 5 + 10
    const spoke = Math.abs(turn - Math.round(turn))
    // 줄 사이는 안쪽으로 처진다.
    const ring = (d + Math.abs(spoke - 0.5) * -0.24 * d) / 0.46
    if (spoke * d * 0.63 < 0.04 || Math.abs(ring - Math.round(ring)) < 0.08) return 1
  }
  return 0
}
const hive = strokes(34, 50, [[3, 48, 3, 4, 4], [3, 5, 22, 5, 3], [20, 6, 20, 12, 1]], ['#2c2018', '#6a4a30', '#a07850'], (s) => {
  for (const [y, r] of [[15, 6], [21, 9], [28, 10], [35, 8], [41, 5]]) blob(s, 20, y, r, 5, ['#6a4410', '#b87c20', '#dca034', '#f4c458', '#ffe89c'])
  blob(s, 20, 31, 3, 3, ['#2c1a0c', '#2c1a0c', '#2c1a0c', '#2c1a0c', '#2c1a0c'])
})
const cocoon = strokes(22, 44, [[11, 0, 11, 12, 1]], ['#9ca48c', '#dce4cc', '#ffffff'], (s) => {
  blob(s, 11, 27, 8, 16, ['#6c7454', '#a4ac88', '#c8d0ac', '#e4ecc8', '#ffffff'])
  for (let y = 16; y < 40; y += 4) for (let x = 5; x < 17; x++) s.ink('#8c9470')(x, y + Math.round((x - 5) / 4))
})
const web: GameMap = {
  sky: '#1f2a1a',
  type: 'bug',
  line: '#f4ffc0',
  ground: scene({
    icon: bugIcon,
    floor: { inner: pal('#85804f', '#918c5a', '#9d9866', '#aba674'), outer: pal('#56682f', '#627538', '#708342'), spread: 0.08, rock: pal('#565838', '#74764c', '#808258', '#8e9064'), rocks: CHIPS },
    mark: ['#4c5c14', '#64761e', '#708228', '#7e9034'],
    deck: {
      top: pal('#5c5a44', '#68664e', '#747258', '#8a886c'), seam: rgb('#403e2e'), size: [28, 14], trim: pal('#34300f', '#74702a', '#a49c44', '#e0dc8c'), wall: pal('#1c1e14', '#34361f', '#44462c', '#5e603e'),
      over: (x, y, wx, wz, d) => {
        const n = noise(wx * 1.1 + 23, wz * 1.1) + noise(wx * 3, wz * 3) * 0.4 + clamp(d + 1.3) * 0.45
        return n > 1.08 ? ramp(LITTER.slice(2), (n - 1) * 2.2, x, y) : null
      },
    },
    bench: ['#1c1e14', '#4c4c24', '#848438', '#e0e088', '#646428'],
    out: (x, y, wx, wz, d) => {
      const c = ((): RGB => {
        const leaf = scatter(x, y, 11)
        if (leaf.id > 0.72 && Math.abs(leaf.dx) + Math.abs(leaf.dy) * 1.8 < 3) return pal('#8c5a28', '#b07c30', '#9c9c3c', '#6a8c38')[Math.floor(leaf.id * 97) % 4]
        const n = noise(wx * 0.6, wz * 0.6 + 50) * 0.45 + noise(wx * 2.2, wz * 2.2) * 0.25
        return ramp(LITTER, 0.12 + n * 0.85 - clamp(d / 14) * 0.25 + (isBlade(x, y) ? 0.2 : 0), x, y, 0.8)
      })()
      return webAt(wx, wz) ? mix(c, rgb('#f0f6e4'), 0.72) : c
    },
  }),
  props: [
    { art: brazier(['#1c1e14', '#44462c', '#74702a', '#e0dc8c'], ['#6a9c20', '#a0cc34', '#e4f470', '#ffffe0']), at: CORNERS },
    { art: () => treeSprite(['#16241a', '#26401f', '#3c5c28', '#5a7c34', '#88a448']), at: grove(13.5) },
    { art: hive, at: at([-12.4, -2.2], [12.6, 4.4], [-13, 7]) },
    { art: cocoon, at: at([12.4, -5.6], [-13, 4.2], [12.8, 1]) },
    { art: mushrooms(['#5c2014', '#9c3c20', '#d0602c', '#f09848', '#ffe0a0']), at: at([-9.8, 9.2], [11.2, 9.8], [11, -8], [-11.2, -8.2], [13, 7]) },
  ],
  mons: crew('genesect', 'centiskorch', 'volcarona', 'venomoth', 'galvantula', 'golisopod'),
}

// ── 바위: 달맞이산 동굴 ───────────────────────────────

const CAVE = pal('#221e24', '#342e32', '#48403f', '#5e544e', '#766a5e', '#928470')
const STONE = ['#2a2428', '#4c4444', '#6e6460', '#948878', '#c4b698']
const MOON = ['#2c4474', '#4c78b4', '#7cb0e0', '#b8e0f8', '#ffffff']
/** 천장 구멍으로 달빛이 드는 자리 */
const BEAMS = [[-11.6, 2.2, 3], [12, -3.6, 3.2], [11.8, 8, 2.6], [-12, -6.6, 2.4]]
const stalagmite = (): Sprite => {
  const s = sprite(38, 52)
  const inks = STONE.map(s.ink)
  for (const [cx, y0, y1, half] of [[28, 22, 49, 8], [8, 28, 50, 7], [18, 2, 52, 11]])
    for (let y = y0; y < y1; y++) {
      const k = (y - y0 + 1) / (y1 - y0)
      const w = Math.round(half * k ** 1.3 + (Math.floor(y / 5) % 2))
      for (let x = -w; x <= w; x++) inks[Math.abs(x) === w || y === y1 - 1 ? 0 : x < -w * 0.3 ? (k < 0.5 ? 4 : 3) : x < w * 0.35 ? (y % 9 === 0 ? 1 : 2) : 1](cx + x, y)
    }
  return s
}
const cart = block(34, 26, 6, ['#2c1e1a', '#5e4230', '#84603f', '#b48a5c'], (s) => {
  blob(s, 11, 5, 7, 5, MOON)
  blob(s, 22, 5, 8, 5, STONE)
  for (const y of [13, 18]) s.ink('#2c1e1a')(1, y, 32, 1)
  for (const x of [8, 25]) blob(s, x, 22, 4, 4, ['#1a1618', '#4c4444', '#6e6460', '#948878', '#c4b698'])
})
const cave: GameMap = {
  sky: '#221e24',
  type: 'rock',
  line: '#fff4d4',
  ground: scene({
    icon: rockIcon,
    floor: { inner: pal('#8c8272', '#988e7e', '#a49a8a', '#b2a898'), outer: pal('#6a6058', '#766c62', '#82786c'), spread: 0.05, rock: pal('#585048', '#786e62', '#847a6e', '#92887a'), rocks: CHIPS },
    mark: ['#4c4230', '#685c44', '#74684e', '#82765a'],
    deck: { top: pal('#5c544e', '#686058', '#746c62', '#8a8274'), seam: rgb('#403a36'), size: [28, 14], trim: pal('#3c342c', '#7c7058', '#a89a78', '#e0d4a8'), wall: pal('#1e1a1e', '#3a3434', '#4c4440', '#666056') },
    bench: ['#1e1a1e', '#4c4440', '#7c7264', '#d0c4a0', '#5e564c'],
    out: (x, y, wx, wz) => {
      const isle = shelf(wx, wz, 5)
      const moon = Math.max(0, ...BEAMS.map(([a, b, r]) => clamp((1 - Math.hypot(wx - a, (wz - b) * 1.25) / r) * 2.4)))
      let c: RGB
      if (isle < 0) {
        // 층층이 솟은 벽
        const k = (-isle + noise(wx * 0.9, wz * 0.9) * 0.5) % 1.25
        c = k < 0.12 ? CAVE[5] : k < 0.24 ? CAVE[4] : k > 1.08 ? CAVE[0] : ramp(CAVE.slice(0, 4), 0.55 - clamp(-isle / 8) * 0.4 + noise(wx * 2, wz * 2) * 0.3, x, y)
      } else {
        const crack = vein(wx, wz, 0.7, 19)
        const p = scatter(x, y, 13)
        const r = Math.hypot(p.dx, p.dy * 1.3)
        c = isle < 0.3 ? CAVE[0] : crack < 0.012 ? CAVE[0] : p.id > 0.7 && r < 3.4 ? (r > 2.5 ? CAVE[1] : p.dy < 0 ? CAVE[5] : CAVE[4]) : ramp(CAVE.slice(1, 5), 0.2 + noise(wx * 1.2, wz * 1.2) * 0.65, x, y, 0.7)
      }
      return moon ? mix(c, [150, 190, 232], Math.round(moon * 3) * 0.1) : c
    },
  }),
  props: [
    { art: brazier(['#1e1a1e', '#4c4440', '#7c7058', '#e0d4a8'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: stalagmite, at: at([-12.6, -5.6], [13, 3.4], [-13.6, 7.4], [15, -6], [-15.6, 0.4], [15.8, 7.4], [5.6, -10.6], [-6, -10.8]) },
    { art: crystal(MOON, 30), at: at([-12, 2.6], [12.2, -2.4], [11.8, 9.2], [-11.8, -7.8]) },
    { art: boulder(STONE), at: at([-12.6, 9.4], [13.6, 0.2], [11.6, -7.8], [-13.4, -1.8], [14.4, 10]) },
    { art: cart, at: at([-14, 4.6], [13.8, 6]) },
  ],
  mons: crew('aggron', 'diancie', 'rhyperior', 'nihilego', 'cradily', 'aurorus'),
}

// ── 고스트: 포켓몬타워 묘지 ───────────────────────────

const GLOOM = pal('#191a2c', '#232740', '#303852', '#404c62', '#566a72')
const SLATE = ['#1e1c2c', '#4a4860', '#6e6c84', '#a09eb0']
const SOUL = ['#4c2c8c', '#7c4cc8', '#b48cf0', '#f0e4ff']
const tomb = (): Sprite => {
  const s = sprite(26, 34)
  const [line, low, mid, lit] = SLATE.map(s.ink)
  for (let y = 0; y < 28; y++) {
    const w = y < 10 ? Math.round(Math.sqrt(1 - ((10 - y) / 10.5) ** 2) * 10) : 10
    line(13 - w, y, w * 2, 1)
    if (y && w > 1) mid(14 - w, y, w * 2 - 2, 1)
    if (y && w > 3) lit(14 - w, y, 2, 1)
    if (w > 4) low(13 + w - 4, y, 3, 1)
  }
  line(0, 27, 26, 7)
  mid(1, 28, 24, 5)
  lit(1, 28, 24, 1)
  // 새겨진 몬스터볼
  stamp(s, ['..KKKK..', '.K....K.', 'K......K', 'KKKKKKKK', 'K......K', '.K....K.', '..KKKK..'], { K: SLATE[0] }, 9, 8)
  const moss = ['#34503c', '#547a50'].map(s.ink)
  for (let x = 1; x < 25; x++) moss[x % 2](x, 27, 1, 1 + Math.floor(hash(x, 8) * 4))
  return s
}
const wisp = (): Sprite => {
  const s = sprite(14, 30)
  flameOn(s, 2, 2, SOUL)
  return s
}
const ironFence = (): Sprite => {
  const s = sprite(32, 24)
  const [line, lit] = ['#14121e', '#5c5a78'].map(s.ink)
  for (const y of [7, 18]) line(0, y, 32, 3)
  for (let x = 2; x < 32; x += 6) {
    line(x, 3, 3, 21)
    lit(x, 4, 1, 19)
    line(x + 1, 0, 1, 3)
    line(x, 2, 3, 1)
  }
  return s
}
const graves: GameMap = {
  sky: '#191a2c',
  type: 'ghost',
  line: '#e8d8ff',
  ground: scene({
    icon: ghostIcon,
    floor: { inner: pal('#7c7288', '#887e94', '#948aa0', '#a298ac'), outer: pal('#525a6a', '#5e6676', '#6a7282'), spread: 0.05, rock: pal('#4c465c', '#6a647a', '#767086', '#847e92'), rocks: CHIPS },
    mark: ['#3a2054', '#543470', '#60407c', '#6e4c8a'],
    deck: {
      top: pal('#4a4860', '#54526a', '#605e76', '#767488'), seam: rgb('#343248'), size: [28, 14], trim: pal('#2a1c44', '#5c4488', '#8c6cc0', '#dcc4ff'), wall: pal('#14121e', '#2a283c', '#38364c', '#504e66'),
      over: (x, y, wx, wz, d) => (noise(wx * 1.2 + 9, wz * 1.2) + noise(wx * 3, wz * 3) * 0.35 + clamp(d + 1.3) * 0.4 > 1.12 ? ramp(pal('#2c4438', '#3c5c48', '#547a58'), noise(wx * 4, wz * 4), x, y) : null),
    },
    bench: ['#14121e', '#342c50', '#5c4c84', '#ccb4f4', '#443868'],
    out: (x, y, wx, wz, d) => {
      const c = ((): RGB => {
        // 무덤 사이로 난 돌길
        const b = slab(x, y, 22, 14)
        const path = Math.abs(Math.abs(wx) - 10) < 1.1 || (Math.abs(wx) > 9 && Math.abs(wz - 3) < 0.8)
        if (path && b.id > 0.25) return b.seam ? GLOOM[0] : ramp(pal('#3c3c54', '#4a4a62', '#5a5a70', '#70708a'), b.id * 0.6 + (b.lit ? 0.35 : b.low ? -0.25 : 0), x, y, 0.3)
        return ramp(GLOOM, 0.16 + noise(wx * 0.7, wz * 0.7 + 50) * 0.4 + noise(wx * 2.2, wz * 2.2) * 0.22 + (isBlade(x, y) ? 0.22 : 0) - clamp(d / 16) * 0.15, x, y, 0.8)
      })()
      // 낮게 깔린 안개
      const fog = noise(wx * 0.32 + 12, wz * 0.95) * 0.7 + noise(wx * 0.9, wz * 2.4) * 0.3
      return fog > 0.54 ? mix(c, [150, 138, 196], Math.floor(clamp((fog - 0.54) * 5) * 3 + 1) * 0.11) : c
    },
  }),
  props: [
    { art: brazier(['#14121e', '#38364c', '#5c4488', '#dcc4ff'], SOUL), at: CORNERS },
    { art: tomb, at: at([-12, -6.6], [-12.4, -2.6], [-12.4, 1.8], [-14.6, -5], [-14.8, 0], [-12.8, 8.4], [-15, 6], [12, -7], [12.2, -2.6], [12.4, 2], [14.6, -4.6], [14.8, 0.2], [12.6, 8.8], [15, 6.4], [-3.4, -10.4], [3.4, -10.4]) },
    { art: deadTree(['#14121e', '#3c3448', '#645a74']), at: at([-13.8, 4], [14, 4.8], [-16.8, -7.4], [16.8, -7.6], [-10.6, 10.4]) },
    { art: wisp, at: at([-11.2, 3.8], [11.6, 4], [-13.4, -4.2], [13.4, -5.2], [-9.4, -7.8], [11, 9.8], [13.6, 7]) },
    { art: ironFence, at: [-17, -15, -13, -11, 11, 13, 15, 17].map((x) => ({ x, z: -9.3 })) },
  ],
  mons: crew('golurk', 'sableye', 'chandelure', 'marshadow', 'mimikyu', 'dhelmise'),
}

// ── 드래곤: 용의 굴 ───────────────────────────────────

const INDIGO = pal('#171a36', '#222850', '#30386a', '#424e84', '#5a6a9c', '#8094b8')
const DEEP = pal('#123a6c', '#185088', '#206ca4', '#3090c0', '#58bcd8', '#a8ecf4')
const SCALE = ['#1c2044', '#3c4880', '#6474ac', '#98a8d4', '#d8e4fa']
/** 목을 세운 용 조각상 */
const dragonStatue = strokes(44, 66, [[20, 54, 28, 46, 9], [28, 46, 27, 38, 8], [27, 38, 18, 32, 8], [18, 32, 16, 24, 7], [16, 24, 20, 17, 7], [20, 16, 32, 17, 6], [32, 18, 37, 20, 4], [18, 14, 12, 6, 2], [22, 13, 19, 4, 2], [14, 56, 32, 56, 7]], [SCALE[0], SCALE[2], SCALE[3]], (s) => {
  s.ink('#ffd85c')(25, 14, 3, 2)
  for (const [x, y] of [[25, 50], [23, 41], [15, 33], [13, 26]]) s.ink(SCALE[4])(x, y, 3, 2)
  const [line, low, mid, lit] = SCALE.map(s.ink)
  line(6, 57, 34, 9)
  mid(7, 58, 32, 7)
  lit(7, 58, 32, 1)
  low(32, 59, 7, 6)
})
const DROPS = [[-12.4, 1], [12, 1.2], [-5, 0.8], [5.2, 0.9]]
const den: GameMap = {
  sky: '#171a36',
  type: 'dragon',
  line: '#d4e4ff',
  ground: scene({
    icon: dragonIcon,
    floor: { inner: pal('#737e98', '#7f8aa3', '#8b96ae', '#9aa4ba'), outer: pal('#545e80', '#606a8c', '#6c7698'), spread: 0.04, rock: pal('#465070', '#626c8c', '#6e7898', '#7c86a4'), rocks: CHIPS },
    mark: ['#283886', '#3e50a4', '#4a5cb0', '#5a6cbe'],
    deck: { top: pal('#424c74', '#4c5680', '#58628c', '#6e789e'), seam: rgb('#2e3658'), size: [28, 14], trim: pal('#5a4010', '#b08430', '#dcb04c', '#fff0a4'), wall: pal('#14162e', '#262e54', '#343e68', '#4a5682') },
    bench: ['#14162e', '#28407c', '#4470b8', '#b4dcfc', '#345894'],
    out: (x, y, wx, wz) => {
      const drop = Math.min(...DROPS.map(([a, w]) => Math.abs(wx - a) / w))
      const up = -wz - 10.2 - Math.abs(noise(wx * 0.5 + 3, 8) - 0.5) * 1.4
      if (up > 0) {
        if (drop < 1) return drop > 0.86 ? DEEP[2] : ramp(DEEP.slice(3), noise(wx * 5, wz * 0.6) * 1.1 - 0.1, x, y)
        const k = (up + noise(wx * 0.8, wz * 0.4) * 0.5) % 1.1
        return ramp(INDIGO, (k < 0.14 ? 0.8 : k > 0.92 ? 0.05 : 0.3) + noise(wx * 2.4, wz * 1.2) * 0.25, x, y)
      }
      const isle = shelf(wx, wz, 3.4)
      if (isle > 0) {
        if (isle < 0.13) return INDIGO[0]
        const crack = vein(wx, wz, 0.7, 27)
        const c = crack < 0.012 ? INDIGO[0] : ramp(INDIGO.slice(1, 5), 0.25 + noise(wx * 1.4, wz * 1.4) * 0.6, x, y, 0.7)
        // 물빛이 비치는 가장자리
        return mix(c, DEEP[4], clamp(1 - isle / 1.1) * 0.3)
      }
      if (-isle < 0.12 + noise(wx * 2, wz * 2) * 0.16) return DEEP[5]
      // 물 위로 나온 징검돌
      const p = scatter(x, y, 44)
      const r = Math.hypot(p.dx, p.dy * 1.4)
      if (p.id > 0.66 && -isle > 0.8 && r < 11) return r > 9.6 ? DEEP[5] : r > 8 ? INDIGO[1] : ramp(INDIGO.slice(2), 0.45 - p.dy * 0.05 + noise(wx * 3, wz * 3) * 0.2, x, y)
      const net = Math.min(vein(wx, wz * 1.5, 0.85, 41), vein(wx, wz * 1.5, 0.85, 63))
      return net < 0.022 ? DEEP[4] : net < 0.045 ? DEEP[3] : ramp(DEEP.slice(0, 4), 0.55 - clamp(-isle / 9) * 0.4 + noise(wx * 0.8, wz * 0.8) * 0.25, x, y, 0.7)
    },
  }),
  props: [
    { art: brazier(['#14162e', '#343e68', '#b08430', '#fff0a4'], ['#4438c0', '#6c7cf0', '#a8d4ff', '#ffffff']), at: CORNERS },
    { art: dragonStatue, at: at([-12.2, -6.2], [12.4, 3.6], [-12.4, 9.2], [14.6, -5.8]) },
    { art: crag(['#14162e', '#2c3460', '#465086', '#6c7cac', '#a4b4d8'], ['#a8ecf4', '#58bcd8']), at: at([-13.8, 1.8], [14, -1.2], [14.2, 8.4], [-15.4, 5.8], [-15, -2.8]) },
    { art: crystal(['#2c1f6c', '#5c44b0', '#8c78e0', '#c4b8fc', '#ffffff'], 30), at: at([12, -2.4], [-12, 2.6], [11.2, 9.4], [11.8, -7.8]) },
  ],
  mons: crew('palkia', 'kingdra', 'turtonator', 'dragonite', 'hydrapple'),
}

// ── 악: 밤의 뒷골목 ───────────────────────────────────

const BRICK = pal('#14141e', '#20202e', '#2c2c3e', '#3a3a4e', '#4c4c62')
const IRON = ['#0e0e16', '#34343f', '#50505e', '#82828f']
const NEON = ['#e04c9c', '#3cc8d8', '#9c5cf0']
const house = (seed: number, wall: string[]) => block(70, 96, 8, wall, (s) => {
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 4; col++) {
      const lit = hash(row + seed, col * 3 + seed) > 0.52
      const [x, y] = [7 + col * 15, 15 + row * 15]
      s.ink('#0e0e16')(x, y, 10, 10)
      s.ink(lit ? '#f4c860' : '#23283c')(x + 1, y + 1, 8, 8)
      if (lit) s.ink('#fff0b4')(x + 1, y + 1, 8, 3)
      s.ink('#0e0e16')(x + 5, y, 1, 10)
    }
  s.ink('#0e0e16')(28, 84, 14, 12)
  s.ink('#3c2c34')(30, 86, 10, 10)
})
const neonSign = (color: string, pale: string) => strokes(34, 44, [[17, 42, 17, 24, 3], [11, 42, 23, 42, 3]], [IRON[0], IRON[2], IRON[3]], (s) => {
  s.ink('#0e0e16')(0, 0, 34, 25)
  s.ink(color)(1, 1, 32, 23)
  s.ink('#14141e')(3, 3, 28, 19)
  stamp(s, ['..AAAAAA..', '.A......A.', 'A........A', 'A...BB...A', 'AAAB..BAAA', 'A...BB...A', 'A........A', '.A......A.', '..AAAAAA..'], { A: color, B: pale }, 5, 8)
  for (const y of [8, 11, 14]) s.ink(pale)(19, y, 9 - (y % 3) * 2, 2)
})
const trash = stack([[4, 3, IRON], [11, 5, IRON], [9, 20, IRON]], 0, (s, mid) => {
  for (const x of [-5, -1, 3]) s.ink(IRON[0])(mid + x, 11, 1, 15)
})
const crate = block(28, 24, 6, ['#1e1414', '#4a3428', '#6c4e38', '#947050'], (s) => {
  for (let i = 0; i < 15; i++) {
    s.ink('#3c281e')(2 + i * 1.6, 8 + i, 3, 1)
    s.ink('#3c281e')(24 - i * 1.6, 8 + i, 3, 1)
  }
})
const LAMPS = at([-11.8, -2.2], [11.9, 3.2], [-12, 8.6], [11.8, -7.2])
const PUDDLES = [[-10.8, 2.6, 1.5, 0], [11.4, -2.2, 1.7, 1], [10.8, 8.4, 1.4, 2], [-11.4, -6, 1.5, 1], [-13.4, 6.2, 1.3, 0]]
const alley: GameMap = {
  sky: '#14141e',
  type: 'dark',
  line: '#ffe4a8',
  ground: scene({
    icon: darkIcon,
    floor: { inner: pal('#77747e', '#837f89', '#8f8b94', '#9d99a1'), outer: pal('#54525e', '#605e6a', '#6c6a76'), spread: 0.02, rock: pal('#484652', '#66646e', '#72707a', '#807e88'), rocks: CHIPS },
    mark: ['#26222c', '#3a3540', '#46414c', '#544e5a'],
    deck: { top: pal('#34344a', '#3e3e54', '#48485e', '#5c5c72'), seam: rgb('#242436'), size: [24, 12], trim: pal('#3c1434', '#8c2c6c', '#d04c98', '#ffb0dc'), wall: pal('#0e0e16', '#1e1e2c', '#2a2a3a', '#3e3e50') },
    bench: ['#0e0e16', '#2c2c44', '#4c4c70', '#f0a0d0', '#3a3a58'],
    out: (x, y, wx, wz, d) => {
      const c = ((): RGB => {
        // 네온이 비치는 물웅덩이
        for (const [a, b, r, hue] of PUDDLES) {
          const w = Math.hypot(wx - a, (wz - b) * 1.5) / r + (noise(wx * 1.6, wz * 1.6) - 0.5) * 0.7
          if (w > 1) continue
          if (w > 0.93) return BRICK[4]
          const wave = Math.sin(wz * 9 + noise(wx * 2, wz * 2) * 5)
          return mix(rgb('#1a1c34'), rgb(NEON[hue]), wave > 0.3 && w < 0.72 ? 0.75 : 0.16)
        }
        const b = slab(x, y, 18, 10)
        if (b.seam) return BRICK[0]
        return ramp(BRICK.slice(1), b.id * 0.55 + (b.lit ? 0.25 : b.low ? -0.15 : 0) + noise(wx * 0.8, wz * 0.8) * 0.25, x, y, 0.4)
      })()
      const lamp = Math.max(0, ...LAMPS.map((l) => 1 - Math.hypot(wx - l.x - 0.5, (wz - l.z) * 1.3) / 3.4))
      return times(mix(c, [244, 200, 104], Math.ceil(lamp * 4) * 0.075), 1 - clamp((d - 5) / 10) * 0.4)
    },
  }),
  props: [
    { art: brazier(['#0e0e16', '#2a2a3a', '#8c2c6c', '#ffb0dc'], ['#b02c80', '#f05cb0', '#ffb0dc', '#ffffff']), at: CORNERS },
    { art: house(1, ['#0e0e16', '#2c2434', '#443850', '#5c4c6a']), at: at([-16.4, -3.4], [16.6, 1.4], [-5.4, -11.4], [16.8, 12]) },
    { art: house(7, ['#0e0e16', '#20283a', '#303c54', '#465472']), at: at([-16.8, 4.4], [16.4, -5], [5.4, -11.4], [-17, 12]) },
    { art: lampPost(['#0e0e16', '#50505e', '#82828f'], ['#b87c20', '#f4c860', '#fce08c', '#fff4c4', '#ffffff']), at: LAMPS },
    { art: neonSign('#3cc8d8', '#d8fcff'), at: at([-12.6, 3.2], [12.8, 9.2]) },
    { art: neonSign('#e04c9c', '#ffd8ec'), at: at([13, -2], [-12.8, -7.2]) },
    { art: trash, at: at([12.8, 5.2], [-13.2, 0], [-9.6, 9.4], [13.2, -5]) },
    { art: crate, at: at([-13.2, 9.6], [11, 10.2], [13.9, 0.2], [-13.6, -4.4]) },
  ],
  mons: crew('incineroar', 'sableye', 'pangoro', 'weavile', 'scrafty', 'cacturne'),
}

// ── 강철: 제철소 ──────────────────────────────────────

const METAL = pal('#262e38', '#36414c', '#485662', '#5c6c78', '#788a96', '#a8b8c0')
const MOLTEN = pal('#9c3414', '#dc6420', '#f89838', '#ffd070', '#fff4c0')
const FRAME = ['#1a2028', '#3c4854', '#607080', '#9cb0bc']
const GEARS = [[-12.2, -2.2, 1.5], [12.2, 3.8, 1.7], [-10.4, 8.9, 1.1], [13.9, 5.9, 1.1], [-13.8, -4.1, 1]]
const furnace = block(46, 48, 8, FRAME, (s) => {
  s.ink(FRAME[0])(8, 18, 28, 26)
  const fire = ['#9c3414', '#dc6420', '#f89838', '#ffd070'].map(s.ink)
  for (let y = 20; y < 42; y++) for (let x = 10; x < 34; x++) fire[clamp(Math.floor((y - 20) / 5.5 + hash(x >> 1, y >> 1) * 1.4 - 0.4), 0, 3)](x, y)
  for (let x = 13; x < 34; x += 6) s.ink(FRAME[0])(x, 20, 2, 22)
  for (const [x, y] of [[3, 12], [41, 12], [3, 42], [41, 42]]) s.ink(FRAME[3])(x, y, 2, 2)
})
const chimney = stack([[8, 5, FRAME], [6, 14, FRAME], [7, 4, ['#3c1414', '#8c2c28', '#bc4236', '#e4705a']], [6, 16, FRAME], [10, 7, FRAME]], 20, (s, mid) => {
  const smoke = ['#5c6874', '#748290', '#90a0ac', '#acbac4', '#ccd6dc']
  blob(s, mid + 3, 5, 6, 5, smoke)
  blob(s, mid - 2, 11, 5, 4.4, smoke)
  blob(s, mid + 1, 17, 4, 3.4, smoke)
})
const ingots = (): Sprite => {
  const s = sprite(36, 22)
  const [line, low, mid, lit] = ['#2c3a46', '#7890a0', '#a8c0cc', '#eef8fc'].map(s.ink)
  for (const [x, y] of [[0, 13], [12, 13], [24, 13], [6, 6], [18, 6], [12, 0]]) {
    line(x, y, 12, 9)
    mid(x + 1, y + 1, 10, 7)
    lit(x + 1, y + 1, 10, 2)
    low(x + 8, y + 3, 3, 5)
  }
  return s
}
const foundry: GameMap = {
  sky: '#262e38',
  type: 'steel',
  line: '#e0f4ff',
  ground: scene({
    icon: steelIcon,
    floor: { inner: pal('#7f8c96', '#8b98a1', '#97a4ac', '#a6b2b9'), outer: pal('#5c6872', '#68747e', '#74808a'), spread: 0, rock: pal('#4c5862', '#6c7882', '#78848e', '#86929b'), rocks: CHIPS },
    mark: ['#2c5c78', '#41768f', '#4d829b', '#5e92aa'],
    deck: { top: pal('#4a5763', '#54626e', '#606e7a', '#76848f'), seam: rgb('#333e49'), size: [32, 16], trim: pal('#2c3a46', '#7890a0', '#b0c6d0', '#f4fcff'), wall: pal('#1a2028', '#2f3a45', '#3e4a56', '#566672') },
    bench: ['#1a2028', '#3c5464', '#6c90a4', '#e0f4ff', '#4c6c80'],
    out: (x, y, wx, wz, d) => {
      // 쇳물이 흐르는 도랑과 그 위의 다리
      const ditch = Math.abs(Math.abs(wx) - 11.3 - Math.sin(wz * 0.3) * 0.2)
      const bridge = Math.abs(((wz + 30.4) % 6.2) - 3.1) < 0.7
      if (ditch < 0.62 && !bridge) {
        if (ditch > 0.5) return METAL[0]
        const flow = noise(wx * 3, wz * 1.1 + 20)
        return ditch > 0.42 ? MOLTEN[1] : ramp(MOLTEN.slice(1), 0.15 + flow * 0.8, x, y)
      }
      const heat = clamp(1 - (ditch - 0.5) / 0.9) * 0.34
      const c = ((): RGB => {
        // 바닥에 박힌 톱니바퀴
        for (const [a, b, r] of GEARS) {
          const [u, v] = [wx - a, wz - b]
          const k = Math.hypot(u, v) / r
          const tooth = Math.cos(Math.atan2(v, u) * 10) > 0 ? 1 : 0.82
          if (k < tooth) return k > tooth - 0.07 || Math.abs(k - 0.34) < 0.05 ? METAL[0] : k < 0.3 ? METAL[1] : ramp(METAL.slice(3), 0.55 - (u + v) / r * 0.4, x, y, 0.4)
        }
        if (bridge && ditch < 0.9) return x % 5 === 0 || y % 5 === 0 ? METAL[4] : METAL[0]
        const b = slab(x, y, 40, 28)
        const [ex, ey] = [(x + (Math.floor(y / 28) % 2 ? 20 : 0)) % 40, y % 28]
        if (b.seam) return METAL[0]
        if ((ex === 4 || ex === 36) && ey % 10 === 4) return METAL[5]
        // 미끄럼을 막는 빗금 무늬
        const tread = b.id > 0.6 && (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 && (x + y) % 4 === 0
        return b.lit ? METAL[4] : tread ? METAL[4] : ramp(METAL.slice(1, 4), b.id * 0.6 + noise(wx * 1.3, wz * 1.3) * 0.35, x, y, 0.5)
      })()
      return times(mix(c, rgb('#f89838'), heat), 1 - clamp((d - 5) / 12) * 0.4)
    },
  }),
  props: [
    { art: brazier(['#1a2028', '#3e4a56', '#7890a0', '#f4fcff'], ['#d8542c', '#f08c34', '#ffcc5c', '#fff6cc']), at: CORNERS },
    { art: furnace, at: at([-14.6, 2], [14.8, -3], [-4.4, -10.9], [4.4, -10.9]) },
    { art: chimney, at: at([-13.4, -6.6], [13.6, -7], [-14.4, 9], [15.2, 8.6], [-16.6, -2]) },
    { art: ingots, at: at([13.4, 0.8], [-13.4, 5.4], [13, 9.6], [-9.8, -8]) },
    { art: crate, at: at([13.4, -4.6], [-12.8, 9.8]) },
  ],
  mons: crew('aggron', 'lucario', 'excadrill', 'genesect', 'tinkaton', 'magearna'),
}

// ── 페어리: 달빛 꽃밭 ─────────────────────────────────

const DUSK = pal('#1f4458', '#2a5a68', '#3a7476', '#509084', '#70ac94', '#9cccac')
const PETALS = [['#f8a8d0', '#fff0c0'], ['#ffffff', '#ffe48c'], ['#d8b0f8', '#fff0c0'], ['#fcc8a8', '#ffffff']]
const moonStone = stack([[13, 7, ['#4c3c6c', '#8c7cac', '#b8a8d4', '#e8dcf8']]], 32, (s, mid) => {
  for (let y = 0; y < 34; y++)
    for (let x = -16; x <= 16; x++) {
      const [r, bite] = [Math.hypot(x, y - 17), Math.hypot(x - 7, y - 14)]
      if (r < 16 && bite > 12) s.ink(r > 14.8 || bite < 13 ? '#a87c34' : x < -8 ? '#fffbe0' : '#ffe48c')(mid + x - 1, y)
    }
})
const pinkTree = () => treeSprite(['#8c3c74', '#c868a0', '#ec94c0', '#fcc0dc', '#fff0f8'])
const moonlit: GameMap = {
  sky: '#1f4458',
  type: 'fairy',
  line: '#fff0fa',
  ground: scene({
    icon: fairyIcon,
    floor: { inner: pal('#a08ca4', '#ac98af', '#b8a4ba', '#c5b3c7'), outer: pal('#58887e', '#669888', '#76a894'), spread: 0.07, rock: pal('#76648a', '#94829f', '#a08eab', '#ae9cb8'), rocks: CHIPS },
    mark: ['#9c3c7c', '#ba5896', '#c766a3', '#d478b2'],
    deck: {
      top: pal('#8c7ca8', '#9888b2', '#a494bc', '#bcaed0'), seam: rgb('#6c5c8c'), size: [28, 14], trim: pal('#8c3c74', '#d880b0', '#f8b4d4', '#fff4fa'), wall: pal('#3c2f5c', '#66568c', '#7c6ca0', '#a292c0'),
      // 단 위로 번진 꽃
      over: (x, y, _wx, _wz, d) => {
        const f = scatter(x, y, 9)
        const r = Math.abs(f.dx) + Math.abs(f.dy)
        return f.id > 0.86 - clamp(d + 1) * 0.12 && d < -0.5 && r < 3 ? rgb(PETALS[Math.floor(f.id * 211) % 4][r < 1 ? 1 : 0]) : null
      },
    },
    bench: ['#3c2f5c', '#8c4c84', '#d080b4', '#fff0fa', '#ac6498'],
    out: (x, y, wx, wz) => {
      // 달이 비치는 연못
      const pond = Math.hypot((wx - 13.2) * 0.85, wz - 1.4) + (noise(wx * 0.8, wz * 0.8) - 0.5) * 1.1
      if (pond < 2.4) {
        if (pond > 2.24) return rgb('#e8dcf8')
        const moon = Math.hypot(wx - 13.1, (wz - 1.2) * 1.2)
        if (moon < 0.85 && !(Math.floor(y / 3) % 3 === 0 && moon > 0.4)) return rgb('#fff8d4')
        return y % 9 === 3 && hash(Math.floor(x / 12), Math.floor(y / 9)) > 0.5 ? rgb('#8cc4e0') : ramp(pal('#2c5c94', '#3c74ac', '#5490c0'), pond / 2.6, x, y)
      }
      // 꽃은 무리 지어 핀다.
      const bed = noise(wx * 0.5 + 33, wz * 0.5)
      const f = scatter(x, y, 9)
      const r = Math.abs(f.dx) + Math.abs(f.dy)
      if (f.id > 1.16 - bed && r < 3.2) {
        const [petal, heart] = PETALS[Math.floor(noise(wx * 0.3 + 5, wz * 0.3 + 5) * 7 + f.id * 2) % 4]
        return rgb(r < 1.1 ? heart : petal)
      }
      if (hash(x, y) > 0.9985) return rgb('#fffbe0')
      return ramp(DUSK, 0.16 + noise(wx * 0.6, wz * 0.6 + 50) * 0.5 + noise(wx * 2.2, wz * 2.2) * 0.2 + (isBlade(x, y) ? 0.18 : 0), x, y, 0.8)
    },
  }),
  props: [
    { art: brazier(['#3c2f5c', '#7c6ca0', '#d880b0', '#fff4fa'], ['#d85ca4', '#f89ccc', '#ffdcec', '#ffffff']), at: CORNERS },
    { art: pinkTree, at: grove(14.4, 2.7).filter((p) => Math.hypot(p.x - 13.2, p.z - 1.4) > 3.6).concat(at([-12.8, -6.4], [12.8, -4.8], [-13.2, 8.4], [12.9, 8.6])) },
    { art: moonStone, at: at([-12.4, 1.8], [11.4, 9.8]) },
    { art: mushrooms(['#8c3c74', '#d06ca4', '#f49cc4', '#fcd0e4', '#ffffff']), at: at([-11.8, -2.4], [11.6, 4], [-9.6, 9.6], [11.2, -7.4], [-13, 4.2]) },
    { art: blossom('#f8a8d0', '#c868a0'), at: at([-11.6, 7.8], [11.4, -2.4], [-11, -7.2], [11.8, 6.8]) },
    { art: blossom('#ffffff', '#c8b8e0'), at: at([-12.8, -0.4], [12.4, -7.8], [-11.4, 9.9], [9.6, 9.8]) },
  ],
  mons: crew('diancie', 'mimikyu', 'sylveon', 'tinkaton', 'magearna'),
}

export const TYPE_MAPS: Record<string, GameMap> = { power, lake, dojo, swamp, desert, sky, crystal: crystalMap, web, cave, graves, den, alley, foundry, moonlit }
