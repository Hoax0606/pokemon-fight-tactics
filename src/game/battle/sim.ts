import { CONFIG } from '../../data/config'
import { unitDef } from '../../data/units'
import { distance, neighbors, toBattleHex } from '../hex'
import { itemStats } from '../items'
import { Rng } from '../rng'
import type { BattleEvent, BattleResult, BattleSetup, Hex, Side, Star, Stats, Status, TypeId, Unit } from '../types'
import { starScale } from '../units'
import { castSkill } from './skills'

export type DamageKind = 'physical' | 'special' | 'true'
type EventBody = BattleEvent extends infer E ? (E extends BattleEvent ? Omit<E, 't'> : never) : never

export interface Fighter {
  id: number
  side: Side
  defId: string
  star: Star
  types: TypeId[]
  at: Hex
  alive: boolean
  clone: boolean
  hp: number
  maxHp: number
  shield: number
  mana: number
  /** 화면에 보이는 크기 배율 */
  scale: number
  stats: Stats
  target: number | null
  /** 다음에 행동할 수 있는 틱 */
  nextAttack: number
  statuses: Partial<Record<Status, { until: number; power: number }>>
  stacks: Record<string, number>
}

export const seconds = (s: number): number => Math.round(s * CONFIG.tickRate)

const OVERTIME = seconds(CONFIG.battleSeconds)
const LIMIT = OVERTIME + seconds(CONFIG.overtimeSeconds)
const MAX_ATTACK_SPEED = 5
const other = (side: Side): Side => (side === 'a' ? 'b' : 'a')
const key = (h: Hex) => h.r * 7 + h.c

function toFighter(unit: Unit, side: Side, id: number): Fighter {
  if (unit.pos.zone !== 'board') throw new Error('보드 유닛만 싸울 수 있습니다')
  const def = unitDef(unit.defId)
  const item = itemStats(unit.items)
  const scale = starScale(unit.star)
  const stats: Stats = {
    ...def.stats,
    hp: def.stats.hp * scale + item.hp,
    atk: def.stats.atk * scale + item.atk,
    def: def.stats.def + item.def,
    spAtk: def.stats.spAtk + item.spAtk,
    spDef: def.stats.spDef + item.spDef,
    atkSpeed: def.stats.atkSpeed * (1 + item.atkSpeed),
  }
  return {
    id, side, defId: unit.defId, star: unit.star, types: def.types,
    at: toBattleHex(unit.pos, side),
    alive: true, clone: false,
    hp: stats.hp, maxHp: stats.hp, shield: 0,
    mana: Math.min(stats.manaMax, stats.manaStart + item.mana),
    scale: 1, stats, target: null, nextAttack: 0, statuses: {}, stacks: {},
  }
}

export class Sim {
  tick = 0
  readonly rng: Rng
  readonly fighters: Fighter[]
  readonly events: BattleEvent[] = []
  winner: Side | 'draw' | null = null
  private readonly record: boolean
  /** 먼저 움직이는 쪽. 틱마다 바꿔 한쪽이 계속 유리하지 않게 한다. */
  private first: Side

  constructor(a: BattleSetup, b: BattleSetup, seed: number, record = true) {
    this.rng = new Rng(seed)
    this.record = record
    this.first = this.rng.int(2) ? 'a' : 'b'
    const onBoard = (s: BattleSetup) => s.units.filter((u) => u.pos.zone === 'board')
    const units = [...onBoard(a).map((u) => [u, 'a'] as const), ...onBoard(b).map((u) => [u, 'b'] as const)]
    this.fighters = units.map(([u, side], id) => toFighter(u, side, id))
    for (const f of this.fighters) this.emitSpawn(f)
    this.checkEnd()
  }

  emit(e: EventBody): void {
    if (this.record) this.events.push({ t: this.tick, ...e } as BattleEvent)
  }

  private emitSpawn(f: Fighter): void {
    this.emit({
      k: 'spawn', id: f.id, side: f.side, defId: f.defId, star: f.star, at: f.at,
      hp: f.maxHp, scale: f.scale, clone: f.clone,
    })
    if (f.mana > 0) this.emit({ k: 'mana', id: f.id, mana: f.mana })
  }

  team(side: Side): Fighter[] {
    return this.fighters.filter((f) => f.alive && f.side === side)
  }

  foes(side: Side): Fighter[] {
    return this.team(other(side))
  }

  /** 사거리 안의 기존 대상을 유지하고, 아니면 가장 가까운 적을 고른다. */
  targetOf(f: Fighter): Fighter | null {
    const old = f.target === null ? null : this.fighters[f.target]
    if (old?.alive && distance(f.at, old.at) <= f.stats.range) return old
    let best: Fighter | null = null
    for (const e of this.foes(f.side)) if (!best || distance(f.at, e.at) < distance(f.at, best.at)) best = e
    f.target = best?.id ?? null
    return best
  }

  has(f: Fighter, status: Status): boolean {
    return (f.statuses[status]?.until ?? 0) > this.tick
  }

  addStatus(dst: Fighter, status: Status, ticks: number, power: number): void {
    if (!dst.alive) return
    const old = this.has(dst, status) ? dst.statuses[status] : undefined
    if (!old) this.emit({ k: 'status', id: dst.id, status, on: true })
    dst.statuses[status] = {
      until: Math.max(old?.until ?? 0, this.tick + ticks),
      power: Math.max(old?.power ?? 0, power),
    }
  }

  gainMana(f: Fighter, amount: number): void {
    const mana = Math.min(f.stats.manaMax, f.mana + amount)
    if (!f.alive || mana === f.mana) return
    f.mana = mana
    this.emit({ k: 'mana', id: f.id, mana })
  }

