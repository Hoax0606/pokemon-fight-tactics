import { expect, test } from 'vitest'
import { browserZoom } from './zoom'

test('브라우저 확대는 창 크기 변화와 구분해 따라간다', () => {
  const start = { zoom: 1, width: 1280, dpr: 2 }
  expect(browserZoom(start, 640, 4)).toBe(2)
  expect(browserZoom({ zoom: 2, width: 640, dpr: 4 }, 1280, 2)).toBe(1)
  // 창만 줄였다.
  expect(browserZoom(start, 900, 2)).toBe(1)
  // 배율이 다른 모니터로 옮겼다. 창의 너비는 그대로다.
  expect(browserZoom(start, 1280, 1)).toBe(1)
  // 확대한 채로 창을 줄였다.
  expect(browserZoom({ zoom: 1.5, width: 853, dpr: 3 }, 700, 3)).toBe(1.5)
})
