import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { COLS, ROWS, distance } from '../game/hex'
import type { Pos } from '../game/types'
import { BENCH_STEP, HEX_RADIUS, across, hexToWorld, posToWorld, sameSpot, worldToHex, worldToPos } from './coords'

const cells = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS }))
const spots: Pos[] = [
  ...Array.from({ length: CONFIG.boardRows * COLS }, (_, i): Pos => ({ zone: 'board', row: Math.floor(i / COLS), col: i % COLS })),
  ...Array.from({ length: CONFIG.benchSize }, (_, slot): Pos => ({ zone: 'bench', slot })),
]

test('칸과 화면 좌표를 오가도 같은 칸이다', () => {
  for (const h of cells) {
    const { x, z } = hexToWorld(h)
    expect(worldToHex(x, z)).toEqual(h)
    expect(worldToHex(x + 0.4, z - 0.4)).toEqual(h)
  }
})

test('이웃한 칸은 화면에서도 같은 간격이다', () => {
  const gap = (a: (typeof cells)[0], b: (typeof cells)[0]) => {
    const [p, q] = [hexToWorld(a), hexToWorld(b)]
    return Math.hypot(p.x - q.x, p.z - q.z)
  }
  const one = gap({ r: 0, c: 0 }, { r: 0, c: 1 })
  for (const a of cells) for (const b of cells) if (distance(a, b) === 1) expect(gap(a, b)).toBeCloseTo(one)
})

test('내 진영과 벤치 37칸도 좌표를 오가도 같은 자리다', () => {
  for (const p of spots) {
    const { x, z } = posToWorld(p)
    expect(worldToPos(x, z)).toEqual(p)
  }
})

test('상대 진영과 판 밖에는 놓을 수 없다', () => {
  const foe = hexToWorld({ r: 2, c: 3 })
  expect(worldToPos(foe.x, foe.z)).toBeNull()
  expect(worldToPos(50, 0)).toBeNull()
  expect(worldToHex(0, 50)).toBeNull()
})

test('칸 모서리까지 그 칸이고, 옆 칸과 겹치지 않는다', () => {
  const at = posToWorld({ zone: 'board', row: 1, col: 3 })
  const corner = (k: number) => ({ x: at.x + Math.cos(Math.PI / 6) * HEX_RADIUS * k, z: at.z + 0.5 * HEX_RADIUS * k })
  expect(sameSpot(at, corner(0.95))).toBe(true)
  expect(sameSpot(at, corner(1.05))).toBe(false)
  const slot = posToWorld({ zone: 'bench', slot: 2 })
  expect(sameSpot(slot, { x: slot.x + BENCH_STEP * 0.45, z: slot.z })).toBe(true)
  expect(sameSpot(slot, { x: slot.x + BENCH_STEP * 0.55, z: slot.z })).toBe(false)
})

test('상대 진영에 서 있는 야생도 칸 어디를 가리켜도 같은 자리다', () => {
  const at = hexToWorld({ r: 1, c: 3 })
  expect(sameSpot(at, { x: at.x + 0.4, z: at.z })).toBe(true)
  expect(sameSpot(at, hexToWorld({ r: 1, c: 4 }))).toBe(false)
  const slot = across(posToWorld({ zone: 'bench', slot: 2 }))
  expect(sameSpot(slot, { x: slot.x + BENCH_STEP * 0.45, z: slot.z })).toBe(true)
  expect(sameSpot(slot, { x: slot.x + BENCH_STEP * 0.55, z: slot.z })).toBe(false)
})