  private emitHp(f: Fighter, delta: number, crit = false): void {
    this.emit({ k: 'hp', id: f.id, hp: f.hp, shield: f.shield, delta, crit })
  }

  addShield(dst: Fighter, amount: number): void {
    if (!dst.alive || amount <= 0) return
    dst.shield += amount
    this.emitHp(dst, 0)
  }

  heal(dst: Fighter, amount: number): void {
    const gained = Math.min(amount, dst.maxHp - dst.hp)
    if (!dst.alive || gained <= 0) return
    dst.hp += gained
    this.emitHp(dst, gained)
  }

  hit(_src: Fighter | null, dst: Fighter, raw: number, kind: DamageKind, crit = false): void {
    if (!dst.alive || this.has(dst, 'invuln')) return
    let amount = this.tick >= OVERTIME ? raw * CONFIG.overtimeMult : raw
    if (kind === 'physical') amount *= 100 / (100 + dst.stats.def)
    if (kind === 'special') amount *= 100 / (100 + dst.stats.spDef)
    const absorbed = Math.min(dst.shield, amount)
    const lost = Math.min(dst.hp, amount - absorbed)
    dst.shield -= absorbed
    dst.hp -= lost
    this.emitHp(dst, -amount, crit)
    if (dst.hp <= 0) this.kill(dst)
    else this.gainMana(dst, Math.min(CONFIG.manaOnHitMax, (lost / dst.maxHp) * CONFIG.manaOnHitScale))
  }

  private kill(f: Fighter): void {
    f.alive = false
    this.emit({ k: 'death', id: f.id })
  }

  private attackTicks(f: Fighter): number {
    const slow = this.has(f, 'slow') ? f.statuses.slow!.power : 0
    const speed = f.stats.atkSpeed * (1 - slow) * (this.tick >= OVERTIME ? CONFIG.overtimeMult : 1)
    return Math.max(1, Math.round(CONFIG.tickRate / Math.min(MAX_ATTACK_SPEED, speed)))
  }

  private attack(src: Fighter, dst: Fighter): void {
    const crit = this.rng.float() < CONFIG.critChance
    this.emit({ k: 'attack', id: src.id, target: dst.id, miss: false })
    this.hit(src, dst, src.stats.atk * (crit ? CONFIG.critMult : 1), 'physical', crit)
    this.gainMana(src, CONFIG.manaPerAttack)
  }

  private cast(src: Fighter): void {
    src.mana = 0
    this.emit({ k: 'mana', id: src.id, mana: 0 })
    castSkill(this, src, 1, 0)
  }

  /** 적을 때릴 수 있는 가장 가까운 빈 칸으로 가는 첫 칸 */
  private pathStep(f: Fighter): Hex | null {
    const taken = new Set(this.fighters.filter((o) => o.alive).map((o) => key(o.at)))
    const foes = this.foes(f.side)
    const seen = new Set([key(f.at)])
    let edge: { at: Hex; first: Hex | null }[] = [{ at: f.at, first: null }]
    while (edge.length) {
      const nextEdge: typeof edge = []
      for (const { at, first } of edge)
        for (const n of neighbors(at)) {
          if (seen.has(key(n)) || taken.has(key(n))) continue
          seen.add(key(n))
          if (foes.some((e) => distance(n, e.at) <= f.stats.range)) return first ?? n
          nextEdge.push({ at: n, first: first ?? n })
        }
      edge = nextEdge
    }
    return null
  }

  private act(f: Fighter): void {
    if (!f.alive || this.tick < f.nextAttack || this.has(f, 'stun')) return
    const target = this.targetOf(f)
    if (!target) return
    if (distance(f.at, target.at) > f.stats.range) {
      const to = this.pathStep(f)
      if (!to) return
      f.at = to
      f.nextAttack = this.tick + CONFIG.moveTicks
      this.emit({ k: 'move', id: f.id, to, ticks: CONFIG.moveTicks })
      return
    }
    f.nextAttack = this.tick + this.attackTicks(f)
    if (f.mana >= f.stats.manaMax) this.cast(f)
    else this.attack(f, target)
  }

  private expireStatuses(): void {
    for (const f of this.fighters)
      for (const status of Object.keys(f.statuses) as Status[])
        if (f.statuses[status]!.until <= this.tick) {
          delete f.statuses[status]
          if (f.alive) this.emit({ k: 'status', id: f.id, status, on: false })
        }
  }

  private checkEnd(): void {
    const a = this.team('a').length
    const b = this.team('b').length
    if (a && b && this.tick < LIMIT) return
    this.winner = a && !b ? 'a' : b && !a ? 'b' : 'draw'
    this.emit({ k: 'end', winner: this.winner })
  }

  step(): void {
    if (this.winner) return
    this.expireStatuses()
    for (const side of [this.first, other(this.first)])
      for (const f of this.fighters) if (f.side === side) this.act(f)
    this.first = other(this.first)
    this.tick++
    this.checkEnd()
  }

  result(): BattleResult {
    const count = (side: Side) => this.team(side).filter((f) => !f.clone).length
    return {
      winner: this.winner ?? 'draw',
      survivors: { a: count('a'), b: count('b') },
      ticks: this.tick,
      events: this.events,
    }
  }
}

export function simulate(a: BattleSetup, b: BattleSetup, seed: number, record = true): BattleResult {
  const s = new Sim(a, b, seed, record)
  while (!s.winner) s.step()
  return s.result()
}
