import { CONFIG } from '../data/config'
import { EFFECT } from '../data/synergies'
import { unitDef } from '../data/units'
import { BattleLog, shiftOf } from '../game/battleLog'
import type { BattleEvent, ItemId, ModStat, Side, Star, Status, UnitDef } from '../game/types'
import { type Point, hexToWorld } from './coords'
import { Entering, type EntranceKind, type Stage } from './entrance'
import { ONCE, dirOf } from './sheets'

export type Anim = 'idle' | 'walk' | 'attack' | 'hurt' | 'faint'

export interface UnitView extends Point {
  id: number
  side: Side
  defId: string
  star: Star
  clone: boolean
  items: ItemId[]
  scale: number
  hp: number
  maxHp: number
  shield: number
  mana: number
  statuses: Set<Status>
  /** 쓰러질 피해를 버텨서 무적인가. 뛰어올라 무적인 것과 달리 땅에 서 있다. */
  braced?: boolean
  /** 오른 능력치, 내린 능력치가 있는가 */
  up?: boolean
  down?: boolean
  anim: Anim
  /** 비행 시너지로 적 뒤까지 날아가는 중인가 */
  flying?: boolean
  /** 지금 동작이 시작된 틱 */
  animFrom: number
  /** 바라보는 방향. 0은 앞(아래), 2는 오른쪽, 4는 뒤 */
  dir: number
  alive: boolean
  /** 볼에서 나온 정도. 0이면 볼 안, 1이면 다 나왔다. */
  out: number
  ballSize: number
  ballY: number
  ballOpen: boolean
  /** 별이 올라 진화하기 시작한 뒤로 지난 초. 진화하는 중에만 있다. */
  evolving?: number
}
const MODS: ModStat[] = ['atk', 'spAtk', 'def', 'spDef', 'atkSpeed']
/** 볼 없이 서 있는 모습 */
export const STANDING = { out: 1, ballSize: 0, ballY: 0, ballOpen: false }

/** 규칙이 정한 자리. t틱부터 ticks 동안 이 칸으로 온다. */
interface Step extends Point {
  t: number
  ticks: number
}

/** 화면에서 유닛을 움직이는 데만 쓰는 값 */
interface Body {
  steps: Step[]
  /** 규칙이 정한 자리에서 벗어난 만큼 */
  lean: Point
  foe: number | null
  melee: boolean
  /** 이 틱에 날기를 마친다. */
  landing: number
}

/** 앞뒤로 이만큼의 길을 평균 내어 모서리를 둥글린다(틱). */
const SMOOTH = 9
/** 근거리 유닛이 상대와 남기는 거리. 공격 그림이 이만큼을 뛰어들어 때린다. */
const REACH = 1.1
/** 원래 칸에서 벗어날 수 있는 거리 */
const MAX_LEAN = 1.1
/** 줄이 맞아 보이지 않게 유닛마다 조금씩 비켜 서는 거리 */
const LOOSE = 0.2

