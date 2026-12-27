import { ITEM, ITEMS, madeItem } from '../../data/items'
import { EFFECT } from '../../data/synergies'
import { unitDef } from '../../data/units'
import { distance } from '../hex'
import type { ItemId } from '../types'
import { type Fighter, type Sim, seconds } from './sim'
import type { TypeEffect } from './typeEffects'

/** 완성품의 효과. 시너지의 단계 자리에는 같은 아이템을 지닌 수가 온다. onStart와 onTick의 own은 지닌 유닛 하나다. */
type ItemEffect = Omit<TypeEffect, 'onDeath' | 'revive' | 'foeHeal'>

const every = (s: Sim, secs: number) => s.tick > 0 && s.tick % seconds(secs) === 0
const near = (s: Sim, f: Fighter, radius: number) => s.foes(f.side).filter((e) => distance(e.at, f.at) <= radius)
/** x를 n번 곱한 값. 거듭제곱 연산은 기기마다 다를 수 있어 쓰지 않는다. */
const times = (x: number, n: number): number => (n ? x * times(x, n - 1) : 1)
/** 지닌 수만큼 따로 굴린 것과 같은 확률 */
const roll = (s: Sim, chance: number, n: number) => s.rng.float() < 1 - times(1 - chance, n)
const flinch = (s: Sim, dst: Fighter, src: Fighter) => s.addStatus(dst, 'stun', seconds(ITEM.flinchSeconds), 0, src.id)
const own = (f: Fighter) => ({ from: f.id, cause: 'item' as const })

