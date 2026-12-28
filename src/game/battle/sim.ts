import { CONFIG } from '../../data/config'
import { EFFECT } from '../../data/synergies'
import { unitDef } from '../../data/units'
import { COLS, ROWS, distance, neighbors, toBattleHex } from '../hex'
import { Rng } from '../rng'
import type { BattleEvent, BattleResult, BattleSetup, Gift, Hex, HpKind, ItemId, ModStat, Side, Source, Star, StartStats, StatMod, Stats, Status, TypeId, Unit } from '../types'
import { unitStats } from '../units'
import { countTypes, tierOf } from '../synergy'
import { gearOf } from './itemEffects'
import { castSkill } from './skills'
import { START_ORDER, TYPE_EFFECTS, type TypeEffect } from './typeEffects'

export type DamageKind = 'physical' | 'special' | 'true' | 'reflect'
type EventBody = BattleEvent extends infer E ? (E extends BattleEvent ? Omit<E, 't'> : never) : never

interface Hold {
  until: number
  power: number
  from: number | null
}
/** 지금 듣는 상태이상. rest는 이것이 끝난 뒤에 들을 더 약한 것들이고, 센 차례로 놓인다. */
interface StatusHold extends Hold {
  rest: Hold[]
}

export interface Fighter {
  id: number
  side: Side
  defId: string
  star: Star
  types: TypeId[]
  items: ItemId[]
  /** 지닌 완성품의 효과와 수 */
  gear: [TypeEffect, number][]
  at: Hex
  alive: boolean
  clone: boolean
  hp: number
  maxHp: number
  /** 시너지가 곱하지 않고 더해 준 몫. 싸우는 중에 받은 아이템은 이 몫을 부풀리지 않는다. */
  flat: { hp: number; spAtk: number }
  shield: number
  mana: number
  /** 화면에 보이는 크기 배율 */
  scale: number
  stats: Stats
  target: number | null
  /** 다음에 행동할 수 있는 틱 */
  nextAttack: number
  statuses: Partial<Record<Status, StatusHold>>
  stacks: Record<string, number>
  /** 기술로 바뀐 능력치 */
  mods: { key: string; stat: ModStat; add: number; mult: number; until: number }[]
}

export const seconds = (s: number): number => Math.round(s * CONFIG.tickRate)

const OVERTIME = seconds(CONFIG.battleSeconds)
const LIMIT = OVERTIME + seconds(CONFIG.overtimeSeconds)
const MAX_ATTACK_SPEED = 5
const other = (side: Side): Side => (side === 'a' ? 'b' : 'a')
export const DEBUFFS: Status[] = ['burn', 'poison', 'slow', 'stun', 'root', 'taunt']
const key = (h: Hex) => h.r * 7 + h.c

function toFighter(unit: Unit, side: Side, id: number): Fighter {
  if (unit.pos.zone !== 'board') throw new Error('보드 유닛만 싸울 수 있습니다')
  const def = unitDef(unit.defId)
  const stats = unitStats(unit)
  return {
    id, side, defId: unit.defId, star: unit.star, types: def.types, items: unit.items, gear: gearOf({ items: unit.items, types: def.types }),
    at: toBattleHex(unit.pos, side),
    alive: true, clone: false,
    hp: stats.hp, maxHp: stats.hp, flat: { hp: 0, spAtk: 0 }, shield: 0,
    mana: stats.manaStart,
    scale: 1, stats, target: null, nextAttack: 0, statuses: {}, stacks: {}, mods: [],
  }
}

function tiersOf(setup: BattleSetup): Partial<Record<TypeId, number>> {
  const counts = Object.entries(countTypes(setup.units)) as [TypeId, number][]
  return Object.fromEntries(counts.map(([type, n]) => [type, tierOf(type, n)]))
}

const skillPower = (f: Fighter) => 1 + (f.stacks.skillBonus ?? 0)

const MOD_STATS: ModStat[] = ['atk', 'spAtk', 'def', 'spDef', 'atkSpeed']

/** 지금 최대 체력과 기력까지 담은 능력치 */
const statsOf = (f: Fighter): StartStats => ({ ...f.stats, hp: f.maxHp, manaStart: f.mana, skillPower: skillPower(f) })

