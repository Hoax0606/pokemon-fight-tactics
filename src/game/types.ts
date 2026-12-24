export type TypeId =
  | 'normal' | 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'fighting' | 'poison' | 'ground'
  | 'flying' | 'psychic' | 'bug' | 'rock' | 'ghost' | 'dragon' | 'dark' | 'steel' | 'fairy'
export type Cost = 1 | 2 | 3 | 4 | 5
export type Star = 1 | 2 | 3
export type VitaminId = 'hp' | 'atk' | 'def' | 'spAtk' | 'spDef' | 'atkSpeed' | 'mana'
/** 완성품의 두 재료는 VITAMINS 순서로 적는다. */
export type ItemId = VitaminId | `${VitaminId}+${VitaminId}`

export interface Stats {
  hp: number
  atk: number
  def: number
  spAtk: number
  spDef: number
  atkSpeed: number
  manaStart: number
  manaMax: number
  range: number
}

/** 기술 한 단계가 닿는 유닛 */
export type Aim = 'target' | 'splash' | 'self' | 'lowAllies'

export interface SkillStep {
  aim: Aim
  /** splash는 반경, lowAllies는 마릿수. 기본 1 */
  n?: number
  physical?: number
  special?: number
  heal?: number
  shield?: number
}

export interface Skill {
  name: string
  mana: number
  text: string
  steps: SkillStep[]
}

export interface UnitDef {
  id: string
  /** 별 1, 2, 3일 때의 이름 */
  names: [string, string, string]
  /** 별마다 쓰는 그림 번호 (도감 번호) */
  dex: [string, string, string]
  types: TypeId[]
  cost: Cost
  stats: Stats
  skill: Skill
}

export type BoardPos = { zone: 'board'; row: number; col: number }
/** 보드의 row 0이 최전방이다. */
export type Pos = { zone: 'bench'; slot: number } | BoardPos

export interface Unit {
  uid: number
  defId: string
  star: Star
  items: ItemId[]
  pos: Pos
}

export interface Player {
  id: number
  human: boolean
  ai: string | null
  hp: number
  gold: number
  level: number
  xp: number
  /** 연승은 양수, 연패는 음수 */
  streak: number
  units: Unit[]
  items: ItemId[]
  shop: (string | null)[]
  locked: boolean
  lastOpponent: number | null
  place: number | null
}

export type RoundKind = 'wild' | 'pvp' | 'item'
export type Side = 'a' | 'b'

/** 8줄×7칸 전투판의 칸 */
export interface Hex {
  r: number
  c: number
}

/** immune은 상태이상 면역이다. */
export type Status = 'burn' | 'poison' | 'slow' | 'stun' | 'invuln' | 'immune'

/** t는 전투 시작부터 센 틱이다. */
export type BattleEvent = { t: number } & (
  | { k: 'spawn'; id: number; side: Side; defId: string; star: Star; at: Hex; hp: number; scale: number; clone: boolean }
  | { k: 'move'; id: number; to: Hex; ticks: number }
  | { k: 'attack'; id: number; target: number; miss: boolean }
  | { k: 'cast'; id: number; targets: number[] }
  | { k: 'hp'; id: number; hp: number; shield: number; delta: number; crit: boolean }
  | { k: 'mana'; id: number; mana: number }
  | { k: 'status'; id: number; status: Status; on: boolean }
  | { k: 'death'; id: number }
  | { k: 'revive'; id: number; hp: number }
  | { k: 'field'; effect: 'firestorm' | 'tidal' | 'tree' | 'freeze'; side: Side }
  | { k: 'end'; winner: Side | 'draw' }
)

export interface BattleSetup {
  units: Unit[]
}

export interface BattleResult {
  winner: Side | 'draw'
  survivors: { a: number; b: number }
  ticks: number
  events: BattleEvent[]
}

export interface Fight {
  a: number
  /** null이면 야생 */
  b: number | null
  /** b가 복제라서 b의 주인에게 결과를 적용하지 않는다. */
  ghost: boolean
  result: BattleResult
}

export interface MatchState {
  version: 1
  rng: number
  nextUid: number
  round: number
  phase: 'prep' | 'battle' | 'over'
  players: Player[]
  pool: Record<string, number>
  fights: Fight[]
}

export type Command =
  | { t: 'buy'; slot: number }
  | { t: 'sell'; uid: number }
  | { t: 'move'; uid: number; to: Pos }
  | { t: 'reroll' }
  | { t: 'buyXp' }
  | { t: 'toggleLock' }
  | { t: 'combine'; a: number; b: number }
  | { t: 'equip'; item: number; uid: number }

export type Outcome = { ok: true; state: MatchState } | { ok: false; reason: string }
