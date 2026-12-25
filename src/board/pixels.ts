import * as THREE from 'three'
import { type Sprite, sprite, stamp } from './canvas'

/** 1칸(월드 1)을 도트 16개로 그린다. 땅, 나무, 캐릭터가 모두 같은 크기의 도트를 쓴다. */
export const PX = 16

export function pixelTexture(canvas: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  t.anisotropy = 8
  return t
}

// ── 나무 ─────────────────────────────────────────────

const LEAF = ['#1d5144', '#2b7550', '#3f9a58', '#64ba62', '#98d974']

/** 잎 덩어리를 아래에서 위로 쌓은 나무. 왼쪽 위에서 빛을 받는다. */
export function treeSprite(): Sprite {
  const s = sprite(34, 46)
  const { ink } = s
  // 줄기
  ink('#4a3230')(12, 36, 10, 9)
  ink('#8a5a40')(13, 36, 8, 8)
  ink('#b37c52')(14, 37, 3, 7)
  ink('#4a3230')(10, 43, 14, 2)
  ink('#8a5a40')(12, 42, 10, 2)
  const rows: [number, number, number[]][] = [
    // y, 반지름, 가운데에서 떨어진 거리
    [34, 6.4, [-10, 10, -3.5, 3.5]],
    [27, 6.6, [-9, 9, 0]],
    [20, 6.4, [-6.5, 6.5, 0]],
    [13, 6.2, [-3.6, 3.6]],
    [8, 5.6, [0]],
  ]
  for (const [cy, r, xs] of rows)
    for (const dx of xs) {
      const cx = 16.5 + dx
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const [u, v] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / (r * 0.92)]
          const d = Math.hypot(u, v)
          if (d > 1) continue
          const light = -u * 0.55 - v * 0.85
          const tone = d > 0.84 && light < 0.25 ? 0 : light > 0.62 ? 4 : light > 0.22 ? 3 : light > -0.35 ? 2 : 1
          ink(LEAF[tone])(x, y)
        }
    }
  outline(s, LEAF[0])
  return s
}

/** 바깥 둘레에 한 도트 테두리를 두른다. */
function outline({ ctx, canvas, ink }: Sprite, color: string) {
  const { width: w, height: h } = canvas
  const { data } = ctx.getImageData(0, 0, w, h)
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0
  const dot = ink(color)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) dot(x, y)
}

// ── 풀숲, 울타리, 표지판 ──────────────────────────────

export function tallGrassSprite(): Sprite {
  const s = sprite(16, 16)
  const rows = [
    '...D.......D....',
    '..DHD..D..DHD..D',
    'D.DHD.DHD.DHD.DH',
    'HDDLDDHLDDLHDDHL',
    'LHDLDHLDDHLDDHLD',
    'DLHLHLDMDLHLHLDM',
    'MDLLLDMMMDLLLDMM',
    'MMDLDMMDMMDLDMMD',
    'DMMDMMD.DMMDMMD.',
  ]
  const colors = { D: '#2a6d4c', M: '#3b8d55', L: '#58ad5e', H: '#90d472' }
  stamp(s, rows, colors, 0, 0)
  stamp(s, rows.map((r) => r.slice(6) + r.slice(0, 6)), colors, 0, 7)
  return s
}

export function fenceSprite(): Sprite {
  const s = sprite(16, 15)
  const [dark, wood, light] = ['#6d6474', '#d9d5cf', '#fbf8ef'].map(s.ink)
  for (const y of [4, 9]) {
    dark(0, y, 16, 4)
    wood(0, y + 1, 16, 2)
    light(0, y + 1, 16, 1)
  }
  for (const x of [1, 9]) {
    dark(x, 0, 6, 15)
    wood(x + 1, 1, 4, 13)
    light(x + 1, 1, 2, 12)
  }
  return s
}

export function signSprite(): Sprite {
  const s = sprite(18, 18)
  const [dark, wood, light, line] = ['#4a3230', '#b37c52', '#e0b07a', '#8a5a40'].map(s.ink)
  dark(7, 10, 5, 8)
  wood(8, 11, 3, 6)
  dark(1, 0, 16, 12)
  wood(2, 1, 14, 10)
  light(2, 1, 14, 2)
  for (const y of [5, 8]) line(4, y, 10, 1)
  return s
}

