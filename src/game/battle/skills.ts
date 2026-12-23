import { distance } from '../hex'
import { unitDef } from '../../data/units'
import { starScale } from '../units'
import type { Fighter, Sim } from './sim'

/**
 * 기술을 쓰고 대상의 id를 돌려준다.
 * scale은 위력 배율, extraRadius는 적을 맞히는 기술의 추가 범위다.
 */
export function castSkill(s: Sim, src: Fighter, scale: number, extraRadius: number): number[] {
  const { kind, power, radius } = unitDef(src.defId).skill
  const amount = power * (src.stats.spAtk / 100) * starScale(src.star) * scale
  let targets: Fighter[]
  if (kind === 'shield') targets = [src]
  else if (kind === 'heal')
    targets = [s.team(src.side).reduce((low, f) => (f.hp / f.maxHp < low.hp / low.maxHp ? f : low))]
  else {
    const main = s.targetOf(src)
    if (!main) return []
    const reach = radius + extraRadius
    targets = s.foes(src.side).filter((f) => distance(f.at, main.at) <= reach)
  }
  const ids = targets.map((f) => f.id)
  s.emit({ k: 'cast', id: src.id, targets: ids })
  for (const f of targets) {
    if (kind === 'shield') s.addShield(f, amount)
    else if (kind === 'heal') s.heal(f, amount)
    else s.hit(src, f, amount, 'special')
  }
  return ids
}
