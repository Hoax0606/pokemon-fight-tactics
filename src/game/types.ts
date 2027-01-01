export type TypeId =
  | 'normal' | 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'fighting' | 'poison' | 'ground'
  | 'flying' | 'psychic' | 'bug' | 'rock' | 'ghost' | 'dragon' | 'dark' | 'steel' | 'fairy'
export type Cost = 1 | 2 | 3 | 4 | 5
export type Star = 1 | 2 | 3
export type VitaminId = 'hp' | 'atk' | 'def' | 'spAtk' | 'spDef' | 'atkSpeed' | 'mana' | 'crit'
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
  /** 급소에 맞을 확률과 그때의 피해 배율 */
  crit: number
  critMult: number
}

/** 전투를 시작할 때의 능력치. skillPower 는 시너지가 기술 위력에 곱하는 수다. */
export interface StartStats extends Stats {
  skillPower: number
}

/** 기술 한 단계가 닿는 유닛 */
export type Aim =
  | 'target' // 지금 싸우는 적
  | 'splash' // 대상과 반경 n
  | 'ring' // 대상을 뺀 반경 n
  | 'chain' // 대상을 뺀, 대상에게 가까운 적 n마리
  | 'near' // 자신에게 가까운 적 n마리
  | 'farthest'
  | 'hook' // n칸 안의 가장 먼 적. 없으면 대상
  | 'lowFoe' // 체력 비율이 가장 낮은 적
  | 'anyNear' // 반경 n의 아무 적. 없으면 가장 가까운 적
  | 'line' // 자신에게서 대상을 지나 판 끝까지
  | 'around' // 자신 주변 반경 n
  | 'rows' // 적이 가장 많은 붙은 두 줄
  | 'strongFoes' // 가장 센 적 n마리
  | 'allFoes'
  | 'self'
  | 'besideAllies' // 자신과 반경 n의 아군
  | 'allies'
  | 'strongAllies' // 가장 센 아군 n마리
  | 'lowAllies' // 체력 비율이 낮은 아군 n마리

export interface StepStatus {
  name: Exclude<Status, 'poison'>
  secs: number
  power?: number
}

export type ModStat = 'atk' | 'spAtk' | 'def' | 'spDef' | 'atkSpeed'
/** 전투 중에 바뀌는 능력치. add는 더하기, mult는 비율(0.3 = +30%). secs가 없으면 전투 끝까지이고 쌓인다. */
export interface StatMod {
  stat: ModStat
  add?: number
  mult?: number
  secs?: number
}

/** 특수공격 대신 자신의 이 능력치에 곱하는 값 */
export type ByStat = Partial<Record<'hp' | 'def' | 'spDef', number>>

export interface SkillStep {
  aim: Aim
  /** 반경 또는 마릿수. 기본 1 */
  n?: number
  physical?: number
  special?: number
  heal?: number
  shield?: number
  /** 물리 피해, 회복, 보호막에 자신의 능력치만큼 더한다 */
  physicalBy?: ByStat
  healBy?: ByStat
  shieldBy?: ByStat
  /** 무시하는 방어 비율 0~1 */
  pierce?: number
  /** 입힌 피해 가운데 자신이 회복하는 비율 */
  drain?: number
  /** 조건이 맞으면 피해가 (1 + by)배. perStatus는 상태이상마다 by를 더한다 */
  bonus?: { when: 'firstCast' | 'targetFresh' | 'poisoned' | 'perStatus'; by: number }
  /** n번 때린다. 대상이 쓰러지면 남은 횟수는 다음 적에게 간다 */
  volley?: number
  /** 쓰러뜨리면 돌려받는 기력 비율 */
  refund?: number
  /** 화상의 세기는 정해져 있어 적지 않는다 */
  status?: StepStatus
  /** 대상 순서대로 하나씩 건다 */
  eachStatus?: StepStatus[]
  /** 거는 독 중첩 수 */
  poison?: number
  mods?: StatMod[]
  /** 이 기술 전부터 독에 걸려 있던 적에게만 mods를 건다 */
  onlyPoisoned?: boolean
  /** secs초마다 한 번씩 times번. ramp면 뒤로 갈수록 상태이상이 세진다 */
  repeat?: { times: number; secs: number; ramp?: boolean }
  /** 설명에 합이 아니라 한 번의 양을 적었다 */
  perSecond?: boolean
  /** 쓴 유닛이 쓰러지면 남은 일을 멈춘다 */
  whileAlive?: boolean
  /** 이만큼 뒤에 일어난다 */
  delay?: number
  /** 쓸 때가 아니라 일어날 때마다 대상을 새로 고른다. 둘레를 잡는 적은 그대로다 */
  late?: boolean
  /** leap: 대상 옆으로, retreat: 적에게서 먼 곳으로 far칸, pull: 대상을 자신 옆으로, throw: 대상을 뒤로 far칸 */
  move?: 'leap' | 'retreat' | 'pull' | 'throw'
  /** 옮기는 칸 수 */
  far?: number
  /** 더하는 기력. 음수면 깎는다 */
  mana?: number
  /** 이 시간 동안 자신은 걷거나 공격하지 않는다 */
  busy?: number
  /** 다음에 받는 공격이나 기술 피해를 막는 횟수 */
  block?: number
  /** secs초 동안 옆 칸에서 기본 공격으로 때린 적에게 주는 피해 */
  thorns?: { special: number; secs: number }
  /** secs초 동안 기본 공격이 맞을 때마다 더하는 피해 */
  onHit?: { physical: number; secs: number }
  /** 대상의 보호막 전부와 공격력의 이 비율을 빼앗는다 */
  steal?: number
  /** 이 시간 동안 자신의 기력이 차지 않는다 */
  lock?: number
  /** 잃는 자신의 최대 체력 비율 */
  recoil?: number
  /** 못 쓰러뜨리면 잃는 자신의 최대 체력 비율 */
  recoilOnFail?: number
}

