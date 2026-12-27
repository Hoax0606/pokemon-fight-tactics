import type { Fight } from '../game/types'
import type { UnitView } from './player'

/** 야생은 이미 서 있고, 내 맵에서는 상대가, 상대 맵에서는 내가 볼에 들어갔다 나온다. */
export type EntranceKind = 'wild' | 'home' | 'away'
/** 볼에 넣기, 옮겨 가기, 볼에서 꺼내기, 마주 서서 기다리기, 시작 알림. back 은 상대 맵에서 돌아오기 */
export type Stage = 'leave' | 'go' | 'arrive' | 'ready' | 'fight' | 'back'

/** 누구 맵에서 싸우는지는 보이는 것만 다르다. 승부에는 영향이 없다. */
export const entranceOf = ({ b, seed }: Fight, calm: boolean): EntranceKind => (b === null || calm ? 'wild' : seed % 2 ? 'away' : 'home')

const IN = 0.9
const OUT = 0.9
/** 여러 마리가 한꺼번에 움직이지 않게 두는 간격 */
const GAP = 0.05
const SKY = 9
/** 다 나온 뒤 싸우기 전에 마주 서 있는 시간 */
const READY = 1.5
/** 다 모인 뒤 분신이 갈라지기 시작하는 때와, 제자리까지 가는 데 걸리는 시간 */
const [SPLIT_AT, SPLIT] = [0.25, 0.55]
const clamp = (x: number) => Math.min(1, Math.max(0, x))

function pose(v: UnitView, out: number, size: number, y: number, open: boolean): void {
  v.out = out
  v.ballSize = size
  v.ballY = y
  v.ballOpen = open
}
/** 빨갛게 변해 볼로 빨려 들어가고, 볼은 위로 날아간다. */
export function goIn(v: UnitView, t: number): void {
  pose(v, 1 - clamp((t - 0.05) / 0.55), t < IN ? clamp(t / 0.1) : 0, SKY * clamp((t - 0.68) / 0.22) ** 2, t < 0.63)
}
/** 볼이 떨어져 열리고 빨간 빛이 포켓몬이 된다. */
export function comeOut(v: UnitView, t: number): void {
  pose(v, clamp((t - 0.3) / 0.48), t < 0 ? 0 : 1 - clamp((t - 0.75) / 0.15), SKY * (1 - clamp(t / 0.24) ** 2), t > 0.3)
}
/** 여럿이 차례로 다 나오는 데 걸리는 시간 */
export const outTime = (count: number) => (count - 1) * GAP + OUT
export const comeOutAll = (views: UnitView[], t: number) => {
  for (let i = 0; i < views.length; i++) comeOut(views[i], t - i * GAP)
}

/** 전투가 시작되기 전의 연출. 끝날 때까지 전투 시계는 멈춰 있다. */
export class Entering {
  private readonly movers: UnitView[]
  private readonly foes: UnitView[]
  /** 분신과 그 원본, 분신이 설 자리 */
  private readonly clones: { v: UnitView; from: { x: number; z: number }; x: number; z: number; out: boolean }[]
  private readonly steps: [Stage, number][]
  private at = 0
  private t = 0
  /** 남은 시간(초) */
  left: number

  constructor(kind: EntranceKind, views: UnitView[]) {
    this.foes = views.filter((v) => v.side === 'b')
    const mover = kind === 'home' ? 'b' : 'a'
    this.movers = kind === 'wild' ? [] : views.filter((v) => v.side === mover && !v.clone)
    const gap = (a: UnitView, b: UnitView) => Math.hypot(a.x - b.x, a.z - b.z)
    this.clones = views.filter((v) => v.clone).map((v) => {
      const [from = v] = views.filter((o) => !o.clone && o.side === v.side && o.defId === v.defId).sort((a, b) => gap(a, v) - gap(b, v))
      return { v, from: { x: from.x, z: from.z }, x: v.x, z: v.z, out: false }
    })
    const n = Math.max(1, this.movers.length)
    const out = 0.1 + outTime(n)
    this.steps =
      kind === 'wild' ? [['ready', READY], ['fight', 0.8]]
      : kind === 'home' ? [['arrive', out], ['ready', READY], ['fight', 0.8]]
      : [['leave', (n - 1) * GAP + IN], ['go', 0.5], ['arrive', out], ['ready', READY], ['fight', 0.8]]
    this.left = this.steps.reduce((sum, [, s]) => sum + s, 0)
    this.pose()
  }

  get stage(): Stage {
    return this.steps[Math.min(this.at, this.steps.length - 1)][0]
  }
  get done(): boolean {
    return this.at >= this.steps.length
  }

  step(dt: number): void {
    this.t += dt
    this.left = Math.max(0, this.left - dt)
    while (!this.done && this.t >= this.steps[this.at][1]) {
      this.t -= this.steps[this.at][1]
      this.at++
    }
    this.pose()
  }

  private pose(): void {
    const { stage, movers, foes, t } = this
    if (this.done || stage === 'ready' || stage === 'fight') for (const v of movers) pose(v, 1, 0, 0, false)
    else if (stage === 'leave') for (let i = 0; i < movers.length; i++) goIn(movers[i], t - i * GAP)
    else if (stage === 'go') for (const v of movers) pose(v, 0, 0, 0, false)
    else comeOutAll(movers, t - 0.1)
    const hidden = stage === 'leave' || stage === 'go'
    if (movers[0]?.side !== 'b') for (const v of foes) v.out = hidden ? 0 : 1
    const go = this.done || stage === 'fight' ? 1 : stage === 'ready' ? clamp((t - SPLIT_AT) / SPLIT) : 0
    // 처음에 빠르고 끝에서 느려진다.
    const k = 1 - (1 - go) ** 3
    for (const { v, from, x, z } of this.clones) {
      pose(v, go > 0 ? 1 : 0, 0, 0, false)
      v.x = from.x + (x - from.x) * k
      v.z = from.z + (z - from.z) * k
    }
  }

  /** 방금 갈라져 나온 분신. 하나에 한 번씩만 알려 준다. */
  born(): UnitView[] {
    return this.clones.filter((c) => !c.out && c.v.out > 0 && (c.out = true)).map((c) => c.v)
  }
}