/** 한 번에 진행할 수 있는 최대 시간. 탭을 숨겼다 돌아와도 전투가 건너뛰지 않는다. */
const MAX_STEP = 0.1
const ANIM_TICKS = { attack: ONCE.attack * CONFIG.tickRate, hurt: ONCE.hurt * CONFIG.tickRate }
/** 승부가 난 뒤 다음 라운드로 가기 전에 결과를 보는 시간 */
export const LINGER_TICKS = 2 * CONFIG.tickRate
/** 상대 맵에서 돌아올 때 볼로 화면을 덮는 시간 */
const BACK_TICKS = 0.4 * CONFIG.tickRate
const SIGN_TICKS = 2 * CONFIG.tickRate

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
  readonly log = new BattleLog()
  private events: BattleEvent[] = []
  private endTick = 0
  private readonly bodies = new Map<number, Body>()
  private next = 0
  private ahead = 0
  /** 이미 알린 기술. 싸우는 중에 아이템을 주어 사건이 밀려도 두 번 알리지 않는다. */
  private told = new Set<string>()
  private readonly entering: Entering | null
  private readonly kind?: EntranceKind

  constructor(events: BattleEvent[], kind?: EntranceKind) {
    this.kind = kind
    this.events = events
    while (events[this.next]?.k === 'spawn' || (events[this.next]?.t === 0 && events[this.next]?.k === 'mana'))
      this.apply(events[this.next++])
    this.swap(events)
    this.entering = kind ? new Entering(kind, [...this.views.values()]) : null
  }

  /** 앞으로의 일을 바꾼다. 싸우는 중에 아이템을 주면 결과가 달라진다. 이미 보여 준 사건까지는 같아야 한다. */
  swap(events: BattleEvent[]): void {
    // 미리 알린 기술도 같은 데까지만 알린 것으로 친다.
    let same = this.next
    while (same < this.ahead && this.events[same].t === events[same]?.t && this.events[same].k === events[same].k) same++
    this.ahead = Math.min(this.ahead, same)
    this.events = events
    this.endTick = (events.at(-1)?.t ?? 0) + LINGER_TICKS
    // 길을 미리 알아야 멈칫하지 않고 이어 걷는다.
    for (const b of this.bodies.values()) b.steps.length = 1
    for (const e of events)
      if (e.k === 'move') this.bodies.get(e.id)?.steps.push({ ...hexToWorld(e.to), t: e.t, ticks: e.ticks })
  }

  /** 볼에서 나오는 중이라 아직 싸우지 않는다. */
  get waiting(): boolean {
    return !!this.entering && !this.entering.done
  }

  /** 방금 갈라져 나온 분신 */
  born(): UnitView[] {
    return this.waiting ? this.entering!.born() : []
  }

  get stage(): Stage | null {
    if (this.kind === 'away' && this.tick >= this.endTick - BACK_TICKS) return 'back'
    // 시작 알림이 다 사라진 뒤에는 비운다. 구경하고 돌아올 때 다시 뜨지 않게.
    return this.tick > SIGN_TICKS ? null : (this.entering?.stage ?? null)
  }

  /** 화면의 시계(초). 싸우기 전에는 0보다 작다. */
  get time(): number {
    return this.tick / CONFIG.tickRate - (this.entering?.left ?? 0)
  }

  /** 승부가 났는가 */
  get over(): boolean {
    return !this.waiting && this.tick >= this.endTick - LINGER_TICKS
  }

  /** 시간을 진행하고 그동안 일어난 사건을 돌려준다. */
  step(dtSeconds: number, speed: number): BattleEvent[] {
    if (this.done) return []
    if (this.waiting) {
      this.entering!.step(Math.min(dtSeconds, MAX_STEP))
      return []
    }
    const ticks = Math.min(dtSeconds, MAX_STEP) * (this.over ? 1 : speed) * CONFIG.tickRate
    // 결과를 보는 동안에는 시계를 멈춘다.
    if (!this.over) this.log.time = (this.tick + ticks) / CONFIG.tickRate
    this.tick += ticks
    const from = this.next
    while (this.next < this.events.length && this.events[this.next].t <= this.tick) this.apply(this.events[this.next++])
    for (const v of this.views.values()) this.settle(v, ticks)
    this.done = this.tick >= this.endTick
    return this.events.slice(from, this.next)
  }

  /** ticks 안에 쓸 기술을 차례로 한 번씩 알려 준다. 힘을 모으는 모습을 미리 보여 주는 데 쓴다. */
  nextCast(ticks: number): Extract<BattleEvent, { k: 'cast' }> | null {
    while (this.ahead < this.events.length && this.events[this.ahead].t <= this.tick + ticks) {
      const e = this.events[this.ahead++]
      // 다른 전투를 보는 사이 지나간 기술은 건너뛴다.
      if (e.k !== 'cast' || e.t <= this.tick || this.told.has(`${e.id} ${e.t}`)) continue
      this.told.add(`${e.id} ${e.t}`)
      return e
    }
    return null
  }

  /** 다른 전투를 보다가 와도 같은 때부터 이어 보이도록 빨리 감는다. */
  seek(tick: number): this {
    while (this.tick < tick && !this.done) this.step(Math.min(MAX_STEP, (tick - this.tick) / CONFIG.tickRate), 1)
    this.ahead = this.next
    return this
  }

  /** 튕겼다 돌아왔다. tick 까지 본 뒤로 seconds 초가 흐른 모습으로 간다. 그사이 승부가 났으면 결과부터 보여 준다. */
  resume(tick: number, seconds: number): this {
    this.seek(tick).pass(seconds)
    return this
  }

  /** 화면을 못 본 seconds 초를 한 번에 흘려보낸다. 승부가 나면 거기서 멈춘다. */
  pass(seconds: number): void {
    for (let left = seconds; left > 0 && !this.over; left -= MAX_STEP) this.step(Math.min(MAX_STEP, left), 1)
    this.ahead = this.next
  }

  private play(v: UnitView, anim: Anim): void {
    v.anim = anim
    v.animFrom = this.tick
  }

  /** 규칙대로라면 t틱에 있을 자리. axis 하나씩 구해 객체를 만들지 않는다. */
  private raw(steps: Step[], axis: 'x' | 'z', t: number): number {
    let i = steps.length - 1
    while (i > 0 && steps[i].t > t) i--
    if (i === 0) return steps[0][axis]
    const from = steps[i - 1][axis]
    return from + (steps[i][axis] - from) * Math.min(1, (t - steps[i].t) / steps[i].ticks)
  }

  private path(steps: Step[], axis: 'x' | 'z'): number {
    if (steps.length === 1) return steps[0][axis]
    let [sum, weight] = [0, 0]
    for (let k = -SMOOTH; k <= SMOOTH; k++) {
      const w = SMOOTH + 1 - Math.abs(k)
      sum += this.raw(steps, axis, this.tick + k) * w
      weight += w
    }
    return sum / weight
  }

  private settle(v: UnitView, ticks: number): void {
    const body = this.bodies.get(v.id)!
    if ((v.anim === 'attack' || v.anim === 'hurt') && this.tick - v.animFrom >= ANIM_TICKS[v.anim]) this.play(v, 'idle')
    if (!v.alive) return
    v.flying = this.tick < body.landing
    const { lean } = body
    const [x, z] = [this.path(body.steps, 'x'), this.path(body.steps, 'z')]
    const [dx, dz] = [x - (v.x - lean.x), z - (v.z - lean.z)]
    const moving = Math.hypot(dx, dz) > 0.03 * ticks
    if (v.anim === 'idle' || v.anim === 'walk') {
      if (moving) v.dir = dirOf(dx, dz)
      if (moving !== (v.anim === 'walk')) this.play(v, moving ? 'walk' : 'idle')
    }
    // 근거리는 상대 앞까지 붙고, 나머지는 제자리에서 조금 비켜 선다.
    let [toX, toZ] = [Math.sin(v.id * 12.9) * LOOSE, Math.cos(v.id * 7.3) * LOOSE]
    const foe = body.foe === null ? undefined : this.views.get(body.foe)
    if (body.melee && foe?.alive) {
      const [ax, az] = [x - foe.x, z - foe.z]
      const far = Math.hypot(ax, az) || 1
      const go = Math.min(MAX_LEAN, Math.max(0, far - REACH)) / far
      ;[toX, toZ] = [-ax * go, -az * go]
    }
    // 쓰러뜨린 뒤에는 다음 걸음까지 그 자리에 선다. 선 채로 뒤로 미끄러지지 않게.
    else if (body.melee && foe) [toX, toZ] = [lean.x, lean.z]
    const ease = 1 - Math.exp(-ticks * 0.16)
    lean.x += (toX - lean.x) * ease
    lean.z += (toZ - lean.z) * ease
    v.x = x + lean.x
    v.z = z + lean.z
  }

  private lookAt(v: UnitView, to: Point): void {
    if (Math.hypot(to.x - v.x, to.z - v.z) > 0.1) v.dir = dirOf(to.x - v.x, to.z - v.z)
  }

  private apply(e: BattleEvent): void {
    this.log.add(e)
    if (e.k === 'spawn') {
      const at = hexToWorld(e.at)
      this.bodies.set(e.id, { steps: [{ ...at, t: 0, ticks: 1 }], lean: { x: 0, z: 0 }, foe: null, melee: unitDef(e.defId).stats.range === 1, landing: 0 })
      this.views.set(e.id, {
        id: e.id, side: e.side, defId: e.defId, star: e.star, clone: e.clone, items: e.items, scale: e.scale,
        ...at,
        hp: e.hp, maxHp: e.hp, shield: 0, mana: 0, statuses: new Set(),
        anim: 'idle', animFrom: 0, dir: e.side === 'a' ? 4 : 0, alive: true, ...STANDING,
      })
      return
    }
    // 뛰어오른 채로 전투가 끝나면 내려놓는다. 끝난 뒤에는 상태가 풀리는 사건이 오지 않는다.
    if (e.k === 'end') for (const v of this.views.values()) v.statuses.delete('invuln')
    if (!('id' in e)) return
    const v = this.views.get(e.id)
    if (!v) return
    if (e.k === 'stats' || e.k === 'gear') {
      const unit = this.log.units.get(e.id)!
      v.up = MODS.some((k) => shiftOf(unit, k) > 0)
      v.down = MODS.some((k) => shiftOf(unit, k) < 0)
    }
    switch (e.k) {
      case 'move':
        this.bodies.get(e.id)!.foe = null
        break
      case 'synergy':
        // 내려앉는 데 걸리는 만큼 먼저 내려온다.
        if (e.type === 'flying') this.bodies.get(e.id)!.landing = e.t + EFFECT.flyingTime * CONFIG.tickRate * 0.7
        break
      case 'attack':
      case 'cast': {
        if (e.k === 'cast') v.braced = false
        const target = this.views.get(e.k === 'attack' ? e.target : e.targets[0])
        if (target) this.lookAt(v, target)
        if (e.k === 'attack') this.bodies.get(e.id)!.foe = e.target
        if (v.alive) this.play(v, 'attack')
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
      case 'gear':
        ;[v.items, v.hp, v.maxHp] = [e.items, e.hp, e.maxHp]
        break
      case 'status':
        if (e.on) v.statuses.add(e.status)
        else v.statuses.delete(e.status)
        if (e.status === 'invuln') v.braced = false
        break
      case 'revive':
        v.braced = true
        v.hp = e.hp
        v.shield = 0
        break
      case 'death':
        v.hp = 0
        v.alive = false
        v.statuses.delete('invuln')
        this.play(v, 'faint')
        break
    }
  }
}