const EFFECTS: Partial<Record<ItemId, ItemEffect>> = {
  'hp+atk': { endure: (s, n) => (roll(s, ITEM.bandChance, n) ? ITEM.bandSeconds : 0) },
  'hp+def': {
    onTick(s, _side, n, [f]) {
      if (!every(s, ITEM.charcoalEvery)) return
      for (const foe of near(s, f, ITEM.charcoalRadius).sort((a, b) => distance(a.at, f.at) - distance(b.at, f.at)).slice(0, n))
        s.addStatus(foe, 'burn', seconds(EFFECT.burnSeconds), ITEM.charcoalBurn, f.id)
    },
  },
  'hp+spAtk': {
    afterHit(s, n, dst, src, { cause }) {
      if (cause === 'skill') s.addPoison(dst, n * ITEM.toxicStacks, ITEM.toxicPower, src.id)
    },
  },
  'hp+spDef': {
    onTick(s, _side, n, [f]) {
      if (s.tick % (seconds(1) / 2) === 0) for (const foe of near(s, f, 1)) s.addStatus(foe, 'slow', seconds(1), 1 - times(1 - ITEM.ironSlow, n), f.id)
    },
  },
  'hp+atkSpeed': {
    onAttack(s, n, src) {
      if (roll(s, ITEM.quickClaw, n)) src.nextAttack = Math.min(src.nextAttack, s.tick + 3)
    },
  },
  'hp+mana': {
    onTick(s, _side, n, [f]) {
      if (every(s, 1)) s.heal(f, f.maxHp * ITEM.leftovers * n, own(f))
    },
  },
  'atk+def': {
    endure(_s, _n, f) {
      if (f.stacks.sash) return 0
      f.stacks.sash = 1
      return ITEM.sashSeconds
    },
  },
  'atk+spAtk': { drain: (n) => ITEM.shellBell * n },
  'atk+spDef': { drain: (n) => ITEM.rootDrain * n, mend: (n) => 1 + ITEM.rootHeal * n },
  'atk+atkSpeed': { damage: (n, dst) => 1 + (unitDef(dst.defId).role === 'tank' ? ITEM.expertBelt * n : 0) },
  'atk+mana': { onAttack: (s, n, src) => s.gainMana(src, ITEM.fangMana * n) },
  'atk+crit': { sharp: true },
  'def+def': { onStruck: (s, _n, dst, src) => void s.hit(null, src, src.maxHp * ITEM.helmet, 'reflect', false, 0, own(dst)) },
  'def+spAtk': {
    onStart(s, side, n, [f]) {
      for (const ally of s.team(side)) if (distance(ally.at, f.at) <= 1) s.addShield(ally, f.maxHp * ITEM.lightClay * n, own(f))
    },
  },
  'def+atkSpeed': {
    hurt(s, n, f) {
      if (f.stacks.policy || f.hp >= f.maxHp * ITEM.policyBelow) return
      f.stacks.policy = 1
      for (const stat of ['atk', 'spAtk'] as const) s.addMod(f, 'policy', { stat, mult: ITEM.policyBoost * n })
    },
  },
  'def+mana': {
    onStart(_s, _side, _n, [f]) {
      f.mana = f.stats.manaMax
    },
  },
  'def+crit': { taken: (n, kind) => (kind === 'reflect' ? 0 : times(1 - ITEM.pads, n)) },
  'spAtk+spDef': {
    onCast(s, n, src) {
      const foes = s.foes(src.side).sort((a, b) => distance(a.at, src.at) - distance(b.at, src.at))
      for (const foe of foes.slice(0, ITEM.magnetTargets)) s.hit(src, foe, ITEM.magnetDamage * n, 'special', false, 0, own(src))
    },
  },
  'spAtk+atkSpeed': {
    damage: (n, dst, src) => 1 + (src.stacks.beatFoe === dst.id ? Math.min(ITEM.metronomeMax, ITEM.metronomeStep * (src.stacks.beat ?? 0)) * n : 0),
    onAttack(_s, _n, src, dst) {
      src.stacks.beat = src.stacks.beatFoe === dst.id ? src.stacks.beat + 1 : 1
      src.stacks.beatFoe = dst.id
    },
  },
  'spAtk+crit': {
    damage: (n) => 1 + ITEM.orbBoost * n,
    onAttack: (s, n, src) => s.recoil(src, src.maxHp * ITEM.orbCost * n),
    onCast: (s, n, src) => s.recoil(src, src.maxHp * ITEM.orbCost * n),
  },
  'spDef+spDef': { taken: (n, kind) => (kind === 'special' ? times(1 - ITEM.vest, n) : 1) },
  'spDef+mana': { damage: (n, _dst, _src, kind) => 1 + (kind === 'special' ? ITEM.glasses * n : 0) },
  'spDef+crit': { onStart: (s, _side, _n, [f]) => void s.addStatus(f, 'immune', seconds(ITEM.herbSeconds), 0) },
  'atkSpeed+atkSpeed': { onAttack: (s, n, src, dst) => void s.addStatus(dst, 'burn', seconds(EFFECT.burnSeconds), ITEM.flameBurn * n, src.id) },
  'atkSpeed+mana': { afterHit: (s, _n, dst) => s.addMod(dst, 'spoon', { stat: 'spDef', mult: -ITEM.spoonShred, secs: ITEM.shredSeconds }) },
  'atkSpeed+crit': {
    onAttack(s, n, src, dst) {
      if (roll(s, ITEM.razorFang, n)) flinch(s, dst, src)
    },
  },
  'mana+mana': {
    onTick(s, _side, n, [f]) {
      if (every(s, 1)) s.gainMana(f, ITEM.waterMana * n)
    },
  },
  'mana+crit': {
    afterHit(s, n, dst, src, { cause }) {
      if (cause !== 'item' && roll(s, ITEM.rockChance, n)) flinch(s, dst, src)
    },
  },
  'crit+crit': { damage: (n, dst) => 1 + (dst.hp < dst.maxHp * ITEM.darkBelow ? ITEM.darkBoost * n : 0) },
}

/** 지닌 아이템의 효과와 수. 같은 타입의 강화 도구면 피해 배율도 붙는다. */
export function gearOf({ items, types }: Pick<Fighter, 'items' | 'types'>): [ItemEffect, number][] {
  // 든 순서가 결과를 바꾸지 않게 늘 같은 순서로 놓는다. 머리띠가 띠보다 먼저다.
  const ids = Object.keys(ITEMS) as ItemId[]
  return ids.filter((id) => items.includes(id)).flatMap((item) => {
    const n = items.filter((i) => i === item).length
    const type = madeItem(item)?.type
    const gear: [ItemEffect, number][] = []
    if (EFFECTS[item]) gear.push([EFFECTS[item], n])
    if (type && types.includes(type)) gear.push([{ damage: (k) => 1 + ITEM.typeBoost * k }, n])
    return gear
  })
}
