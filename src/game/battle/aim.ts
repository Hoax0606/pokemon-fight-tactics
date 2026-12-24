import { distance } from '../hex'
import type { Aim, Hex, SkillStep } from '../types'
import type { Fighter, Sim } from './sim'

const FRIENDLY: Aim[] = ['self', 'lowAllies']

/** 적을 노리는 단계면 true */
export const aimsAtFoes = ({ aim }: SkillStep): boolean => !FRIENDLY.includes(aim)

/** 이 단계가 닿을 유닛. extraRadius는 적을 노릴 때만 넓힌다. */
export function aimAt(s: Sim, src: Fighter, step: SkillStep, extraRadius: number): Fighter[] {
  const n = step.n ?? 1
  if (step.aim === 'self') return [src]
  if (step.aim === 'lowAllies')
    return s.team(src.side).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, n)
  const main = s.targetOf(src)
  if (!main) return []
  const foes = s.foes(src.side)
  const hit = pick(src, main, foes, step.aim, n)
  if (!extraRadius) return hit
  return [...hit, ...foes.filter((f) => !hit.includes(f) && hit.some((h) => distance(f.at, h.at) <= extraRadius))]
}

const byDistance = (list: Fighter[], from: Hex) =>
  [...list].sort((a, b) => distance(a.at, from) - distance(b.at, from) || a.id - b.id)

function pick(src: Fighter, main: Fighter, foes: Fighter[], aim: Aim, n: number): Fighter[] {
  const others = foes.filter((f) => f !== main)
  switch (aim) {
    case 'splash':
      return foes.filter((f) => distance(f.at, main.at) <= n)
    case 'ring':
      return others.filter((f) => distance(f.at, main.at) <= n)
    case 'chain':
      return byDistance(others, main.at).slice(0, n)
    case 'near':
      return byDistance(foes, src.at).slice(0, n)
    case 'farthest':
      return byDistance(foes, src.at).slice(-1)
    case 'line':
      return onLine(src.at, main.at, foes)
    default:
      return [main]
  }
}

/** 칸 중심의 실제 자리. 이웃한 칸 사이가 1이다. */
const center = ({ r, c }: Hex) => ({ x: c + (r % 2) / 2, y: r * 0.8660254 })

/** from에서 to를 지나는 선에 걸친 유닛을 가까운 순서로 */
function onLine(from: Hex, to: Hex, list: Fighter[]): Fighter[] {
  const [o, t] = [center(from), center(to)]
  const [dx, dy] = [t.x - o.x, t.y - o.y]
  const long = Math.sqrt(dx * dx + dy * dy)
  const along = (f: Fighter) => {
    const p = center(f.at)
    return ((p.x - o.x) * dx + (p.y - o.y) * dy) / long
  }
  const off = (f: Fighter) => {
    const p = center(f.at)
    return Math.abs((p.x - o.x) * dy - (p.y - o.y) * dx) / long
  }
  return list.filter((f) => along(f) > 0 && off(f) <= 0.6).sort((a, b) => along(a) - along(b) || a.id - b.id)
}
