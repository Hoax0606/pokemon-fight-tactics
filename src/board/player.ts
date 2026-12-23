import { CONFIG } from '../data/config'
import type { BattleEvent, Side, Star, Status, UnitDef } from '../game/types'
import { type Point, hexToWorld } from './coords'

export type Anim = 'idle' | 'walk' | 'attack' | 'hurt' | 'faint'

export interface UnitView extends Point {
  id: number
  side: Side
  defId: string
  star: Star
  clone: boolean
  scale: number
  hp: number
  maxHp: number
  shield: number
  mana: number
  statuses: Set<Status>
  anim: Anim
  /** 지금 동작이 시작된 틱 */
  animFrom: number
  /** 마지막으로 바라본 방향. 1은 오른쪽 */
  face: 1 | -1
  alive: boolean
}

interface Walk {
  from: Point
  to: Point
  start: number
  ticks: number
}

/** 한 번에 진행할 수 있는 최대 시간. 탭을 숨겼다 돌아와도 전투가 건너뛰지 않는다. */
const MAX_STEP = 0.1
const ANIM_TICKS = { attack: 12, hurt: 6 }
/** 끝난 뒤 결과를 보여 주는 시간 */
const LINGER_TICKS = 40

/** 진화하지 않고 별만 오른 만큼 커진다. */
export function sizeOf(def: UnitDef, star: Star): number {
  let size = 1
  for (let s = 1; s < star; s++) if (def.names[s] === def.names[s - 1]) size += 0.18
  return size
}

/** 전투 사건을 시간에 맞춰 재생한다. 결과에는 영향을 주지 않는다. */
export class BattlePlayer {
  tick = 0
  done = false
  readonly views = new Map<number, UnitView>()
  private readonly events: BattleEvent[]
  private readonly endTick: number
  private readonly walks = new Map<number, Walk>()
  private next = 0

  constructor(events: BattleEvent[]) {
    this.events = events
    this.endTick = (events.at(-1)?.t ?? 0) + LINGER_TICKS
    while (events[this.next]?.k === 'spawn' || (events[this.next]?.t === 0 && events[this.next]?.k === 'mana'))
      this.apply(events[this.next++])
  }

  /** 시간을 진행하고 그동안 일어난 사건을 돌려준다. */
  step(dtSeconds: number, speed: number): BattleEvent[] {
    if (this.done) return []
    this.tick += Math.min(dtSeconds, MAX_STEP) * speed * CONFIG.tickRate
    const from = this.next
    while (this.next < this.events.length && this.events[this.next].t <= this.tick) this.apply(this.events[this.next++])
    for (const v of this.views.values()) this.settle(v)
    this.done = this.tick >= this.endTick
    return this.events.slice(from, this.next)
  }

  private play(v: UnitView, anim: Anim): void {
    v.anim = anim
    v.animFrom = this.tick
  }

  private settle(v: UnitView): void {
    const walk = this.walks.get(v.id)
    if (walk) {
      const k = Math.min(1, (this.tick - walk.start) / walk.ticks)
      v.x = walk.from.x + (walk.to.x - walk.from.x) * k
      v.z = walk.from.z + (walk.to.z - walk.from.z) * k
      if (k === 1) {
        this.walks.delete(v.id)
        if (v.anim === 'walk') this.play(v, 'idle')
      }
    }
    if ((v.anim === 'attack' || v.anim === 'hurt') && this.tick - v.animFrom >= ANIM_TICKS[v.anim])
      this.play(v, this.walks.has(v.id) ? 'walk' : 'idle')
  }

  private lookAt(v: UnitView, x: number): void {
    if (Math.abs(x - v.x) > 0.1) v.face = x > v.x ? 1 : -1
  }

  private apply(e: BattleEvent): void {
    if (e.k === 'spawn') {
      this.views.set(e.id, {
        id: e.id, side: e.side, defId: e.defId, star: e.star, clone: e.clone, scale: e.scale,
        ...hexToWorld(e.at),
        hp: e.hp, maxHp: e.hp, shield: 0, mana: 0, statuses: new Set(),
        anim: 'idle', animFrom: 0, face: e.side === 'a' ? 1 : -1, alive: true,
      })
      return
    }
    if (!('id' in e)) return
    const v = this.views.get(e.id)
    if (!v) return
    switch (e.k) {
      case 'move': {
        const to = hexToWorld(e.to)
        this.lookAt(v, to.x)
        this.walks.set(e.id, { from: { x: v.x, z: v.z }, to, start: e.t, ticks: e.ticks })
        this.play(v, 'walk')
        break
      }
      case 'attack':
      case 'cast': {
        const target = this.views.get(e.k === 'attack' ? e.target : e.targets[0])
        if (target) this.lookAt(v, target.x)
        this.play(v, 'attack')
        break
      }
      case 'hp':
        v.hp = e.hp
        v.shield = e.shield
        if (e.delta < 0 && v.anim === 'idle') this.play(v, 'hurt')
        break
      case 'mana':
        v.mana = e.mana
        break
      case 'status':
        if (e.on) v.statuses.add(e.status)
        else v.statuses.delete(e.status)
        break
      case 'revive':
        v.hp = e.hp
        v.shield = 0
        break
      case 'death':
        v.hp = 0
        v.alive = false
        this.walks.delete(e.id)
        this.play(v, 'faint')
        break
    }
  }
}
