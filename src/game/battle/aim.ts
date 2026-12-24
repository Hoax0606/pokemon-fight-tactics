import { ROWS, distance } from '../hex'
import type { Aim, Hex, SkillStep } from '../types'
import type { Fighter, Sim } from './sim'

const FRIENDLY: Aim[] = ['self', 'allies', 'besideAllies', 'lowAllies', 'strongAllies']

/** 적을 노리는 단계면 true */
export const aimsAtFoes = ({ aim }: SkillStep): boolean => !FRIENDLY.includes(aim)

/** 이 단계가 닿을 유닛. extraRadius는 적을 노릴 때만 넓힌다. */
export function aimAt(s: Sim, src: Fighter, step: SkillStep, extraRadius: number, main = s.targetOf(src)): Fighter[] {
  const n = step.n ?? 1
  if (step.aim === 'self') return [src]
  if (step.aim === 'allies') return s.team(src.side)
  if (step.aim === 'strongAllies') return strongest(s, s.team(src.side), n)
  if (step.aim === 'besideAllies') return s.team(src.side).filter((f) => distance(f.at, src.at) <= n)
  if (step.aim === 'lowAllies')
    return s.team(src.side).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, n)
  if (!main) return []
  const foes = s.foes(src.side)
  const hit = pick(s, src, main, foes, step.aim, n)
  if (!extraRadius) return hit
  return [...hit, ...foes.filter((f) => !hit.includes(f) && hit.some((h) => distance(f.at, h.at) <= extraRadius))]
}

const byDistance = (list: Fighter[], from: Hex) =>
  [...list].sort((a, b) => distance(a.at, from) - distance(b.at, from) || a.id - b.id)

/** 기본값이 공격 50, 특수공격 100이라 절반으로 맞춰 견준다. */
function strongest(s: Sim, list: Fighter[], n: number): Fighter[] {
  const strength = (f: Fighter) => Math.max(s.statOf(f, 'atk'), s.statOf(f, 'spAtk') / 2)
  return [...list].sort((a, b) => strength(b) - strength(a) || a.id - b.id).slice(0, n)
}

/** 붙은 두 줄 가운데 적이 가장 많은 곳. 같으면 from에 가까운 줄 */
function crowdedRows(from: Hex, foes: Fighter[]): Fighter[] {
  const within = (r: number) => foes.filter((f) => f.at.r === r || f.at.r === r + 1)
  const gap = (r: number) => Math.min(Math.abs(r - from.r), Math.abs(r + 1 - from.r))
  let best = 0
  for (let r = 1; r < ROWS - 1; r++) {
    const more = within(r).length - within(best).length
    if (more > 0 || (!more && gap(r) < gap(best))) best = r
  }
  return within(best)
}

function pick(s: Sim, src: Fighter, main: Fighter, foes: Fighter[], aim: Aim, n: number): Fighter[] {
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
    case 'hook':
      return [byDistance(foes, src.at).filter((f) => distance(f.at, src.at) <= n).at(-1) ?? main]
    case 'lowFoe':
      return [foes.reduce((low, f) => (f.hp / f.maxHp < low.hp / low.maxHp ? f : low), main)]
    case 'anyNear': {
      const close = foes.filter((f) => distance(f.at, src.at) <= n)
      return close.length ? [s.rng.pick(close)] : byDistance(foes, src.at).slice(0, 1)
    }
    case 'around':
      return foes.filter((f) => distance(f.at, src.at) <= n)
    case 'rows':
      return crowdedRows(src.at, foes)
    case 'strongFoes':
      return strongest(s, foes, n)
    case 'allFoes':
      return foes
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
