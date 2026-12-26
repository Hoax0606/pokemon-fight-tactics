/** 로비 마당에서 포켓몬이 다닐 수 있는 곳 [왼쪽, 위, 오른쪽, 아래]. 집과 연못, 꽃밭, 울타리, 표지판을 비켜 간다.
 *  서로 겹치는 곳에서 다른 길로 넘어간다. */
export const YARDS: [number, number, number, number][] = [
  [262, 92, 356, 322],
  [78, 142, 356, 146],
  [78, 92, 94, 292],
  [262, 229, 568, 234],
  [540, 150, 568, 262],
]
type Yard = (typeof YARDS)[number]

export interface Walker {
  x: number
  y: number
  toX: number
  toY: number
  /** 1초에 가는 거리 */
  pace: number
  /** 멈춰 쉬는 남은 시간(초) */
  rest: number
}

const spot = ([l, t, r, b]: Yard, random: () => number) => [l + random() * (r - l), t + random() * (b - t)]
const has = ([l, t, r, b]: Yard, x: number, y: number) => x >= l && x <= r && y >= t && y <= b

export function stray(random = Math.random): Walker {
  const [x, y] = spot(YARDS[Math.floor(random() * YARDS.length)], random)
  return { x, y, toX: x, toY: y, pace: 0, rest: random() * 2 }
}

/** 쉬었다가 지금 있는 길 안의 아무 곳으로 곧게 걷는다. 가끔은 다른 길과 만나는 곳으로 간다. */
export function step(w: Walker, dt: number, random = Math.random): void {
  if (w.rest > 0) {
    w.rest -= dt
    if (w.rest > 0) return
    const here = YARDS.filter((y) => has(y, w.x, w.y))
    const yard = here[Math.floor(random() * here.length)]
    const joins = YARDS.filter((y) => y !== yard).map((y): Yard => [Math.max(y[0], yard[0]), Math.max(y[1], yard[1]), Math.min(y[2], yard[2]), Math.min(y[3], yard[3])]).filter(([l, t, r, b]) => l <= r && t <= b)
    ;[w.toX, w.toY] = spot(random() < 0.4 ? joins[Math.floor(random() * joins.length)] : yard, random)
    w.pace = 24 + random() * 30
  }
  const [dx, dy] = [w.toX - w.x, w.toY - w.y]
  const far = Math.hypot(dx, dy)
  const go = w.pace * dt
  if (far <= go) {
    w.x = w.toX
    w.y = w.toY
    w.rest = 0.4 + random() * 2.6
    return
  }
  w.x += (dx / far) * go
  w.y += (dy / far) * go
}
