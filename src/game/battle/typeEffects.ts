import { EFFECT, SYNERGIES } from '../../data/synergies'
import { ROWS, distance } from '../hex'
import type { Side, Source, TypeId } from '../types'
import { type DamageKind, type Fighter, type Sim, seconds } from './sim'

/** tier는 1부터 센다. src나 dst를 받는 함수는 그 유닛이 해당 타입일 때만 불린다. */
export interface TypeEffect {
  onStart?(s: Sim, side: Side, tier: number, own: Fighter[]): void
  onTick?(s: Sim, side: Side, tier: number, own: Fighter[]): void
  /** 기본 공격이 맞은 뒤 */
  onAttack?(s: Sim, tier: number, src: Fighter, dst: Fighter): void
  /** 기술을 쓴 뒤 */
  onCast?(s: Sim, tier: number, src: Fighter): void
  /** 주는 피해의 배율 */
  damage?(tier: number, dst: Fighter, src: Fighter, kind: DamageKind): number
  /** 받는 피해의 배율 */
  taken?(tier: number, kind: DamageKind): number
  /** 준 피해 가운데 회복하는 비율 */
  drain?(tier: number): number
  /** 받는 회복량의 배율 */
  mend?(tier: number): number
  /** 기술도 급소에 맞는다 */
  sharp?: true
  /** 옆 칸의 적에게 기본 공격으로 맞은 뒤 */
  onStruck?(s: Sim, tier: number, dst: Fighter, src: Fighter): void
  /** 쓰러질 때 체력 1로 버티고 피해를 받지 않을 초. 못 버티면 0 */
  endure?(s: Sim, tier: number, f: Fighter): number
  /** 피해를 준 뒤 (대상이 살아 있을 때) */
  afterHit?(s: Sim, tier: number, dst: Fighter, src: Fighter, source: Source): void
  /** 체력이나 보호막이 깎인 바로 뒤. 반동과 쓰러질 피해도 들어간다. */
  hurt?(s: Sim, tier: number, f: Fighter): void
  /** 피해를 받은 뒤 (자신이 살아 있을 때) */
  whenHit?(s: Sim, tier: number, dst: Fighter, src: Fighter | null, dealt: number, shieldBroke: boolean): void
  /** 어느 쪽이든 유닛이 완전히 쓰러진 뒤 */
  onDeath?(s: Sim, side: Side, tier: number, dead: Fighter): void
  /** 우리 편 유닛을 되살리면 남길 HP 비율, 아니면 0 */
  revive?(s: Sim, side: Side, tier: number, dead: Fighter): number
  /** 공격 속도 증가 비율 */
  haste?(tier: number, f: Fighter): number
  /** 기본 공격 회피 확률 */
  dodge?(tier: number): number
  /** 상대 회복량의 배율 */
  foeHeal?(s: Sim, tier: number, foe: Fighter): number
}

const value = (type: TypeId, tier: number) => SYNERGIES[type].values[tier - 1]
const every = (s: Sim, secs: number) => s.tick > 0 && s.tick % seconds(secs) === 0
const once = (s: Sim, secs: number) => s.tick === seconds(secs)
const FOREVER = 1e9

function raiseMaxHp(f: Fighter, amount: number): void {
  f.maxHp += amount
  f.hp += amount
}

