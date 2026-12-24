import type { Skill } from '../game/types'

/**
 * 계열마다 하나뿐인 기술. 수치는 1성 기준이고 [임시]다.
 * 설명의 {p280}은 물리, {s130}은 특수 · 회복 · 보호막 수치이며 화면에서 별과 능력치를 반영해 바뀐다.
 */
export const SKILLS: Record<string, Skill> = {}

export type PlaceholderKind = 'strike' | 'blast' | 'shield' | 'heal'

/** 아직 기술을 만들지 않은 계열이 쓴다. [임시] */
export function placeholder(kind: PlaceholderKind): Skill {
  const base = { name: '임시 기술', mana: 60 }
  if (kind === 'shield') return { ...base, text: '자신에게 {s200} 보호막', steps: [{ aim: 'self', shield: 200 }] }
  if (kind === 'heal') return { ...base, text: '가장 다친 아군의 체력 {s200} 회복', steps: [{ aim: 'lowAllies', heal: 200 }] }
  if (kind === 'blast')
    return { ...base, text: '대상과 주변 1칸의 적에게 특수 피해 {s200}', steps: [{ aim: 'splash', n: 1, special: 200 }] }
  return { ...base, text: '대상에게 특수 피해 {s200}', steps: [{ aim: 'target', special: 200 }] }
}