export class Sim {
  tick = 0
  readonly rng: Rng
  readonly fighters: Fighter[]
  readonly events: BattleEvent[] = []
  winner: Side | 'draw' | null = null
  /** 켜진 시너지 단계. 전투 중에는 바뀌지 않는다. */
  readonly tiers: Record<Side, Partial<Record<TypeId, number>>>
  private readonly active: Record<Side, [TypeEffect, number, TypeId][]>
  private readonly record: boolean
  /** 화면에 마지막으로 알린 능력치 */
  private readonly shown = new Map<number, Record<ModStat, number>>()
  private queue: { at: number; run: () => void }[] = []
  /** 먼저 움직이는 쪽. 틱마다 바꿔 한쪽이 계속 유리하지 않게 한다. */
  private first: Side
  /** 싸우는 중에 받을 아이템 */
  private readonly gifts: { t: number; to: Fighter; items: ItemId[] }[]

  constructor(a: BattleSetup, b: BattleSetup, seed: number, record = true, gifts: Gift[] = []) {
    this.rng = new Rng(seed)
    this.record = record
    this.first = this.rng.int(2) ? 'a' : 'b'
    const onBoard = (s: BattleSetup) => s.units.filter((u) => u.pos.zone === 'board')
    const units = [...onBoard(a).map((u) => [u, 'a'] as const), ...onBoard(b).map((u) => [u, 'b'] as const)]
    this.fighters = units.map(([u, side], id) => toFighter(u, side, id))
    this.gifts = gifts.map(({ t, uid, items }) => ({ t, items, to: this.fighters[units.findIndex(([u, side]) => side === 'a' && u.uid === uid)] }))
    this.tiers = { a: tiersOf(a), b: tiersOf(b) }
    const activeOf = (side: Side) =>
      START_ORDER.flatMap((type): [TypeEffect, number, TypeId][] => {
        const tier = this.tiers[side][type]
        return tier ? [[TYPE_EFFECTS[type], tier, type]] : []
      })
    this.active = { a: activeOf('a'), b: activeOf('b') }
    for (const type of START_ORDER)
      for (const side of ['a', 'b'] as const) {
        const tier = this.tiers[side][type]
        if (tier) TYPE_EFFECTS[type].onStart?.(this, side, tier, this.bearers(side, type))
      }
    for (const f of this.fighters) for (const [effect, n] of f.gear) effect.onStart?.(this, f.side, n, [f])
    // 시작 효과가 자리와 분신을 바꾸므로 등장 사건을 그 뒤에 만들고 앞에 둔다.
    const started = this.events.splice(0)
    for (const f of this.fighters) this.emitSpawn(f)
    this.events.push(...started)
    this.checkEnd()
  }

  emit(e: EventBody): void {
    if (this.record) this.events.push({ t: this.tick, ...e } as BattleEvent)
  }

  /** 바뀐 유닛만 알린다. */
  private emitStats(): void {
    if (!this.record) return
    for (const f of this.fighters) {
      if (!f.alive) continue
      const now = this.statsNow(f)
      const old = this.shown.get(f.id)
      if (old && MOD_STATS.every((k) => old[k] === now[k])) continue
      this.shown.set(f.id, now)
      this.emit({ k: 'stats', id: f.id, now })
    }
  }

  private statsNow(f: Fighter): Record<ModStat, number> {
    return {
      atk: this.statOf(f, 'atk'), spAtk: this.statOf(f, 'spAtk'),
      def: this.statOf(f, 'def'), spDef: this.statOf(f, 'spDef'), atkSpeed: this.speedOf(f),
    }
  }

  private emitSpawn(f: Fighter): void {
    const now = this.statsNow(f)
    this.shown.set(f.id, now)
    this.emit({
      k: 'spawn', id: f.id, side: f.side, defId: f.defId, star: f.star, at: f.at,
      hp: f.maxHp, scale: f.scale, clone: f.clone, items: f.items, stats: { ...statsOf(f), ...now },
    })
    if (f.mana > 0) this.emit({ k: 'mana', id: f.id, mana: f.mana })
  }

  team(side: Side): Fighter[] {
    return this.fighters.filter((f) => f.alive && f.side === side)
  }

