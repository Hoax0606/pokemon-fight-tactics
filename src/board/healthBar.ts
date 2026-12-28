import type { Star } from '../game/types'

/** 체력바에서 변하지 않는 부분(별 등급 마개)과 치수, 아이템 자리. 좌표는 px 이고 (0, 0)은 막대 몸통의 왼쪽 위다. */

export type Box = [x: number, y: number, w: number, h: number]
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
  /** 막대 아래에 붙는 아이템 칸의 한 변. 이웃한 칸은 테두리를 함께 쓴다. */
  item: number
  /** 아이템을 들면 얼굴을 덜 가리게 막대를 더 올리는 높이 */
  lift: number
  /** 왼쪽 마개. 오른쪽은 뒤집어 쓴다. */
  caps: Record<Star, Box[]>
  /** 능력치가 바뀐 화살표의 가운데 줄과 높이. 막대 오른쪽에 붙는다. */
  arrow: [x: number, h: number]
  /** 마개와 아이템, 화살표까지 모두 들어가는 칸 */
  area: Box
}

/** 720p 와 1080p 의 그림을 따로 둔다. 1.5배로 늘리면 선이 번진다. */
export const SMALL: Spec = {
  w: 42, h: 9, line: 1, hp: 4, shine: 1, mana: 2, rise: 15, item: 14, lift: 11,
  caps: { 1: [[-3, 0, 4, 9]], 2: [[-4, -2, 5, 13]], 3: [[-4, -1, 5, 11], [-5, -3, 7, 4], [-5, 8, 7, 4]] },
  arrow: [52, 4],
  area: [-5, -3, 62, 29],
}
export const LARGE: Spec = {
  w: 63, h: 14, line: 2, hp: 6, shine: 2, mana: 3, rise: 22, item: 21, lift: 17,
  caps: { 1: [[-4, 0, 6, 14]], 2: [[-5, -3, 7, 20]], 3: [[-6, -2, 8, 18], [-8, -5, 11, 7], [-8, 12, 11, 7]] },
  arrow: [78, 6],
  area: [-8, -5, 93, 45],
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

/** 마개를 칠할 상자. 뒤의 것이 위에 온다. */
export function barBoxes(spec: Spec, star: Star): [...Box, string][] {
  const { w: W, line: o, caps } = spec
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
  return [...left, ...right]
}

/** 든 아이템 n개의 칸. 막대와 마개 바로 아래 가운데에 나란히 붙는다. */
export function itemBoxes({ w, h, item, caps }: Spec, star: Star, n: number): Box[] {
  const top = Math.max(h, ...caps[star].map(([, y, , tall]) => y + tall))
  const first = Math.floor((w - (n * (item - 1) + 1)) / 2)
  return Array.from({ length: n }, (_, i) => [first + i * (item - 1), top, item, item])
}

/** 화면에 놓인 체력바 하나(px). x 는 가운데, y 는 아랫변이고 위로 갈수록 커진다. 보이지 않으면 x 가 NaN 이다. */
export interface Spot {
  x: number
  y: number
  w: number
  h: number
  /** 겹치지 않으려고 위로 비킬 거리 */
  push: number
}

/** 겹친 체력바는 뒤에 선 쪽을 위로 비킨다. most 보다 멀리는 가지 않는다. */
export function spread(spots: Spot[], most: number): void {
  // 이미 비킨 쪽을 조금 더 뒤로 쳐서, 나란할 때 둘이 번갈아 비키지 않게 한다.
  spots.sort((a, b) => a.y + a.push / 2 - (b.y + b.push / 2))
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i]
    s.push = 0
    for (let j = 0; j < i; j++) {
      const o = spots[j]
      // 넣을 값과 견준다. 더한 자리끼리 견주면 소수점이 어긋나 끝나지 않는다.
      const over = o.y + o.push + o.h - s.y
      if (Math.abs(s.x - o.x) < (s.w + o.w) / 2 && s.push < over && s.y + s.push + s.h > o.y + o.push) {
        s.push = over
        j = -1
      }
    }
    s.push = Math.min(s.push, most)
  }
}

/** 체력바가 붙는 점에서 오른쪽으로 dx, 아래로 dy 떨어진 곳(화면 px)에 있는 아이템의 번호. 없으면 -1 */
export function itemAt(dx: number, dy: number, star: Star, n: number, { large, scale }: { large: boolean; scale: number }): number {
  const spec = large ? LARGE : SMALL
  const [x, y] = [dx / scale + Math.floor(spec.w / 2), dy / scale + spec.rise + spec.lift]
  return itemBoxes(spec, star, n).findIndex(([bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h)
}

/** 두 크기의 마개를 한 장에 칠한다. 빈 곳은 투명하다. */
export function barArt(star: Star): Uint8Array {
  const [width, height] = ART_SIZE
  const data = new Uint8Array(width * height * 4)
  for (const [spec, down] of [[SMALL, 0], [LARGE, SMALL.area[3]]] as const)
    for (const [x, y, w, h, color] of barBoxes(spec, star)) {
      const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
      for (let py = y; py < y + h; py++)
        for (let px = x; px < x + w; px++) data.set([...rgb, 255], ((py - spec.area[1] + down) * width + px - spec.area[0]) * 4)
    }
  return data
}
