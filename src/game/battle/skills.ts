import { EFFECT } from '../../data/synergies'
import { unitDef } from '../../data/units'
import type { SkillStep } from '../types'
import { starScale } from '../units'
import { aimAt, aimsAtFoes } from './aim'
import { DEBUFFS, type Fighter, type Sim, seconds } from './sim'

/**
 * 기술을 쓴다.
 * scale은 위력 배율, extraRadius는 적을 맞히는 기술의 추가 범위다.
 */
export function castSkill(s: Sim, src: Fighter, scale: number, extraRadius: number): void {
  runSkill(s, src, unitDef(src.defId).skill.steps, scale, extraRadius)
}

export function runSkill(s: Sim, src: Fighter, steps: SkillStep[], scale: number, extraRadius: number): void {
  // 자리를 옮긴 뒤에도 같은 대상을 때리게 대상을 먼저 모두 고른다.
  const plan = steps.map((step) => [step, aimAt(s, src, step, extraRadius)] as const)
  // 곁의 적만 노리는 단계는 비어도 된다.
  if (steps.some(aimsAtFoes) && !s.targetOf(src)) return
  s.emit({ k: 'cast', id: src.id, targets: [...new Set(plan.flatMap(([, targets]) => targets.map((f) => f.id)))] })
  plan.forEach(([step, targets], i) => targets.forEach((dst, order) => runStep(s, src, dst, step, scale, order, `${src.id}:${i}`)))
}

/** order는 이 단계의 몇 번째 대상인지, key는 누가 쓴 몇 번째 단계인지 */
function runStep(s: Sim, src: Fighter, dst: Fighter, step: SkillStep, scale: number, order: number, key: string): void {
  const sick = s.has(dst, 'poison')
  const special = (n: number) => n * (s.statOf(src, 'spAtk') / 100) * starScale(src.star) * scale
  // 지금 공격력에 별 배율이 이미 들어 있다.
  const physical = (n: number) => n * (s.statOf(src, 'atk') / unitDef(src.defId).stats.atk) * scale
  const { pierce = 0 } = step
  const own = (step.ofMaxHp ?? 0) * src.maxHp + (step.plusDef ?? 0) * s.statOf(src, 'def')
  const hurt = physical(step.physical ?? 0) + own * scale
  for (let i = 0; i < (step.volley ?? 1); i++) {
    const to = step.volley && !dst.alive ? s.targetOf(src) : dst
    if (!to) break
    const more = bonusOf(src, to, step, order, s)
    let dealt = 0
    if (hurt) dealt += s.hit(src, to, hurt * more, 'physical', false, pierce)
    if (step.special) dealt += s.hit(src, to, special(step.special) * more, 'special', false, pierce)
    if (step.drain) s.heal(src, dealt * step.drain)
  }
  if (step.heal) s.heal(dst, special(step.heal))
  if (step.shield) s.addShield(dst, special(step.shield))
  const status = step.eachStatus ? step.eachStatus[order] : step.status
  if (status) s.addStatus(dst, status.name, seconds(status.secs), status.power ?? EFFECT.skillBurn)
  if (sick || !step.onlyPoisoned) for (const mod of step.mods ?? []) s.addMod(dst, key, mod)
  if (step.poison) s.addPoison(dst, step.poison)
  if (step.recoil) s.recoil(src, src.maxHp * step.recoil)
  if (step.refund && !dst.alive) s.gainMana(src, src.stats.manaMax * step.refund)
  if (step.recoilOnFail && dst.alive) s.recoil(src, src.maxHp * step.recoilOnFail)
}

function bonusOf(src: Fighter, dst: Fighter, { bonus }: SkillStep, order: number, s: Sim): number {
  if (!bonus) return 1
  const times = {
    firstCast: () => (src.stacks.casts === 1 ? 1 : 0),
    targetFresh: () => (dst.stacks.casts ? 0 : 1),
    poisoned: () => (s.has(dst, 'poison') ? 1 : 0),
    perStatus: () => DEBUFFS.filter((x) => s.has(dst, x)).length,
    behind: () => order,
  }[bonus.when]()
  return 1 + times * bonus.by
}