  foes(side: Side): Fighter[] {
    return this.team(other(side))
  }

  private bearers(side: Side, type: TypeId): Fighter[] {
    return this.team(side).filter((f) => f.types.includes(type))
  }

  /** 유닛이 가진 타입 가운데 켜진 시너지와 지닌 아이템의 효과를 차례로 부른다. */
  private eachEffect(f: Fighter, call: (e: TypeEffect, tier: number) => void): void {
    for (const type of f.types) {
      const tier = this.tiers[f.side][type]
      if (tier) call(TYPE_EFFECTS[type], tier)
    }
    for (const [effect, n] of f.gear) call(effect, n)
  }

  /** 한쪽에 켜진 모든 시너지의 효과를 차례로 부른다. */
  private eachSynergy(side: Side, call: (e: TypeEffect, tier: number, type: TypeId) => void): void {
    for (const [effect, tier, type] of this.active[side]) call(effect, tier, type)
  }

  addClone(src: Fighter, at: Hex, ratio: number): void {
    const hp = src.maxHp * ratio
    this.fighters.push({
      ...src,
      id: this.fighters.length, at, clone: true, hp, maxHp: hp, shield: 0, mana: 0,
      stats: { ...src.stats, atk: src.stats.atk * ratio }, statuses: {}, stacks: {}, mods: [],
    })
  }

