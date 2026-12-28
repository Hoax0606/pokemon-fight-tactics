import type { BattleEvent, HpKind } from '../game/types'

/** 유닛 위에 띄울 숫자 하나 */
export interface HitNumber {
  id: number
  kind: Exclude<HpKind, 'shield'>
  amount: number
  text: string
  color: string
  crit: boolean
}

/** 물리는 주황, 특수는 하늘색, 방어를 무시하는 피해는 흰색, 회복은 초록. 롤토체스와 같다. */
const COLORS: Record<Exclude<HpKind, 'shield'>, string> = { physical: '#ff9d3c', special: '#5fcbff', true: '#ffffff', heal: '#74f07c' }

/** 한 번에 일어난 사건에서 띄울 숫자를 고른다. 같은 유닛이 받은 같은 종류는 더해서 하나로 띄운다. */
export function hitNumbers(events: BattleEvent[]): HitNumber[] {
  const sums = new Map<string, { id: number; kind: keyof typeof COLORS; amount: number; crit: boolean }>()
  for (const e of events) {
    if (e.k !== 'hp' || !e.by || e.by.kind === 'shield') continue
    const { kind, amount } = e.by
    const sum = sums.get(`${e.id} ${kind}`)
    if (sum) [sum.amount, sum.crit] = [sum.amount + amount, sum.crit || e.crit]
    else sums.set(`${e.id} ${kind}`, { id: e.id, kind, amount, crit: e.crit })
  }
  return [...sums.values()].filter((s) => Math.round(s.amount) > 0).map((s) => ({ ...s, text: textOf(s), color: COLORS[s.kind] }))
}

const textOf = ({ kind, amount, crit }: Pick<HitNumber, 'kind' | 'amount' | 'crit'>) => `${kind === 'heal' ? '+' : ''}${Math.round(amount)}${crit ? '!' : ''}`

/** 숫자가 떠 있는 시간(초)과, 떠 있는 숫자에 더하는 시간 */
export const LIFE = 0.8
const MERGE = 0.25
/** 잇달아 맞아도 겹치지 않게 나누어 띄우는 자리(글자의 px). 체력바를 덮지 않게 위에서 시작한다. */
export const LANES = [[13, 8], [-13, 11], [16, 17], [-16, 20]]

/** 떠 있는 숫자 */
export interface Floating extends HitNumber {
  born: number
  lane: number
  /** 그린 글자의 번호. 그리는 쪽이 적는다. */
  glyphs: number[]
}

/** 유닛마다 떠 있는 숫자를 안다. 잇달아 맞은 것은 더하고, 나머지는 빈 자리에 놓아 겹치지 않게 한다. */
export class HitStack {
  private readonly units = new Map<number, Floating[]>()

  add(n: HitNumber, now: number): Floating {
    const live = (this.units.get(n.id) ?? []).filter((f) => now - f.born < LIFE)
    this.units.set(n.id, live)
    const same = live.find((f) => f.kind === n.kind && now - f.born < MERGE)
    if (same) {
      same.amount += n.amount
      same.crit ||= n.crit
      same.text = textOf(same)
      return same
    }
    const free = LANES.findIndex((_, lane) => !live.some((f) => f.lane === lane))
    const made: Floating = { ...n, born: now, lane: free < 0 ? live.at(-LANES.length)!.lane : free, glyphs: [] }
    live.push(made)
    return made
  }

  clear(): void {
    this.units.clear()
  }
}

/** 5x7 도트 글자 */
export const GLYPHS = '0123456789+!'
const ROWS = [
  '01110 00100 01110 11110 00010 11111 01110 11111 01110 01110 00000 00100',
  '10001 01100 10001 00001 00110 10000 10000 00001 10001 10001 00100 00100',
  '10011 00100 00001 00001 01010 11110 10000 00010 10001 10001 00100 00100',
  '10101 00100 00110 01110 10010 00001 11110 00100 01110 01111 11111 00100',
  '11001 00100 01000 00001 11111 00001 10001 00100 10001 00001 00100 00100',
  '10001 00100 10000 00001 00010 10001 10001 00100 10001 00001 00100 00000',
  '01110 01110 11111 11110 00010 01110 01110 00100 01110 01110 00000 00100',
].map((row) => row.split(' '))
/** 테두리까지 넣은 글자 한 칸의 크기(px) */
export const CELL = [7, 9] as const

/** 글자를 한 줄로 늘어놓은 그림. 글자는 흰색, 테두리는 검은색이고 나머지는 투명하다. */
export function glyphArt(): Uint8Array {
  const [w, h] = CELL
  const width = w * GLYPHS.length
  const data = new Uint8Array(width * h * 4)
  const on = (g: number, x: number, y: number) => ROWS[y - 1]?.[g][x - 1] === '1'
  for (let g = 0; g < GLYPHS.length; g++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const fill = on(g, x, y)
        const near = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => on(g, x + dx, y + dy)))
        if (near) data.set(fill ? [255, 255, 255, 255] : [0, 0, 0, 255], (y * width + g * w + x) * 4)
      }
  return data
}
