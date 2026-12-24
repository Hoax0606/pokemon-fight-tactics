import { unitDef } from '../../data/units'
import type { SkillStep } from '../types'
import { starScale } from '../units'
import { aimAt, aimsAtFoes } from './aim'
import type { Fighter, Sim } from './sim'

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
  if (plan.some(([step, targets]) => aimsAtFoes(step) && !targets.length)) return
  s.emit({ k: 'cast', id: src.id, targets: [...new Set(plan.flatMap(([, targets]) => targets.map((f) => f.id)))] })
  for (const [step, targets] of plan) for (const dst of targets) runStep(s, src, dst, step, scale)
}

function runStep(s: Sim, src: Fighter, dst: Fighter, step: SkillStep, scale: number): void {
  const star = starScale(src.star)
  const special = (n: number) => n * (src.stats.spAtk / 100) * star * scale
  // 지금 공격력에 별 배율이 이미 들어 있다.
  const physical = (n: number) => n * (src.stats.atk / unitDef(src.defId).stats.atk) * scale
  if (step.physical) s.hit(src, dst, physical(step.physical), 'physical')
  if (step.special) s.hit(src, dst, special(step.special), 'special')
  if (step.heal) s.heal(dst, special(step.heal))
  if (step.shield) s.addShield(dst, special(step.shield))
}
