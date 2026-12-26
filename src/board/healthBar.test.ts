import { expect, test } from 'vitest'
import type { ItemId, Star } from '../game/types'
import { ART_SIZE, barArt, barBoxes, barScale, LARGE, SMALL } from './healthBar'

const THREE_ITEMS: ItemId[] = ['hp+atk', 'def', 'hp']
const bounds = (spec: typeof SMALL, star: Star, items: ItemId[] = []) => {
  const all = barBoxes(spec, star, items)
  const [x, y] = [Math.min(0, ...all.map((b) => b[0])), Math.min(0, ...all.map((b) => b[1]))]
  return { x, y, w: Math.max(spec.w, ...all.map((b) => b[0] + b[2])) - x, h: Math.max(spec.h, ...all.map((b) => b[1] + b[3])) - y }
}

test('마개까지 합친 크기가 디자인 문서와 같다', () => {
  const sizes = (spec: typeof SMALL) => ([1, 2, 3] as const).map((star) => bounds(spec, star)).map(({ w, h }) => [w, h])
  expect(sizes(SMALL)).toEqual([[48, 9], [50, 13], [52, 15]])
  expect(sizes(LARGE)).toEqual([[71, 14], [73, 20], [79, 24]])
})

test('아이템 자리가 디자인 문서와 같고 그림 칸을 넘지 않는다', () => {
  const firsts = (spec: typeof SMALL, star: Star) => [1, 2, 3].map((n) => barBoxes(spec, star, THREE_ITEMS.slice(0, n)).slice(barBoxes(spec, star, []).length)[0].slice(0, 2))
  expect(firsts(SMALL, 1)).toEqual([[18, -7], [14, -7], [11, -7]])
  expect(firsts(LARGE, 3)).toEqual([[27, -16], [22, -16], [17, -16]])
  for (const spec of [SMALL, LARGE])
    for (const star of [1, 2, 3] as const) {
      const b = bounds(spec, star, THREE_ITEMS)
      const [x, y, w, h] = spec.area
      expect(b.x >= x && b.y >= y && b.x + b.w <= x + w && b.y + b.h <= y + h).toBe(true)
    }
})

test('마개의 색과 투명한 곳이 그림에 그대로 들어간다', () => {
  const data = barArt(2, [])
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
