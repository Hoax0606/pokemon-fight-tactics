import type { Cost, SkillDef, TypeId, Unit, UnitDef } from '../game/types'
import { CONFIG, cycle } from './config'

const T: TypeId[] = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground',
  'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
]
const COSTS: Cost[] = [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5]
const SKILLS: SkillDef[] = [
  { kind: 'strike', power: 200, radius: 0 },
  { kind: 'blast', power: 200, radius: 1 },
  { kind: 'shield', power: 200, radius: 0 },
  { kind: 'heal', power: 200, radius: 0 },
]

/** 사용자가 포켓몬을 정하기 전까지 쓰는 임시 유닛 20계열. */
export const UNITS: UnitDef[] = COSTS.map((cost, i) => {
  const melee = i % 2 === 0
  const grow = 1 + 0.15 * (cost - 1)
  const guard = melee ? 40 : 20
  const name = `임시 ${i + 1}`
  return {
    id: `tmp-${String(i + 1).padStart(2, '0')}`,
    names: [name, `${name}+`, `${name}++`],
    types: [T[i % 18], T[(i * 7 + 5) % 18]],
    cost,
    stats: {
      hp: Math.round((melee ? 650 : 500) * grow),
      atk: Math.round(50 * grow),
      def: guard,
      spAtk: 100,
      spDef: guard,
      atkSpeed: 0.7,
      manaStart: 0,
      manaMax: 60,
      range: melee ? 1 : 4,
    },
    skill: SKILLS[i % SKILLS.length],
  }
})

const BY_ID = new Map(UNITS.map((u) => [u.id, u]))

export function unitDef(id: string): UnitDef {
  const def = BY_ID.get(id)
  if (!def) throw new Error(`없는 유닛: ${id}`)
  return def
}

/** 야생 라운드 상대. 처음 3라운드는 코스트 1만 나온다. [임시] */
export function wildTeam(round: number): Unit[] {
  const c = cycle(round)
  const count = c === 0 ? round : Math.min(CONFIG.maxLevel, 3 + c)
  const maxCost = Math.min(5, 1 + c)
  const choices = UNITS.filter((u) => u.cost <= maxCost)
  return Array.from({ length: count }, (_, i) => ({
    uid: -(i + 1),
    defId: choices[(round + i * 3) % choices.length].id,
    star: c >= 3 ? 2 : 1,
    items: [],
    pos: { zone: 'board', row: Math.floor(i / CONFIG.boardCols), col: (3 + i * 2) % CONFIG.boardCols },
  }))
}