  /** rank가 가장 낮은 빈 칸. 같으면 from에 가까운 칸 */
  freeCell(from: Hex, rank: (h: Hex) => number): Hex | null {
    let best: Hex | null = null
    let score = Infinity
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (this.fighters.some((f) => f.alive && f.at.r === r && f.at.c === c)) continue
        const v = rank({ r, c }) * 100 + distance(from, { r, c })
        if (v < score) [best, score] = [{ r, c }, v]
      }
    return best
  }

  /** 지금보다 rank가 낮은 빈 칸이 있으면 기술로 옮긴다. */
  shift(f: Fighter, rank: (h: Hex) => number, ticks = CONFIG.skillMoveTicks): void {
    const to = this.freeCell(f.at, rank)
    if (!f.alive || !to || rank(to) >= rank(f.at)) return
    f.at = to
    f.nextAttack = Math.max(f.nextAttack, this.tick + ticks)
    this.emit({ k: 'move', id: f.id, to, ticks })
  }

  /** 사거리 안의 기존 대상을 유지하고, 아니면 가장 가까운 적을 고른다. */
  targetOf(f: Fighter): Fighter | null {
    const by = this.has(f, 'taunt') ? this.fighters[f.stacks.tauntBy] : null
    if (by?.alive) return by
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

  /** 걸렸으면 true. from은 화상과 독이 누구의 피해인지 남기는 데 쓴다. */
  addStatus(dst: Fighter, status: Status, ticks: number, power: number, from: number | null = null): boolean {
    if (!dst.alive) return false
    if (DEBUFFS.includes(status)) {
      if (this.has(dst, 'immune') || this.has(dst, 'invuln')) return false
      if (dst.stacks.ward) {
        dst.stacks.ward = 0
        return false
      }
    }
    if (status === 'immune') this.clearDebuffs(dst)
    const old = dst.statuses[status]
    if (!old) this.emit({ k: 'status', id: dst.id, status, on: true })
    // 가장 센 것이 듣고, 그보다 약하지만 오래가는 것은 뒤에서 기다린다. 약한 것이 센 것의 시간을 늘리지 않는다.
    const holds = [{ until: this.tick + ticks, power, from }, ...(old ? [old, ...old.rest] : [])].sort((a, b) => b.power - a.power || b.until - a.until)
    let last = this.tick
    const [top, ...rest] = holds.filter((h) => h.until > last && (last = h.until))
    dst.statuses[status] = { until: top.until, power: top.power, from: top.power === power ? (from ?? top.from) : top.from, rest }
    return true
  }

  addPoison(dst: Fighter, stacks: number, power: number, from: number | null): void {
    if (!this.has(dst, 'poison')) dst.stacks.poison = 0
    this.addStatus(dst, 'poison', seconds(EFFECT.poisonSeconds), power, from)
    if (this.has(dst, 'poison')) dst.stacks.poison = Math.min(EFFECT.poisonMaxStacks, (dst.stacks.poison ?? 0) + stacks)
  }

  /** 정한 시간 뒤에 할 일을 예약한다. */
  later(secs: number, run: () => void): void {
    this.queue.push({ at: this.tick + seconds(secs), run })
  }

  private runQueue(): void {
    const due = this.queue.filter((q) => q.at <= this.tick)
    if (!due.length) return
    this.queue = this.queue.filter((q) => q.at > this.tick)
    for (const q of due) q.run()
  }

  /** 대상의 보호막 전부와 공격력 일부를 자신에게 옮긴다. */
  steal(src: Fighter, dst: Fighter, key: string, ratio: number): void {
    const { shield } = dst
    if (shield > 0) {
      dst.shield = 0
      this.emitHp(dst, 0)
      // 새로 만든 보호막이 아니라서 연장전에도 줄이지 않는다.
      if (src.alive) {
        src.shield += shield
        this.emitHp(src, 0, false, { from: src.id, cause: 'skill' }, 'shield', shield)
      }
    }
    if (!dst.alive || this.has(dst, 'immune')) return
    this.addMod(src, key, { stat: 'atk', add: this.statOf(dst, 'atk') * ratio })
    this.addMod(dst, key, { stat: 'atk', mult: -ratio })
  }

  /** 기술로 바뀐 것까지 반영한 지금 능력치 */
  statOf(f: Fighter, stat: ModStat): number {
    let [add, mult] = [0, 1]
    for (const m of f.mods)
      if (m.stat === stat && m.until > this.tick) {
        add += m.add
        mult += m.mult
      }
    return Math.max(0, (f.stats[stat] + add) * Math.max(0.1, mult))
  }

  /** 시간제 변화는 key가 같으면 갈아 끼우고, 전투 끝까지 가는 변화는 쌓는다. */
  addMod(dst: Fighter, key: string, { stat, add = 0, mult = 0, secs }: StatMod): void {
    if (!dst.alive || ((add < 0 || mult < 0) && this.has(dst, 'immune'))) return
    if (secs !== undefined) dst.mods = dst.mods.filter((m) => m.key !== key || m.stat !== stat)
    dst.mods.push({ key, stat, add, mult, until: secs === undefined ? Infinity : this.tick + seconds(secs) })
  }

  private clearDebuffs(f: Fighter): void {
    f.mods = f.mods.filter((m) => m.add >= 0 && m.mult >= 0)
    for (const status of DEBUFFS)
      if (f.statuses[status]) {
        delete f.statuses[status]
        this.emit({ k: 'status', id: f.id, status, on: false })
      }
  }

  /** 싸우는 중에 아이템을 갈아 끼운다. 능력치는 늘어난 만큼 바로 늘고, 새 완성품의 시작 효과도 이때 나온다. */
  private wear(f: Fighter, items: ItemId[]): void {
    if (!f.alive) return
    const [was, now] = [unitStats(f), unitStats({ ...f, items })]
    // 시너지가 곱한 능력치는 비율로, 더한 능력치는 차이로 옮긴다.
    const grown = (f.maxHp - f.flat.hp) * (now.hp / was.hp - 1)
    f.maxHp += grown
    f.hp += grown
    for (const k of ['atk', 'atkSpeed'] as const) f.stats[k] *= now[k] / was[k]
    f.stats.spAtk += (f.stats.spAtk - f.flat.spAtk) * (now.spAtk / was.spAtk - 1)
    for (const k of ['def', 'spDef', 'crit', 'critMult'] as const) f.stats[k] += now[k] - was[k]
    const held = new Map(f.gear)
    f.items = items
    f.gear = gearOf(f)
    const shown = this.statsNow(f)
    this.shown.set(f.id, shown)
    this.emit({ k: 'gear', id: f.id, items, hp: f.hp, maxHp: f.maxHp, stats: { ...statsOf(f), ...shown } })
    this.gainMana(f, now.manaStart - was.manaStart, true)
    const { mana } = f
    for (const [effect, n] of f.gear) if (n > (held.get(effect) ?? 0)) effect.onStart?.(this, f.side, n - (held.get(effect) ?? 0), [f])
    if (f.mana !== mana) this.emit({ k: 'mana', id: f.id, mana: f.mana })
  }

  /** force는 이어지는 기술 중에도 채운다. */
  gainMana(f: Fighter, amount: number, force = false): void {
    if (!force && amount > 0 && (f.stacks.lockUntil ?? 0) > this.tick) return
    const mana = Math.max(0, Math.min(f.stats.manaMax, f.mana + amount))
    if (!f.alive || mana === f.mana) return
    f.mana = mana
    this.emit({ k: 'mana', id: f.id, mana })
  }

  private emitHp(f: Fighter, delta: number, crit = false, source?: Source, kind: HpKind = 'true', amount = 0): void {
    const by = source && { from: source.from, cause: source.cause, kind, amount }
    this.emit({ k: 'hp', id: f.id, hp: f.hp, shield: f.shield, delta, crit, by })
    if (delta < 0) this.eachEffect(f, (e, n) => e.hurt?.(this, n, f))
  }

  /** 연장전에 들어간 뒤 몇 번째 1초인지. 연장전이 아니면 0 */
  private get overtime(): number {
    return this.tick < OVERTIME ? 0 : 1 + Math.floor((this.tick - OVERTIME) / CONFIG.tickRate)
  }
  private get frenzy(): number {
    let grown = 1
    for (let i = this.overtime; i > 0; i--) grown *= CONFIG.overtimeGrow
    return grown
  }
  private get mending(): number {
    return 1 - Math.min(CONFIG.overtimeHealCutMax, CONFIG.overtimeHealCut * this.overtime)
  }

  addShield(dst: Fighter, amount: number, source: Source): void {
    amount *= this.mending
    if (!dst.alive || amount <= 0) return
    dst.shield += amount
    this.emitHp(dst, 0, false, source, 'shield', amount)
  }

  heal(dst: Fighter, amount: number, source: Source): void {
    amount *= this.mending
    this.eachEffect(dst, (e, tier) => (amount *= e.mend?.(tier) ?? 1))
    this.eachSynergy(other(dst.side), (e, tier) => (amount *= e.foeHeal?.(this, tier, dst) ?? 1))
    const gained = Math.min(amount, dst.maxHp - dst.hp)
    if (!dst.alive || gained <= 0) return
    dst.hp += gained
    this.emitHp(dst, gained, false, source, 'heal', gained)
  }

  /** 줄어든 보호막과 체력의 합을 돌려준다. pierce는 무시하는 방어 비율이다. */
  hit(
    src: Fighter | null, dst: Fighter, raw: number, kind: DamageKind, crit = false, pierce = 0,
    source: Source = { from: src?.id ?? null, cause: 'attack' },
  ): number {
    if (!dst.alive || this.has(dst, 'invuln')) return 0
    if (src && dst.stacks.block) {
      dst.stacks.block--
      return 0
    }
    // 반사 피해는 이미 연장전 배율이 들어간 값에서 나온다.
    let amount = kind === 'reflect' ? raw : raw * this.frenzy
    if (src) this.eachEffect(src, (e, tier) => (amount *= e.damage?.(tier, dst, src, kind) ?? 1))
    this.eachEffect(dst, (e, tier) => (amount *= e.taken?.(tier, kind) ?? 1))
    if (amount <= 0) return 0
    if (kind === 'physical') amount *= 100 / (100 + this.statOf(dst, 'def') * (1 - pierce))
    if (kind === 'special') amount *= 100 / (100 + this.statOf(dst, 'spDef') * (1 - pierce))
    const absorbed = Math.min(dst.shield, amount)
    const lost = Math.min(dst.hp, amount - absorbed)
    dst.shield -= absorbed
    dst.hp -= lost
    this.emitHp(dst, -amount, crit, source, kind === 'reflect' ? 'true' : kind, absorbed + lost)
    if (src) {
      let drain = 0
      this.eachEffect(src, (e, tier) => (drain += e.drain?.(tier) ?? 0))
      if (drain) this.heal(src, (absorbed + lost) * drain, { from: src.id, cause: 'item' })
    }
    if (dst.hp <= 0) {
      this.defeat(dst)
      return absorbed + lost
    }
    this.gainMana(dst, Math.min(CONFIG.manaOnHitMax, (lost / dst.maxHp) * CONFIG.manaOnHitScale))
    const broke = absorbed > 0 && dst.shield === 0
    this.eachEffect(dst, (e, tier) => e.whenHit?.(this, tier, dst, src, amount, broke))
    if (src) this.eachEffect(src, (e, tier) => dst.alive && e.afterHit?.(this, tier, dst, src, source))
    return absorbed + lost
  }

  /** 기술의 반동. 자신을 쓰러뜨리지는 않는다. */
  recoil(f: Fighter, amount: number): void {
    const lost = Math.min(f.hp - 1, amount)
    if (!f.alive || lost <= 0) return
    f.hp -= lost
    this.emitHp(f, -lost, false, { from: f.id, cause: 'recoil' }, 'true', lost)
  }

  /** 남은 체력과 상관없이 바로 쓰러뜨린다. */
  execute(dst: Fighter, source: Source): void {
    const amount = dst.hp + dst.shield
    dst.hp = dst.shield = 0
    this.emitHp(dst, -amount, false, source, 'true', amount)
    this.defeat(dst)
  }

  /** 되살리는 효과가 없으면 쓰러뜨린다. expired는 맞아서가 아니라 유령의 시간이 다한 것이라 버티지 못한다. */
  defeat(f: Fighter, expired = false): void {
    if (!f.alive) return
    let endure = 0
    if (!expired) this.eachEffect(f, (e, n) => (endure ||= e.endure?.(this, n, f) ?? 0))
    if (endure) {
      f.hp = 1
      this.addStatus(f, 'invuln', seconds(endure), 0)
      this.emit({ k: 'revive', id: f.id, hp: 1 })
      return
    }
    let hp = 0
    let by: TypeId | undefined
    this.eachSynergy(f.side, (e, tier, type) => {
      if (!hp && (hp = e.revive?.(this, f.side, tier, f) ?? 0)) by = type
    })
    if (hp) {
      f.hp = f.maxHp * hp
      f.shield = 0
      this.clearDebuffs(f)
      this.emit({ k: 'revive', id: f.id, hp: f.hp, by })
      return
    }
    f.hp = 0
    f.alive = false
    this.emit({ k: 'death', id: f.id })
    for (const side of ['a', 'b'] as const)
      this.eachSynergy(side, (e, tier) => e.onDeath?.(this, side, tier, f))
  }

  /** 1초에 기본 공격을 하는 횟수 */
  private speedOf(f: Fighter): number {
    const slow = this.has(f, 'slow') ? f.statuses.slow!.power : 0
    let haste = 1
    this.eachEffect(f, (e, tier) => (haste += e.haste?.(tier, f) ?? 0))
    return Math.min(MAX_ATTACK_SPEED, this.statOf(f, 'atkSpeed') * haste * (1 - slow) * this.frenzy)
  }

  attackTicks(f: Fighter): number {
    return Math.max(1, Math.round(CONFIG.tickRate / this.speedOf(f)))
  }

  attack(src: Fighter, dst: Fighter): void {
    const crit = this.rng.float() < src.stats.crit
    let dodge = 0
    this.eachEffect(dst, (e, tier) => (dodge += e.dodge?.(tier) ?? 0))
    const miss = dodge > 0 && this.rng.float() < dodge
    this.emit({ k: 'attack', id: src.id, target: dst.id, miss })
    this.gainMana(src, CONFIG.manaPerAttack)
    if (miss) return
    this.hit(src, dst, this.statOf(src, 'atk') * (crit ? src.stats.critMult : 1), 'physical', crit)
    if ((src.stacks.onHitUntil ?? 0) > this.tick) this.hit(src, dst, src.stacks.onHit, 'physical', false, 0, { from: src.id, cause: 'skill' })
    if (dst.alive && (dst.stacks.thornsUntil ?? 0) > this.tick && distance(src.at, dst.at) <= 1 && !src.items.includes('def+crit'))
      this.hit(dst, src, dst.stacks.thorns, 'special', false, 0, { from: dst.id, cause: 'skill' })
    if (distance(src.at, dst.at) <= 1) this.eachEffect(dst, (e, n) => src.alive && e.onStruck?.(this, n, dst, src))
    if (src.alive) this.eachEffect(src, (e, tier) => e.onAttack?.(this, tier, src, dst))
  }

  cast(src: Fighter): void {
    src.mana = 0
    src.stacks.casts = (src.stacks.casts ?? 0) + 1
    this.emit({ k: 'mana', id: src.id, mana: 0 })
    this.useSkill(src, 1)
    this.eachEffect(src, (e, tier) => src.alive && e.onCast?.(this, tier, src))
  }

  /** 기술이 급소에 맞았는지. 그런 아이템을 지녀야 한다. */
  skillCrit(src: Fighter): boolean {
    return src.gear.some(([e]) => e.sharp) && this.rng.float() < src.stats.crit
  }

  useSkill(src: Fighter, scale: number): void {
    castSkill(this, src, scale * skillPower(src), src.stacks.skillRadius ?? 0)
  }

  /** 화상과 독은 1초마다 피해를 준다. */
  private damageOverTime(): void {
    if (this.tick === 0 || this.tick % CONFIG.tickRate) return
    for (const f of this.fighters) {
      const { burn, poison } = f.statuses
      if (burn) this.hit(null, f, f.maxHp * burn.power, 'true', false, 0, { from: burn.from, cause: 'burn' })
      if (poison) this.hit(null, f, poison.power * f.stacks.poison, 'true', false, 0, { from: poison.from, cause: 'poison' })
    }
  }

  /** 적을 때릴 수 있는 가장 가까운 빈 칸으로 가는 첫 칸. 도발당했으면 도발한 유닛만 본다. */
  private pathStep(f: Fighter, target: Fighter): Hex | null {
    const taken = new Set(this.fighters.filter((o) => o.alive).map((o) => key(o.at)))
    const foes = target.id === f.stacks.tauntBy && this.has(f, 'taunt') ? [target] : this.foes(f.side)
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
      const to = this.has(f, 'root') ? null : this.pathStep(f, target)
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
    for (const f of this.fighters) {
      if (f.mods.length) f.mods = f.mods.filter((m) => m.until > this.tick)
      for (const name in f.statuses) {
        const status = name as Status
        const hold = f.statuses[status]!
        if (hold.until <= this.tick) {
          const [next, ...rest] = hold.rest.filter((h) => h.until > this.tick)
          if (next) {
            f.statuses[status] = { ...next, rest }
            continue
          }
          delete f.statuses[status]
          if (f.alive) this.emit({ k: 'status', id: f.id, status, on: false })
        }
      }
    }
  }

  private checkEnd(): void {
    let [a, b] = [0, 0]
    for (const f of this.fighters) if (f.alive) f.side === 'a' ? a++ : b++
    if (a && b && this.tick < LIMIT) return
    this.winner = a && !b ? 'a' : b && !a ? 'b' : 'draw'
    this.emit({ k: 'end', winner: this.winner })
  }

  step(): void {
    if (this.winner) return
    for (const g of this.gifts) if (g.t === this.tick) this.wear(g.to, g.items)
    this.damageOverTime()
    this.runQueue()
    this.expireStatuses()
    for (const side of [this.first, other(this.first)])
      for (const [effect, tier, type] of this.active[side])
        if (effect.onTick) effect.onTick(this, side, tier, this.bearers(side, type))
    for (const f of this.fighters) if (f.alive) for (const [effect, n] of f.gear) effect.onTick?.(this, f.side, n, [f])
    for (const side of [this.first, other(this.first)])
      for (const f of this.fighters) if (f.side === side) this.act(f)
    this.emitStats()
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

export function simulate(a: BattleSetup, b: BattleSetup, seed: number, record = true, gifts: Gift[] = []): BattleResult {
  const s = new Sim(a, b, seed, record, gifts)
  while (!s.winner) s.step()
  return s.result()
}

/** 보드에 선 유닛이 시너지까지 받아 전투를 시작할 때의 능력치. 유닛의 uid 로 찾는다. */
export function startStats(units: Unit[]): Map<number, StartStats> {
  const board = units.filter((u) => u.pos.zone === 'board')
  const { fighters } = new Sim({ units: board }, { units: [] }, 0, false)
  return new Map(board.map((u, i) => [u.uid, statsOf(fighters[i])]))
}
