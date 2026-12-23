import type { BoardPos, Hex, Side } from './types'

export const ROWS = 8
export const COLS = 7

/** 홀수 줄이 오른쪽으로 반 칸 밀린 좌표를 축 좌표로 바꿔 잰다. */
export function distance(a: Hex, b: Hex): number {
  const dq = a.c - (a.r >> 1) - (b.c - (b.r >> 1))
  const dr = a.r - b.r
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr))
}

export function neighbors({ r, c }: Hex): Hex[] {
  const shift = r % 2
  return [
    { r, c: c - 1 },
    { r, c: c + 1 },
    { r: r - 1, c: c - 1 + shift },
    { r: r - 1, c: c + shift },
    { r: r + 1, c: c - 1 + shift },
    { r: r + 1, c: c + shift },
  ].filter((h) => h.r >= 0 && h.r < ROWS && h.c >= 0 && h.c < COLS)
}

/** a는 아래쪽 4줄, b는 점대칭으로 위쪽 4줄을 쓴다. */
export function toBattleHex(pos: BoardPos, side: Side): Hex {
  return side === 'a'
    ? { r: ROWS / 2 + pos.row, c: pos.col }
    : { r: ROWS / 2 - 1 - pos.row, c: COLS - 1 - pos.col }
}
