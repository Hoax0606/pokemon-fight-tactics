import { expect, test } from 'vitest'
import type { Star } from '../game/types'
import { ART_SIZE, barArt, barBoxes, barScale, itemAt, itemBoxes, LARGE, SMALL, spread } from './healthBar'

const bounds = (spec: typeof SMALL, star: Star) => {
  const all = barBoxes(spec, star)
  const [x, y] = [Math.min(0, ...all.map((b) => b[0])), Math.min(0, ...all.map((b) => b[1]))]
  return { x, y, w: Math.max(spec.w, ...all.map((b) => b[0] + b[2])) - x, h: Math.max(spec.h, ...all.map((b) => b[1] + b[3])) - y }
}

test('마개까지 합친 크기가 디자인 문서와 같다', () => {
  const sizes = (spec: typeof SMALL) => ([1, 2, 3] as const).map((star) => bounds(spec, star)).map(({ w, h }) => [w, h])
  expect(sizes(SMALL)).toEqual([[48, 9], [50, 13], [52, 15]])
  expect(sizes(LARGE)).toEqual([[71, 14], [73, 20], [79, 24]])
})

test('아이템은 막대 바로 아래에 겹치지 않게 놓이고 그림 칸을 넘지 않는다', () => {
  for (const spec of [SMALL, LARGE])
    for (const star of [1, 2, 3] as const)
      for (const n of [1, 2, 3]) {
        const boxes = itemBoxes(spec, star, n)
        const [x, y, , h] = spec.area
        expect(boxes).toHaveLength(n)
        for (const [bx, by, bw, bh] of boxes) {
          expect(by).toBeGreaterThanOrEqual(spec.h)
          expect(bx >= Math.max(0, x) && by >= y && bx + bw <= spec.w && by + bh <= y + h).toBe(true)
        }
        // 가운데에서 1px 넘게 치우치지 않는다.
        expect(Math.abs(boxes[0][0] - (spec.w - boxes.at(-1)![0] - spec.item))).toBeLessThanOrEqual(1)
      }
})

test('마개의 색과 투명한 곳이 그림에 그대로 들어간다', () => {
  const data = barArt(2)
  const at = (x: number, y: number) => [...data.slice((y * ART_SIZE[0] + x) * 4, (y * ART_SIZE[0] + x) * 4 + 4)]
  expect(at(-3 - SMALL.area[0], 3 - SMALL.area[1])).toEqual([255, 255, 255, 255]) // 은 기둥의 밝은 줄
  expect(at(20, 3 - SMALL.area[1])[3]).toBe(0) // 체력 칸은 비워 둔다
})

test('화면 높이에 맞는 그림을 정수 배율로 고른다', () => {
  expect([720, 750, 1080, 1440, 2160].map(barScale)).toEqual([
    { large: false, scale: 1 }, { large: false, scale: 1 }, { large: true, scale: 1 }, { large: false, scale: 2 }, { large: true, scale: 2 },
  ])
})

test('화질이 내려가 그리는 크기가 줄면 체력바도 같은 비율로 줄어든다', () => {
  expect(barScale(540)).toEqual({ large: false, scale: 0.75 })
  expect(barScale(360)).toEqual({ large: false, scale: 0.5 })
})

test('화면의 점이 어느 아이템 위인지 안다', () => {
  for (const [spec, large] of [[SMALL, false], [LARGE, true]] as const)
    for (const scale of [1, 2])
      for (const star of [1, 2, 3] as const)
        for (const n of [1, 2, 3]) {
          const at = ([x, y]: readonly [number, number]) => itemAt((x - Math.floor(spec.w / 2)) * scale, (y - spec.rise - spec.lift) * scale, star, n, { large, scale })
          const boxes = itemBoxes(spec, star, n)
          boxes.forEach(([x, y, w, h], i) => expect(at([x + w / 2, y + h / 2])).toBe(i))
          const [x, y, , h] = boxes[0]
          expect([at([x - 1, y + 2]), at([x + 2, y - 1]), at([x + 2, y + h + 1])]).toEqual([-1, -1, -1])
        }
})

test('겹친 체력바는 뒤에 선 쪽이 위로 비키고, 떨어진 것은 그대로다', () => {
  const at = (x: number, y: number) => ({ x, y, w: 50, h: 15, push: 0 })
  const [front, back, third, far] = [at(0, 0), at(20, 6), at(10, 12), at(200, 5)]
  spread([third, far, back, front], 40)
  expect([front, back, third, far].map((s) => s.push)).toEqual([0, 9, 18, 0])
  // 얼굴에서 너무 멀어지지 않는다.
  spread([third, far, back, front], 10)
  expect([front, back, third, far].map((s) => s.push)).toEqual([0, 9, 10, 0])
})

test('소수점이 어긋나도 끝난다', { timeout: 2000 }, () => {
  const spots = [[17.21892449612236, 1.4343738603363585], [12.429255132916612, -3.958563349919379]].map(([x, y]) => ({ x, y, w: 52, h: 15, push: 0 }))
  spread(spots, 34)
  expect(spots[1].push).toBeCloseTo(9.607)
})