export const TYPE_EFFECTS: Record<TypeId, TypeEffect> = {
  fire: {
    onStart(s, side, tier) {
      if (tier >= 4) for (const f of s.foes(side)) s.addStatus(f, 'burn', FOREVER, value('fire', tier))
    },
    onAttack(s, tier, src, dst) {
      s.addStatus(dst, 'burn', seconds(EFFECT.burnSeconds), value('fire', tier), src.id)
    },
    onTick(s, side, tier) {
      if (tier < 5 || !every(s, EFFECT.firestormEvery)) return
      s.emit({ k: 'field', effect: 'firestorm', side })
      for (const f of s.foes(side)) s.hit(null, f, f.maxHp * EFFECT.firestormDamage, 'true', false, 0, { from: null, cause: 'fire' })
    },
    onDeath(s, side, tier, dead) {
      if (tier < 3 || dead.side === side || !s.has(dead, 'burn')) return
      for (const f of s.foes(side))
        if (distance(f.at, dead.at) <= EFFECT.burnSpreadRadius)
          s.addStatus(f, 'burn', seconds(EFFECT.burnSeconds), value('fire', tier), dead.statuses.burn!.from)
    },
    foeHeal: (s, tier, foe) => (tier >= 5 && s.has(foe, 'burn') ? 0 : 1),
  },
  electric: {
    onAttack(s, tier, src, dst) {
      const n = (src.stacks.electric = (src.stacks.electric ?? 0) + 1)
      if (tier < 3 && n % EFFECT.boltEveryAttacks) return
      const others = s
        .foes(src.side)
        .filter((f) => f !== dst)
        .sort((x, y) => distance(x.at, dst.at) - distance(y.at, dst.at) || x.id - y.id)
      for (const f of others.slice(0, value('electric', tier))) {
        s.hit(src, f, s.statOf(src, 'atk') * EFFECT.boltDamage, 'special', false, 0, { from: src.id, cause: 'electric' })
        if (tier >= 2) s.addStatus(f, 'stun', seconds(EFFECT.boltStun), 0)
      }
    },
  },
  fighting: {
    onAttack(s, tier, src, dst) {
      const n = src.stacks.fighting ?? 0
      if (tier >= 3 && n >= EFFECT.fightingMaxStacks) s.hit(src, dst, s.statOf(src, 'atk'), 'physical', false, 0, { from: src.id, cause: 'fighting' })
      src.stacks.fighting = Math.min(EFFECT.fightingMaxStacks, n + 1)
    },
    haste: (tier, f) => (f.stacks.fighting ?? 0) * value('fighting', tier),
  },
  dragon: {
    onTick(s, _side, tier, own) {
      if (!once(s, EFFECT.dragonAwake)) return
      for (const f of own) {
        s.emit({ k: 'synergy', id: f.id, type: 'dragon' })
        f.stats.atk *= 1 + value('dragon', tier)
        f.stats.spAtk *= 1 + value('dragon', tier)
        f.flat.spAtk *= 1 + value('dragon', tier)
        if (tier >= 3) s.gainMana(f, f.stats.manaMax, true)
        if (tier >= 4) {
          s.addStatus(f, 'immune', FOREVER, 0)
          f.stacks.skillRadius = 1
        }
      }
    },
  },
  dark: {
    damage: (tier, dst) => (dst.hp <= dst.maxHp * EFFECT.darkBelow ? 1 + value('dark', tier) : 1),
    afterHit(s, tier, dst, src) {
      if (tier >= 3 && dst.hp <= dst.maxHp * EFFECT.darkExecute) s.execute(dst, { from: src.id, cause: 'dark' })
    },
  },
  flying: {
    onStart(s, side, tier, own) {
      if (tier < 3) return
      // 제자리에 섰다가 날아간다. 그 전에 걷거나 때리지 않는다.
      for (const f of own) f.nextAttack = seconds(EFFECT.flyingAfter)
      s.later(EFFECT.flyingAfter, () => {
        for (const f of own) {
          const from = f.at
          s.shift(f, (h) => (side === 'a' ? h.r : ROWS - 1 - h.r), seconds(EFFECT.flyingTime))
          if (f.at !== from) s.emit({ k: 'synergy', id: f.id, type: 'flying', to: f.at })
        }
      })
    },
    dodge: (tier) => value('flying', tier),
  },
  steel: {
    onStart(_s, _side, tier, own) {
      for (const f of own) {
        f.stats.def += value('steel', tier)
        f.stats.spDef += value('steel', tier)
      }
    },
    whenHit(s, tier, dst, src, dealt) {
      // 공격자를 null로 넘겨 반사가 다시 반사되지 않게 한다.
      if (tier >= 3 && src) s.hit(null, src, dealt * EFFECT.steelReflect, 'reflect', false, 0, { from: dst.id, cause: 'steel' })
    },
  },
  rock: {
    onStart(s, _side, tier, own) {
      for (const f of own) s.addShield(f, f.maxHp * value('rock', tier), { from: null, cause: 'rock' })
    },
    whenHit(s, tier, dst, _src, _dealt, shieldBroke) {
      if (tier < 3 || !shieldBroke || dst.stacks.rock) return
      dst.stacks.rock = 1
      s.emit({ k: 'synergy', id: dst.id, type: 'rock' })
      for (const f of s.foes(dst.side))
        if (distance(f.at, dst.at) <= EFFECT.rockRadius) s.addStatus(f, 'stun', seconds(EFFECT.rockStun), 0)
    },
  },
  ground: {
    onStart(s, side, tier, own) {
      const add = (f: Fighter, amount: number) => {
        raiseMaxHp(f, amount)
        f.flat.hp += amount
      }
      for (const f of own) add(f, value('ground', tier))
      if (tier < 3) return
      for (const f of s.team(side)) {
        if (!own.includes(f)) add(f, EFFECT.groundAlly)
        f.stats.atk *= 1 + EFFECT.groundAtk
        f.scale = EFFECT.groundScale
      }
    },
  },
  grass: {
    onTick(s, side, tier, own) {
      if (every(s, EFFECT.grassEvery))
        for (const f of tier >= 3 ? s.team(side) : own) {
          const amount = f.maxHp * value('grass', tier)
          const extra = amount - (f.maxHp - f.hp)
          s.heal(f, amount, { from: null, cause: 'grass' })
          if (tier >= 2) s.addShield(f, Math.min(extra, f.maxHp * EFFECT.grassShieldMax - f.shield), { from: null, cause: 'grass' })
        }
      if (tier >= 4 && once(s, EFFECT.treeAt)) {
        s.emit({ k: 'field', effect: 'tree', side })
        for (const f of s.foes(side)) s.addStatus(f, 'stun', seconds(EFFECT.treeStun), 0)
      }
    },
    revive(s, _side, tier, dead) {
      if (tier < 4 || s.tick < seconds(EFFECT.treeAt) || dead.stacks.treeRevived) return 0
      dead.stacks.treeRevived = 1
      return EFFECT.reviveHp
    },
  },
  water: {
    onCast(s, tier, src) {
      s.gainMana(src, value('water', tier))
      if (tier >= 3) for (const f of s.team(src.side)) if (f !== src) s.gainMana(f, EFFECT.waterAlly)
    },
    onTick(s, side, tier) {
      if (tier < 4 || s.tick % seconds(EFFECT.tidalEvery) !== seconds(EFFECT.tidalFirst)) return
      s.emit({ k: 'field', effect: 'tidal', side })
      for (const f of s.foes(side)) {
        s.hit(null, f, f.maxHp * EFFECT.tidalDamage, 'true', false, 0, { from: null, cause: 'water' })
        if (tier >= 5) s.addStatus(f, 'stun', seconds(EFFECT.tidalStun), 0)
      }
    },
  },
  normal: {
    onStart(s, side, tier, own) {
      const active = Object.values(s.tiers[side]).filter((t) => t > 0).length
      const more = active * value('normal', tier)
      for (const f of own) {
        raiseMaxHp(f, f.maxHp * more)
        f.stats.atk *= 1 + more
        f.stats.spAtk *= 1 + more
      }
    },
  },
  ice: {
    onAttack(s, tier, _src, dst) {
      s.addStatus(dst, 'slow', seconds(EFFECT.iceSeconds), value('ice', tier))
    },
    onTick(s, side, tier) {
      if (tier < 3 || !once(s, EFFECT.freezeAt)) return
      s.emit({ k: 'field', effect: 'freeze', side })
      for (const f of s.foes(side)) s.addStatus(f, 'stun', seconds(EFFECT.freezeStun), 0)
    },
  },
  poison: {
    onAttack(s, tier, src, dst) {
      if (!s.has(dst, 'poison')) dst.stacks.poison = 0
      s.addStatus(dst, 'poison', seconds(EFFECT.poisonSeconds), value('poison', tier), src.id)
      if (s.has(dst, 'poison')) dst.stacks.poison = Math.min(EFFECT.poisonMaxStacks, dst.stacks.poison + 1)
    },
    foeHeal: (s, tier, foe) => (tier >= 3 && s.has(foe, 'poison') ? EFFECT.poisonHeal : 1),
  },
  psychic: {
    onStart(_s, _side, tier, own) {
      for (const f of own) {
        f.stats.spAtk += value('psychic', tier)
        f.flat.spAtk += value('psychic', tier)
      }
    },
    onCast(s, tier, src) {
      if (tier >= 3) s.useSkill(src, EFFECT.psychicRecast)
    },
  },
  ghost: {
    revive(s, side, tier, dead) {
      if (!dead.types.includes('ghost') || dead.clone || dead.stacks.ghostUntil) return 0
      const used = s.fighters.filter((f) => f.side === side && f.stacks.ghostUntil).length
      if (used >= value('ghost', tier)) return 0
      dead.stacks.ghostUntil = s.tick + seconds(EFFECT.ghostSeconds)
      if (tier >= 3) s.addStatus(dead, 'invuln', seconds(EFFECT.ghostInvuln), 0)
      return EFFECT.reviveHp
    },
    onTick(s, _side, _tier, own) {
      for (const f of own) if (f.stacks.ghostUntil === s.tick) s.defeat(f, true)
    },
  },
  bug: {
    onStart(s, _side, tier, own) {
      if (tier < 3) return
      for (const f of own) {
        const at = s.freeCell(f.at, () => 0)
        if (at) s.addClone(f, at, EFFECT.bugClone)
      }
    },
    onDeath(s, side, _tier, dead) {
      if (dead.side !== side || dead.clone || !dead.types.includes('bug')) return
      for (const f of s.team(side)) if (f.types.includes('bug')) f.stacks.bug = (f.stacks.bug ?? 0) + 1
    },
    haste: (tier, f) => (f.stacks.bug ?? 0) * value('bug', tier),
  },
  fairy: {
    onStart(s, side, tier) {
      for (const f of s.team(side)) {
        s.gainMana(f, value('fairy', tier))
        if (tier >= 3) f.stacks.ward = 1
        if (tier >= 4) {
          s.addStatus(f, 'immune', seconds(EFFECT.fairyImmune), 0)
          f.stacks.skillBonus = EFFECT.fairySkill
        }
      }
    },
  },
}

/** 능력치를 먼저 바꾸고 벌레 분신을 마지막에 만든다. */
export const START_ORDER: TypeId[] = [
  'normal', 'psychic', 'steel', 'ground', 'rock', 'flying', 'bug', 'fairy', 'fire',
  'electric', 'fighting', 'dragon', 'dark', 'grass', 'water', 'ice', 'poison', 'ghost',
]
