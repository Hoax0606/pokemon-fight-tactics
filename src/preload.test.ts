import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { settleAll } from './preload'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const after = (ms: number, fail = false) => () => new Promise((ok, no) => setTimeout(fail ? no : ok, ms))
const run = (jobs: (() => Promise<unknown>)[]) => {
  const seen: number[] = []
  let done = false
  void settleAll(jobs, (part) => seen.push(part), { least: 100, most: 5000 }).then(() => (done = true))
  return { seen, done: () => done }
}

test('끝난 만큼 진행률이 오르고, 다 받아야 끝난다', async () => {
  const r = run([after(200), after(400), after(600), after(800)])
  await vi.advanceTimersByTimeAsync(700)
  expect(r.seen).toEqual([0.25, 0.5, 0.75])
  expect(r.done()).toBe(false)
  await vi.advanceTimersByTimeAsync(100)
  expect(r.seen.at(-1)).toBe(1)
  expect(r.done()).toBe(true)
})

test('못 받은 파일이 있어도 끝난다', async () => {
  const r = run([after(200, true), () => { throw new Error('바로 실패') }])
  await vi.advanceTimersByTimeAsync(200)
  expect(r.seen.at(-1)).toBe(1)
  expect(r.done()).toBe(true)
})

test('너무 빨리 끝나면 깜빡이지 않게 잠깐 보여 준다', async () => {
  const r = run([after(0)])
  await vi.advanceTimersByTimeAsync(99)
  expect(r.done()).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(r.done()).toBe(true)
})

test('멈춘 파일이 있어도 정한 시간이 지나면 넘어간다', async () => {
  const r = run([after(10), () => new Promise(() => {})])
  await vi.advanceTimersByTimeAsync(4999)
  expect(r.done()).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(r.done()).toBe(true)
})