export interface Skill {
  name: string
  mana: number
  text: string
  steps: SkillStep[]
}

/** 방어형, 근접 공격형, 원거리 */
export type Role = 'tank' | 'fighter' | 'ranged'

export interface UnitDef {
  /** 3성일 때 skill 대신 쓰는 강화된 기술. 5코스트에만 있다 */
  ultimate?: Skill
  id: string
  /** 별 1, 2, 3일 때의 이름 */
  names: [string, string, string]
  /** 별마다 쓰는 그림 번호 (도감 번호) */
  dex: [string, string, string]
  types: TypeId[]
  cost: Cost
  role: Role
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

export type OrbLook = 'grey' | 'blue' | 'gold'
/** 나올 구체 하나. item 은 재료가 하나 든 파란 구체다. */
export type OrbSlot = OrbLook | 'item'
/** 야생 라운드의 구체. 든 것은 전투가 시작될 때 정하고, 포켓몬은 그때 풀에서 뺀다. loose 는 구체에서 나와 바닥에 놓인 골드 한 더미다. */
export interface Orb {
  id: number
  look: OrbLook | 'loose'
  /** 놓인 칸. 늘 상대 진영이다. */
  at: Hex
  /** 몇 번째로 쓰러진 야생 포켓몬의 것인가 */
  nth?: number
  /** 그 포켓몬이 쓰러진 칸과 그때의 전투 시계. 쓰러뜨리지 못하면 t 가 Infinity 이고, 라운드가 끝날 때 사라진다. 다음 전투까지 남으면 셋 다 지운다. */
  from?: Hex
  t?: number
  gold: number
  units: string[]
  items: ItemId[]
  removers: number
}

/** 시즌 패스의 임무에 쓰는, 한 판에서 한 일 */
export interface Tally {
  /** 연 구체. 거기서 나온 골드 더미는 넣지 않는다. */
  orbs: number
  goldOrbs: number
  /** 합쳐서 만든 완성품 */
  items: number
  xpBuys: number
  rerolls: number
  /** 산 5코스트 */
  cost5: number
  /** 만든 2성과 3성. c4, c5 는 그 가운데 4코스트와 5코스트 */
  star2: number
  star3: number
  star3c4: number
  star3c5: number
  /** 한 번에 가장 많았던 연승, 켜진 시너지, 보드의 포켓몬 */
  streak: number
  spread: number
  board: number
  /** 이긴 대전마다, 둘째 단계 이상이던 타입 */
  wonWith: TypeId[][]
  /** 싸운 포켓몬과 켜 본 타입 */
  fought: string[]
  types: TypeId[]
  /** 어느 타입이든 최고 단계를 켰다. */
  top: boolean
  /** 체력이 1~10이 된 적이 있다. */
  low: boolean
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
  /** 아이템 라운드에 고를 수 있는 것. 고르면 없어진다. */
  offer?: VitaminId[]
  /** 쓰러뜨린 야생 포켓몬이 떨어뜨렸고 아직 줍지 않은 구체 */
  orbs?: Orb[]
  /** 유닛의 아이템을 모두 빼는 도구의 수 */
  removers?: number
  /** 사람의 지난 결과. foe가 null이면 야생 */
  history?: { round: number; foe: number | null; won: boolean }[]
  /** 싸운 상대. 마지막이 가장 최근이다. */
  met?: number[]
  /** 이 판에서 한 일. 사람만 센다. */
  did?: Tally
  place: number | null
  /** 탈락한 라운드와 그때의 유닛. 유닛은 풀로 돌아가므로 순위표에 보여 줄 것을 따로 남긴다. */
  last?: { round: number; units: Unit[] }
}

export type RoundKind = 'wild' | 'pvp' | 'item'
export type Side = 'a' | 'b'

/** 8줄×7칸 전투판의 칸 */
export interface Hex {
  r: number
  c: number
}

/** root는 걷지 못함, taunt는 건 유닛만 노림, immune은 상태이상 면역이다. */
export type Status = 'burn' | 'poison' | 'slow' | 'stun' | 'root' | 'taunt' | 'invuln' | 'immune'

/** 체력이 바뀐 까닭. 타입 이름은 그 시너지의 효과이고, poison은 독 피해다. */
export type Cause = 'attack' | 'skill' | 'burn' | 'recoil' | 'item' | TypeId
export type HpKind = 'physical' | 'special' | 'true' | 'heal' | 'shield'

/** from이 null이면 유닛이 아니라 시너지가 준 것이다. */
export interface Source {
  from: number | null
  cause: Cause
}

/** t는 전투 시작부터 센 틱이다. */
export type BattleEvent = { t: number } & (
  | { k: 'spawn'; id: number; side: Side; defId: string; star: Star; at: Hex; hp: number; scale: number; clone: boolean; items: ItemId[]; /** 시너지까지 받은 시작 능력치 */ stats?: StartStats }
  | { k: 'move'; id: number; to: Hex; ticks: number }
  | { k: 'attack'; id: number; target: number; miss: boolean }
  /** again 은 한 기술의 뒤이은 타격이다. */
  | { k: 'cast'; id: number; targets: number[]; again?: true }
  /** by.amount는 실제로 바뀐 양이고, 빼앗겨 사라진 보호막에는 by가 없다. */
  | { k: 'hp'; id: number; hp: number; shield: number; delta: number; crit: boolean; by?: Source & { kind: HpKind; amount: number } }
  | { k: 'mana'; id: number; mana: number }
  /** 전투 중에 바뀐 능력치. 시너지와 상태이상까지 반영한 지금 값이다. */
  | { k: 'stats'; id: number; now: Record<ModStat, number> }
  | { k: 'status'; id: number; status: Status; on: boolean }
  /** 싸우는 중에 아이템을 받았다. */
  | { k: 'gear'; id: number; items: ItemId[]; hp: number; maxHp: number; stats: StartStats }
  | { k: 'death'; id: number }
  /** by 는 되살린 시너지다. 없으면 아이템으로 버틴 것이다. */
  | { k: 'revive'; id: number; hp: number; by?: TypeId }
  /** 이 유닛에게서 시너지가 터졌다: 드래곤의 각성, 바위의 보호막이 깨짐, 비행이 from 에서 적 뒤로 날아듦. 보여 주는 데만 쓴다. */
  | { k: 'synergy'; id: number; type: 'dragon' | 'rock' | 'flying'; to?: Hex }
  | { k: 'field'; effect: 'firestorm' | 'tidal' | 'tree' | 'freeze'; side: Side }
  | { k: 'end'; winner: Side | 'draw' }
)

export interface BattleSetup {
  units: Unit[]
}

/** 싸우는 중에 앞(a) 편 유닛이 t틱부터 지니는 아이템 전부 */
export interface Gift {
  t: number
  uid: number
  items: ItemId[]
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
  seed: number
  /** 싸움을 시작할 때의 두 팀. 그 뒤에 보드의 아이템이 바뀌어도 그대로다. */
  teams: Record<Side, Unit[]>
  gifts: Gift[]
  result: BattleResult
}

export interface MatchState {
  version: 1 | 2 | 3
  rng: number
  nextUid: number
  round: number
  phase: 'prep' | 'battle' | 'over'
  players: Player[]
  pool: Record<string, number>
  fights: Fight[]
  /** 이번 전투의 승리 골드를 이미 주었다. */
  paid?: boolean
  /** 첫 스테이지의 남은 야생 라운드에 나올 구체 */
  loot?: OrbSlot[][]
  /** 이번 야생 라운드의 구체와, 저마다 몇 번째로 쓰러진 야생 포켓몬이 떨어뜨리는지 */
  drops?: { slot: OrbSlot; from: number }[]
}

export type Command =
  | { t: 'buy'; slot: number }
  | { t: 'sell'; uid: number }
  | { t: 'move'; uid: number; to: Pos }
  | { t: 'reroll' }
  | { t: 'buyXp' }
  | { t: 'toggleLock' }
  | { t: 'combine'; a: number; b: number }
  /** at 은 싸우는 유닛에게 줄 때 보고 있던 전투 시계(틱) */
  | { t: 'equip'; item: number; uid: number; at?: number }
  | { t: 'pick'; index: number }
  | { t: 'unequip'; uid: number }
  | { t: 'collect'; id: number }

export type Outcome = { ok: true; state: MatchState } | { ok: false; reason: string }
