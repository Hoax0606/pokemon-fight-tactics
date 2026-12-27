import { EFFECT, SYNERGIES } from '../../data/synergies'
import { unitDef } from '../../data/units'
import { ROWS, distance } from '../hex'
import type { ByStat, Hex, SkillStep, Source } from '../types'
import { skillOf, starScale } from '../units'
import { aimAt, aimsAtFoes } from './aim'
import { DEBUFFS, type Fighter, type Sim, seconds } from './sim'

/**
 * 기술을 쓴다.
 * scale은 위력 배율, extraRadius는 적을 맞히는 기술의 추가 범위다.
 */
export function castSkill(s: Sim, src: Fighter, scale: number, extraRadius: number): void {
  runSkill(s, src, skillOf(src).steps, scale, extraRadius)
}

export function runSkill(s: Sim, src: Fighter, steps: SkillStep[], scale: number, extraRadius: number): void {
  const main = s.targetOf(src)
  if (steps.some(aimsAtFoes) && !main) return
  // 기다리는 사이 대상이 쓰러졌으면 새 대상을 찾는다.
  const lead = (step: SkillStep) => (step.delay && !main?.alive ? s.targetOf(src) : main)
  const pick = (step: SkillStep) => aimAt(s, src, step, extraRadius, lead(step))
  // 자리를 옮긴 뒤에도 같은 대상을 때리게 대상을 먼저 모두 고른다.
  const plan = steps.map((step) => [step, step.late ? null : pick(step)] as const)
  // 화면이 주 대상을 보고 쓰도록 맨 앞에 적는다. 때리는 차례는 그대로다.
  const ids = (list: Fighter[], first = main) => [...new Set(list.filter((f) => f === first).concat(list).map((f) => f.id))]
  s.emit({ k: 'cast', id: src.id, targets: ids(plan.flatMap(([, targets]) => targets ?? [])) })
  plan.forEach(([step, targets], i) => {
    const run = (nth: number) => {
      const list = targets ?? pick(step)
      const lands = step.physical || step.special || step.heal
      if (step.late && lands && list.length) s.emit({ k: 'cast', id: src.id, targets: ids(list, lead(step)), again: true })
      list.forEach((dst, order) => runStep(s, src, dst, step, scale, { order, nth, key: `${src.id}:${i}` }))
    }
    const { repeat, delay } = step
    if (repeat)
      for (let k = 1; k <= repeat.times; k++) s.later(k * repeat.secs, () => (src.alive || !step.whileAlive) && run(k))
    else if (delay) s.later(delay, () => (src.alive || !step.whileAlive) && run(1))
    else run(1)
  })
}

interface Turn {
  /** 이 단계의 몇 번째 대상인지. 0부터 */
  order: number
  /** 되풀이하는 단계의 몇 번째인지. 1부터 */
  nth: number
  /** 누가 쓴 몇 번째 단계인지 */
  key: string
}

/** 거는 유닛의 시너지가 더 세면 그 값을 쓴다. */
function dotPower(s: Sim, src: Fighter, type: 'fire' | 'poison', base: number): number {
  const tier = src.types.includes(type) ? (s.tiers[src.side][type] ?? 0) : 0
  return Math.max(base, SYNERGIES[type].values[tier - 1] ?? 0)
}

/** 공중에 떴거나 다음 피해를 막기로 했으면 이 단계 전체가 빗나간다. */
function evades(s: Sim, src: Fighter, dst: Fighter, step: SkillStep): boolean {
  if (src.side === dst.side) return false
  if (s.has(dst, 'invuln')) return true
  // 여러 발은 한 발씩 막는다.
  if (!dst.stacks.block || step.volley || !(step.physical || step.special || step.physicalBy)) return false
  dst.stacks.block--
  return true
}

