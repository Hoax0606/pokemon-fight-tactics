import type { ItemId, Star, VitaminId } from '../game/types'
import { ITEM_COLORS } from './art'

/** 체력바에서 변하지 않는 부분(별 등급 마개, 든 아이템)과 치수. 좌표는 px 이고 (0, 0)은 막대 몸통의 왼쪽 위다. */

type Box = [x: number, y: number, w: number, h: number]
interface Spec {
  /** 막대 몸통 */
  w: number
  h: number
  /** 테두리 두께 */
  line: number
  hp: number
  shine: number
  mana: number
  /** 막대 윗변이 머리 위로 올라가는 높이 */
  rise: number
  item: number
  itemPad: number
  itemLift: number
  /** 왼쪽 마개. 오른쪽은 뒤집어 쓴다. */
  caps: Record<Star, Box[]>
  /** 마개와 아이템까지 모두 들어가는 칸 */
  area: Box
}

/** 720p 와 1080p 의 그림을 따로 둔다. 1.5배로 늘리면 선이 번진다. */
export const SMALL: Spec = {
  w: 42, h: 9, line: 1, hp: 4, shine: 1, mana: 2, rise: 15, item: 6, itemPad: 1, itemLift: 1,
  caps: { 1: [[-3, 0, 4, 9]], 2: [[-4, -2, 5, 13]], 3: [[-4, -1, 5, 11], [-5, -3, 7, 4], [-5, 8, 7, 4]] },
  area: [-5, -10, 52, 22],
}
export const LARGE: Spec = {
  w: 63, h: 14, line: 2, hp: 6, shine: 2, mana: 3, rise: 22, item: 9, itemPad: 2, itemLift: 2,
  caps: { 1: [[-4, 0, 6, 14]], 2: [[-5, -3, 7, 20]], 3: [[-6, -2, 8, 18], [-8, -5, 11, 7], [-8, 12, 11, 7]] },
  area: [-8, -16, 79, 35],
}
/** 큰 그림은 작은 그림 아래에 붙인다. */
export const ART_SIZE = [LARGE.area[2], SMALL.area[3] + LARGE.area[3]] as const

export const INK = '#14161f'
/** 동, 은, 금: 밝음, 바탕, 그늘 */
const METAL: Record<Star, [string, string, string]> = {
  1: ['#f0b07c', '#cd7a3c', '#8c4a22'],
  2: ['#ffffff', '#c2cbdc', '#7d89a8'],
  3: ['#fff3a6', '#ffd23b', '#d9921a'],
}

/** 그리는 높이에 가장 가까운 그림과 정수 배율. 화질이 내려가 720 보다 작게 그릴 때는 막대가 커 보이지 않게 함께 줄인다. */
export function barScale(height: number): { large: boolean; scale: number } {
  if (height < 720) return { large: false, scale: height / 720 }
  const all = [1, 2, 3, 4].flatMap((scale) => [false, true].map((large) => ({ large, scale, fits: (large ? 1080 : 720) * scale })))
  const { large, scale } = all.reduce((a, b) => (Math.abs(b.fits - height) < Math.abs(a.fits - height) ? b : a))
  return { large, scale }
}

/** 마개와 아이템을 칠할 상자. 뒤의 것이 위에 온다. */
export function barBoxes(spec: Spec, star: Star, items: ItemId[]): [...Box, string][] {
  const { w: W, line: o, item, itemPad, itemLift, caps } = spec
  const [light, base, dark] = METAL[star]
  const left: [...Box, string][] = caps[star].flatMap(([x, y, w, h]) => {
    const [fw, fh] = [w - 2 * o, h - 2 * o]
    const band = Math.max(1, Math.floor(fw / 3))
    const boxes: [...Box, string][] = [
      [x + o, y, fw, h, INK],
      [x, y + o, w, fh, INK],
      [x + o, y + o, fw, fh, base],
      [x + o, y + o, band, fh, light],
    ]
    if (fw >= 3) boxes.push([x + w - o - band, y + o, band, fh, dark])
    return boxes
  })
  const right = left.map(([x, y, w, h, c]): [...Box, string] => [W - x - w, y, w, h, c])
  const top = Math.min(0, ...caps[star].map(([, y]) => y)) - item - itemLift
  const first = Math.floor((W - (items.length * (item + 1) - 1)) / 2)
  const held = items.flatMap((id, i) => {
    const [a, b = a] = id.split('+') as VitaminId[]
    const x = first + i * (item + 1)
    const n = item - 2 * itemPad
    const boxes: [...Box, string][] = [[x, top, item, item, INK]]
    for (let j = 0; j < n; j++) {
      boxes.push([x + itemPad, top + itemPad + j, n - j, 1, ITEM_COLORS[a]])
      if (j) boxes.push([x + itemPad + n - j, top + itemPad + j, j, 1, ITEM_COLORS[b]])
    }
    return boxes
  })
  return [...left, ...right, ...held]
}

/** 두 크기의 마개와 아이템을 한 장에 칠한다. 빈 곳은 투명하다. */
export function barArt(star: Star, items: ItemId[]): Uint8Array {
  const [width, height] = ART_SIZE
  const data = new Uint8Array(width * height * 4)
  for (const [spec, down] of [[SMALL, 0], [LARGE, SMALL.area[3]]] as const)
    for (const [x, y, w, h, color] of barBoxes(spec, star, items)) {
      const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
      for (let py = y; py < y + h; py++)
        for (let px = x; px < x + w; px++) data.set([...rgb, 255], ((py - spec.area[1] + down) * width + px - spec.area[0]) * 4)
    }
  return data
}
