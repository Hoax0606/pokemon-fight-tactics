import { distance } from '../hex'
import type { SkillStep } from '../types'
import type { Fighter, Sim } from './sim'

/** 적을 노리는 단계면 true */
export const aimsAtFoes = ({ aim }: SkillStep): boolean => aim === 'target' || aim === 'splash'

/** 이 단계가 닿을 유닛. extraRadius는 적을 노릴 때만 넓힌다. */
export function aimAt(s: Sim, src: Fighter, step: SkillStep, extraRadius: number): Fighter[] {
  const n = step.n ?? 1
  switch (step.aim) {
    case 'self':
      return [src]
    case 'lowAllies':
      return s.team(src.side).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, n)
    case 'target':
    case 'splash': {
      const main = s.targetOf(src)
      const reach = (step.aim === 'splash' ? n : 0) + extraRadius
      return main ? s.foes(src.side).filter((f) => distance(f.at, main.at) <= reach) : []
    }
  }
}
