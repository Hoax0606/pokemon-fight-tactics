import type { Settings } from '../save/save'

/** 화질별 픽셀과 입자 상한 [임시] */
export const QUALITY: Record<Settings['quality'], { maxPixels: number; particles: number }> = {
  high: { maxPixels: 3_700_000, particles: 4000 },
  auto: { maxPixels: 2_200_000, particles: 2000 },
  low: { maxPixels: 1_000_000, particles: 600 },
}

export function pixelRatio(w: number, h: number, dpr: number, maxPixels: number, scale: number): number {
  return Math.min(dpr, Math.sqrt(maxPixels / Math.max(1, w * h))) * scale
}

const [MIN, STEP] = [0.5, 0.1]
const [SLOW_FRAMES, SLOW_MS] = [60, 18]
// 60Hz 화면은 아무리 빨라도 16.7ms이므로 그보다 조금 높게 잡는다.
const [FAST_FRAMES, FAST_MS] = [300, 17.2]
/** 탭 전환처럼 한 번 크게 튄 프레임 하나로는 60Hz 평균이 SLOW_MS를 넘지 않게 자른다. */
const MAX_SAMPLE = 40

/** 프레임이 느리면 해상도 배율을 낮추고, 여유가 생기면 올린다. */
export class AutoScale {
  scale = 1
  private raised = false
  private locked = false
  private slow = { n: 0, sum: 0 }
  private fast = { n: 0, sum: 0 }

  /** 배율이 바뀌면 true */
  sample(frameMs: number): boolean {
    const ms = Math.min(frameMs, MAX_SAMPLE)
    for (const w of [this.slow, this.fast]) {
      w.n++
      w.sum += ms
    }
    if (this.slow.n >= SLOW_FRAMES) {
      const late = this.slow.sum / this.slow.n > SLOW_MS
      this.slow = { n: 0, sum: 0 }
      if (late) {
        this.fast = { n: 0, sum: 0 }
        if (this.raised) this.locked = true
        return this.set(this.scale - STEP)
      }
    }
    if (this.fast.n >= FAST_FRAMES) {
      const quick = this.fast.sum / this.fast.n < FAST_MS
      this.fast = { n: 0, sum: 0 }
      if (quick && !this.locked && this.set(this.scale + STEP)) return (this.raised = true)
    }
    return false
  }

  private set(next: number): boolean {
    const scale = Math.round(Math.min(1, Math.max(MIN, next)) * 10) / 10
    const changed = scale !== this.scale
    this.scale = scale
    return changed
  }
}
