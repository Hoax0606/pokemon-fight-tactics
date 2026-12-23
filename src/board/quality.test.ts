import { expect, test } from 'vitest'
import { AutoScale, QUALITY, pixelRatio } from './quality'

const feed = (a: AutoScale, ms: number, frames: number) => {
  let changes = 0
  for (let i = 0; i < frames; i++) if (a.sample(ms)) changes++
  return changes
}

test('큰 화면에서도 픽셀 상한을 넘지 않는다', () => {
  for (const { maxPixels } of Object.values(QUALITY))
    for (const [w, h, dpr] of [[3840, 2160, 1], [1920, 1080, 2], [1280, 720, 1], [1280, 526, 3]]) {
      const r = pixelRatio(w, h, dpr, maxPixels, 1)
      expect(w * h * r * r).toBeLessThanOrEqual(maxPixels * 1.0001)
      expect(r).toBeLessThanOrEqual(dpr)
      expect(pixelRatio(w, h, dpr, maxPixels, 0.5)).toBeCloseTo(r / 2)
    }
  expect(pixelRatio(0, 0, 2, 1e6, 1)).toBe(2)
})

test('느린 프레임이 이어지면 0.5까지만 낮춘다', () => {
  const a = new AutoScale()
  expect(feed(a, 30, 60)).toBe(1)
  expect(a.scale).toBeCloseTo(0.9)
  feed(a, 30, 2000)
  expect(a.scale).toBeCloseTo(0.5)
})

test('다시 빨라지면 1까지 돌아온다. 60Hz 화면에서도 같다', () => {
  for (const ms of [8, 1000 / 60]) {
    const a = new AutoScale()
    feed(a, 30, 180)
    expect(a.scale).toBeCloseTo(0.7)
    feed(a, ms, 1000)
    expect(a.scale).toBeCloseTo(1)
    expect(feed(a, ms, 1000)).toBe(0)
  }
})

test('올렸다가 다시 느려지면 더 올리지 않는다', () => {
  const a = new AutoScale()
  let changes = 0
  // 0.9까지는 빠르고 1.0에서는 느린 기기
  for (let i = 0; i < 20000; i++) if (a.sample(a.scale > 0.95 ? 22 : 10)) changes++
  expect(a.scale).toBeCloseTo(0.9)
  expect(changes).toBe(3)
})

test('한 번 멈칫한 정도로는 낮추지 않는다', () => {
  const a = new AutoScale()
  feed(a, 10, 30)
  a.sample(3000)
  feed(a, 10, 60)
  expect(a.scale).toBe(1)
})

test('60Hz 화면에서 탭을 여러 번 오가도 흐려지지 않는다', () => {
  const a = new AutoScale()
  for (let i = 0; i < 10; i++) {
    a.sample(5000)
    feed(a, 1000 / 60, 200)
  }
  expect(a.scale).toBe(1)
})
