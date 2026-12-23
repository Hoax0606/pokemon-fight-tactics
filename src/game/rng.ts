/** mulberry32. 정수 연산만 써서 어느 환경에서나 같은 값을 낸다. */
export function next(seed: number): [value: number, seed: number] {
  const s = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}

export class Rng {
  seed: number

  constructor(seed: number) {
    this.seed = seed
  }

  float(): number {
    const [value, seed] = next(this.seed)
    this.seed = seed
    return value
  }

  /** 0 이상 max 미만의 정수 */
  int(max: number): number {
    return Math.floor(this.float() * max)
  }

  pick<T>(xs: readonly T[]): T {
    return xs[this.int(xs.length)]
  }
}