function runStep(s: Sim, src: Fighter, dst: Fighter, step: SkillStep, scale: number, { order, nth, key }: Turn): void {
  if (evades(s, src, dst, step)) {
    if (step.recoilOnFail) s.recoil(src, src.maxHp * step.recoilOnFail)
    return
  }
  const sick = s.has(dst, 'poison')
  const special = (n: number) => n * (s.statOf(src, 'spAtk') / 100) * starScale(src.star, unitDef(src.defId).cost) * scale
  // 지금 공격력에 별 배율이 이미 들어 있다.
  const physical = (n: number) => n * (s.statOf(src, 'atk') / unitDef(src.defId).stats.atk) * scale
  // 최대 체력에는 별 배율이 이미 들어 있고, 방어와 특수방어에는 없다.
  const by = ({ hp = 0, def = 0, spDef = 0 }: ByStat = {}) =>
    (hp * src.maxHp + (def * s.statOf(src, 'def') + spDef * s.statOf(src, 'spDef')) * starScale(src.star, unitDef(src.defId).cost)) * scale
  const { pierce = 0, thorns, onHit } = step
  const source: Source = { from: src.id, cause: 'skill' }
  // 범위가 넓어져 여럿을 때려도 한 번만 뛴다. 적 전체를 옮기는 기술만 하나씩 옮긴다.
  if (step.move && (!order || step.aim === 'allFoes')) relocate(s, src, dst, step)
  const hurt = physical(step.physical ?? 0) + by(step.physicalBy)
  if (step.steal) s.steal(src, dst, key, step.steal)
  for (let i = 0; i < (step.volley ?? 1); i++) {
    const to = step.volley && !dst.alive ? s.targetOf(src) : dst
    if (!to) break
    const crit = (hurt > 0 || !!step.special) && s.skillCrit(src)
    const more = bonusOf(src, to, step, s) * (crit ? src.stats.critMult : 1)
    let dealt = 0
    if (hurt) dealt += s.hit(src, to, hurt * more, 'physical', crit, pierce, source)
    if (step.special) dealt += s.hit(src, to, special(step.special) * more, 'special', crit, pierce, source)
    if (step.drain) s.heal(src, dealt * step.drain, source)
  }
  if (step.heal || step.healBy) s.heal(dst, special(step.heal ?? 0) + by(step.healBy), source)
  if (step.shield || step.shieldBy) s.addShield(dst, special(step.shield ?? 0) + by(step.shieldBy), source)
  const status = step.eachStatus ? step.eachStatus[order] : step.status
  if (status) {
    const power = status.name === 'burn' ? dotPower(s, src, 'fire', EFFECT.skillBurn) : (status.power ?? 0) * (step.repeat?.ramp ? nth : 1)
    if (s.addStatus(dst, status.name, seconds(status.secs), power, src.id) && status.name === 'taunt') dst.stacks.tauntBy = src.id
  }
  if (sick || !step.onlyPoisoned) for (const mod of step.mods ?? []) s.addMod(dst, key, mod)
  if (step.mana) s.gainMana(dst, step.mana)
  if (step.poison) s.addPoison(dst, step.poison, dotPower(s, src, 'poison', EFFECT.skillPoison), src.id)
  if (step.block) dst.stacks.block = step.block
  if (thorns) [dst.stacks.thorns, dst.stacks.thornsUntil] = [special(thorns.special), s.tick + seconds(thorns.secs)]
  if (onHit) [dst.stacks.onHit, dst.stacks.onHitUntil] = [physical(onHit.physical), s.tick + seconds(onHit.secs)]
  if (step.lock) dst.stacks.lockUntil = s.tick + seconds(step.lock)
  if (step.busy) src.nextAttack = s.tick + seconds(step.busy)
  if (step.recoil) s.recoil(src, src.maxHp * step.recoil)
  if (step.refund && !dst.alive) s.gainMana(src, src.stats.manaMax * step.refund)
  if (step.recoilOnFail && dst.alive) s.recoil(src, src.maxHp * step.recoilOnFail)
}

function relocate(s: Sim, src: Fighter, dst: Fighter, { move, far = 1 }: SkillStep): void {
  if (move === 'leap') {
    src.target = dst.id
    return s.shift(src, (h) => distance(h, dst.at))
  }
  if (move === 'retreat') {
    const from = src.at
    const foes = s.foes(src.side)
    const gap = (h: Hex) => foes.reduce((min, f) => Math.min(min, distance(h, f.at)), ROWS)
    return s.shift(src, (h) => (distance(h, from) <= far ? -gap(h) : Infinity))
  }
  if (s.has(dst, 'immune')) return
  if (move === 'pull') {
    src.target = dst.id
    return s.shift(dst, (h) => distance(h, src.at))
  }
  // 던지기: 상대 진영 뒤쪽으로만 간다.
  const back = dst.side === 'b' ? -1 : 1
  const from = dst.at.r
  const goal = { r: Math.min(ROWS - 1, Math.max(0, from + back * far)), c: dst.at.c }
  s.shift(dst, (h) => (h.r === from || (h.r - from) * back > 0 ? distance(h, goal) : Infinity))
}

function bonusOf(src: Fighter, dst: Fighter, { bonus }: SkillStep, s: Sim): number {
  if (!bonus) return 1
  const times = {
    firstCast: () => (src.stacks.casts === 1 ? 1 : 0),
    targetFresh: () => (dst.stacks.casts ? 0 : 1),
    poisoned: () => (s.has(dst, 'poison') ? 1 : 0),
    perStatus: () => DEBUFFS.filter((x) => s.has(dst, x)).length,
  }[bonus.when]()
  return 1 + times * bonus.by
}