/** 이자 볼을 올려놓는 돌 받침대 */
export function pedestalSprite(): Sprite {
  const s = sprite(16, 11)
  const [line, side, top, shine, hole, deep] = ['#7a5444', '#a89c98', '#d8d0c8', '#f4eee2', '#8c7f7a', '#6b5f5c'].map(s.ink)
  // 둥근 윗면과 옆면. 한 줄씩 좌우로 줄어드는 만큼 깎는다.
  const cut = [4, 2, 1, 0, 0, 0, 0, 0, 1, 2, 4]
  cut.forEach((c, y) => line(c, y, 16 - c * 2, 1))
  cut.slice(1, 10).forEach((c, y) => side(c + 1, y + 1, 14 - c * 2, 1))
  ;[4, 2, 1, 1, 2, 4].forEach((c, y) => top(c + 1, y + 1, 14 - c * 2, 1))
  shine(5, 1, 6, 1)
  hole(5, 3, 6, 2)
  deep(5, 3, 6, 1)
  return s
}

// ── 건물 ─────────────────────────────────────────────

interface House {
  roof: [string, string, string, string]
  emblem?: string[]
}
const HEART = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...']
const BAG = ['..RRR..', '.R...R.', 'RRRRRRR', 'RRRRRRR', 'RRRRRRR', '.RRRRR.']
export const HOUSES: Record<'heal' | 'shop' | 'home', House> = {
  heal: { roof: ['#7c2434', '#c23a3c', '#e4604e', '#f79a78'], emblem: HEART },
  shop: { roof: ['#26407c', '#3a68b8', '#5a90dc', '#96c0f4'], emblem: BAG },
  home: { roof: ['#5c3c30', '#a0663c', '#c88a50', '#e8b878'] },
}

export function houseSprite({ roof: [dark, low, mid, high], emblem }: House): Sprite {
  const s = sprite(76, 76)
  const { ink } = s
  const line = ink('#3c3444')
  // 벽
  line(4, 42, 68, 33)
  ink('#e9e2d0')(5, 43, 66, 31)
  ink('#c9bfb4')(5, 43, 66, 5)
  ink('#d6cdbd')(5, 58, 66, 1)
  ink('#a79c9c')(5, 69, 66, 5)
  ink('#bdb3ae')(5, 69, 66, 1)
  // 지붕: 위로 갈수록 좁고 기와 줄이 있다
  for (let y = 0; y < 42; y++) {
    const inset = y < 3 ? 7 - y : y < 30 ? Math.max(0, 4 - Math.floor(y / 6)) : 0
    line(inset, y + 1, 76 - inset * 2, 1)
    const tone = y < 2 ? high : y % 7 === 6 ? dark : y % 7 === 0 ? high : y < 24 ? mid : low
    ink(tone)(inset + 1, y + 1, 74 - inset * 2, 1)
    if (y > 2 && y % 7 !== 6) for (let x = ((Math.floor(y / 7) % 2) * 6) + 6; x < 74 - inset; x += 12) if (x > inset + 1) ink(y < 24 ? low : dark)(x, y + 1)
  }
  line(6, 0, 64, 1)
  ink(dark)(1, 38, 74, 4)
  ink(low)(1, 38, 74, 1)
  line(0, 42, 76, 1)
  // 창
  const pane = (x: number) => {
    line(x, 51, 15, 13)
    ink('#f8f4e8')(x + 1, 52, 13, 11)
    ink('#5a9ccc')(x + 2, 53, 11, 9)
    ink('#a4dcf0')(x + 2, 53, 11, 3)
    ink('#e4f8fc')(x + 3, 54, 3, 2)
    ink('#f8f4e8')(x + 7, 53, 1, 9)
  }
  pane(9)
  pane(52)
  // 문
  line(29, 48, 18, 27)
  ink(emblem ? '#cfe6ee' : '#8a5a40')(30, 49, 16, 25)
  ink(emblem ? '#8cc0d8' : '#6b4434')(30, 60, 16, 14)
  if (emblem) {
    line(37, 49, 2, 25)
    ink('#f4fcff')(32, 51, 2, 7)
    ink('#f4fcff')(41, 51, 2, 7)
  } else ink('#f0c860')(42, 62, 2, 2)
  // 간판
  if (emblem) {
    line(28, 14, 20, 17)
    ink('#fbf8ef')(29, 15, 18, 15)
    ink('#d9d5cf')(29, 28, 18, 2)
    stamp(s, emblem, { R: low }, 34, 19)
  }
  return s
}
