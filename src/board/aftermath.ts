/** 전투가 끝나고 진 트레이너에게 날아가는 빛 하나 */
export interface Shot {
  /** 살아남은 유닛의 순번. null 이면 이긴 트레이너가 라운드 피해를 한 번에 던진다. */
  from: number | null
  amount: number
  /** 떠나는 때(초) */
  at: number
}
/** 날아가는 시간(초) */
export const FLIGHT = 0.45

/** 롤토체스처럼 살아남은 유닛이 저마다 1씩, 이긴 트레이너가 나머지를 던진다. */
export function volleyOf(amount: number, survivors: number): Shot[] {
  const units = Math.min(survivors, amount)
  const gap = Math.min(0.09, 0.7 / Math.max(1, units))
  const shots: Shot[] = Array.from({ length: units }, (_, i) => ({ from: i, amount: 1, at: 0.15 + i * gap }))
  if (amount > units) shots.push({ from: null, amount: amount - units, at: 0.2 + units * gap })
  return shots
}

export class Volley {
  private time = 0
  constructor(
    private shots: Shot[],
    /** 맞는 쪽. 0 아래, 1 위 */
    readonly target: 0 | 1,
  ) {}

  step(dt: number, launch: (s: Shot) => void, land: (s: Shot) => void): void {
    const before = this.time
    this.time += dt
    const passed = (t: number) => t > before && t <= this.time
    for (const s of this.shots) {
      if (passed(s.at)) launch(s)
      if (passed(s.at + FLIGHT)) land(s)
    }
  }
}
