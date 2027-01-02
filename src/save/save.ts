import { CONFIG } from '../data/config'
import { type TrainerId, checkTrainer } from '../data/trainers'
import { UNITS, unitDef } from '../data/units'
import { reviveFight } from '../game/match'
import { checkTally } from '../game/tally'
import type { Fight, MatchState } from '../game/types'
import { type Keys, loadKeys } from '../ui/keys'
import { type Wear, checkWear } from './shop'

export interface Settings {
  quality: 'auto' | 'high' | 'low'
  battleSpeed: 1 | 2
  keys: Keys
  /** 단축키를 쓰는가. 끄면 글자 하나로 하는 명령이 모두 멈춘다. */
  shortcuts: boolean
  /** 보드 옆에 설 내 트레이너. 아직 고르지 않았으면 null */
  trainer: TrainerId | null
  /** 상점에서 산 것 가운데 쓰는 것 */
  wear: Wear
  /** 효과음의 크기. 0(끔) ~ 100 */
  effects: number
  /** 배경음악의 크기. 0(끔) ~ 100 */
  music: number
}
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const MATCH = 'pft:match'
export const SETTINGS = 'pft:settings'
/** 1 은 준비 단계만 저장하던 형식, 2 는 한 일을 세지 않던 형식이다. 그대로 읽을 수 있다. */
const VERSIONS = [1, 2, 3]

/** localStorage는 접근만 해도 예외가 날 수 있어 모든 사용을 이 함수로 감싼다. */
function guard<T>(fallback: T, use: () => T): T {
  try {
    return use()
  } catch {
    return fallback
  }
}

export function saveMatch(s: MatchState, store?: Store): boolean {
  if (s.phase === 'over') return false
  return guard(false, () => {
    // 전투의 결과는 크고, 씨앗으로 똑같이 다시 계산할 수 있어 저장하지 않는다.
    const fights = s.fights.map(({ a, b, ghost, seed, teams, gifts }) => ({ a, b, ghost, seed, teams, gifts }))
    ;(store ?? localStorage).setItem(MATCH, JSON.stringify({ ...s, fights }))
    return true
  })
}

const isFight = ({ a, b, seed, teams, gifts }: Fight): boolean =>
  [a, b ?? 0].every((id) => Number.isInteger(id) && id >= 0 && id < 8) &&
  Number.isInteger(seed) &&
  gifts.every((g) => Number.isInteger(g.t) && Number.isInteger(g.uid) && Array.isArray(g.items)) &&
  // 야생 포켓몬까지 있으므로 정의를 직접 찾아본다. 없으면 예외가 난다.
  [teams.a, teams.b].every((team) => team.every((u) => !!unitDef(u.defId) && !!u.pos && Array.isArray(u.items)))

/** 저장 형식이 바뀌었거나 유닛 목록이 달라진 판을 걸러낸다. */
function isMatch(s: MatchState): boolean {
  const known = new Set(UNITS.map((u) => u.id))
  return (
    VERSIONS.includes(s.version) &&
    (s.phase === 'prep' || (s.phase === 'battle' && s.fights.some((f) => f.a === 0) && s.fights.every(isFight))) &&
    [s.rng, s.nextUid, s.round].every(Number.isInteger) &&
    s.players.length === 8 &&
    s.players.every(
      (p, i) =>
        p.id === i &&
        [p.hp, p.gold, p.level, p.xp].every(Number.isFinite) &&
        p.level >= 1 &&
        p.level <= CONFIG.maxLevel &&
        Array.isArray(p.items) &&
        p.units.every((u) => known.has(u.defId) && [1, 2, 3].includes(u.star) && u.pos && Array.isArray(u.items)) &&
        p.shop.every((id) => id === null || known.has(id)) &&
        (p.orbs ?? []).every((o) => o.units.every((id) => known.has(id)) && Array.isArray(o.items) && Number.isFinite(o.gold) && Number.isInteger(o.at.r) && Number.isInteger(o.at.c)),
    ) &&
    (s.drops ?? []).every((d) => Number.isInteger(d.from)) &&
    (s.loot?.length !== 0) &&
    (s.loot ?? []).every((round) => round.every((o) => ['item', 'grey', 'blue', 'gold'].includes(o))) &&
    Object.keys(s.pool).length === known.size &&
    Object.keys(s.pool).every((id) => known.has(id))
  )
}

export function loadMatch(store?: Store): MatchState | 'none' | 'broken' {
  const raw = guard(null, () => (store ?? localStorage).getItem(MATCH))
  if (raw === null) return 'none'
  return guard<MatchState | 'broken'>('broken', () => {
    const saved = JSON.parse(raw) as MatchState
    if (!isMatch(saved)) return 'broken'
    const s: MatchState = { ...saved, version: 3, players: saved.players.map((p) => (p.human ? { ...p, did: checkTally(p.did) } : p)) }
    if (s.phase === 'prep') return s
    return {
      ...s,
      fights: s.fights.map((f) => reviveFight(f, s.players[f.a].human)),
      // JSON 에는 Infinity 가 없어 아직 떨어지지 않은 구체의 때가 null 로 남는다.
      players: s.players.map((p) => (p.orbs ? { ...p, orbs: p.orbs.map((o) => (o.t === null ? { ...o, t: Infinity } : o)) } : p)),
    }
  })
}

export function clearMatch(store?: Store): void {
  guard(undefined, () => (store ?? localStorage).removeItem(MATCH))
}

const CLOCK = 'pft:clock'
/** 내 전투를 어디까지 봤는지. tick 은 전투 시계, at 은 그때의 시각(ms) */
export interface Clock {
  tick: number
  at: number
}
/** 판과 따로 두어 1초마다 적어도 가볍다. */
export function saveClock(seed: number, { tick, at }: Clock, store?: Store): void {
  guard(undefined, () => (store ?? localStorage).setItem(CLOCK, JSON.stringify({ seed, tick, at })))
}
/** 다른 전투의 기록이거나 없으면 null */
export function loadClock(seed: number, store?: Store): Clock | null {
  const c = guard<(Clock & { seed: number }) | null>(null, () => JSON.parse((store ?? localStorage).getItem(CLOCK) ?? 'null'))
  return c?.seed === seed && Number.isFinite(c.tick) && Number.isFinite(c.at) ? { tick: c.tick, at: c.at } : null
}

/** 미리 짜 둔 팀 셋. active 는 상점에서 표시할 팀이다. */
export interface Plans {
  active: number
  teams: string[][]
}
export const PLAN_SLOTS = 3
const PLANS = 'pft:plans'

export function savePlans(p: Plans, store?: Store): boolean {
  return guard(false, () => {
    ;(store ?? localStorage).setItem(PLANS, JSON.stringify(p))
    return true
  })
}

/** 없는 포켓몬이나 넘치는 수는 버린다. */
export function checkPlans(saved: unknown): Plans {
  const p = saved as Partial<Plans> | null | undefined
  const known = new Set(UNITS.map((u) => u.id))
  const teams = Array.from({ length: PLAN_SLOTS }, (_, i) => {
    const team: unknown = Array.isArray(p?.teams) ? p.teams[i] : null
    return Array.isArray(team) ? [...new Set(team.filter((id) => known.has(id)))].slice(0, CONFIG.maxLevel) : []
  })
  return { active: Math.max(0, [0, 1, 2].indexOf(p?.active ?? 0)), teams }
}

export const loadPlans = (store?: Store): Plans =>
  checkPlans(guard<unknown>(null, () => JSON.parse((store ?? localStorage).getItem(PLANS) ?? 'null')))

export function saveSettings(s: Settings, store?: Store): boolean {
  return guard(false, () => {
    ;(store ?? localStorage).setItem(SETTINGS, JSON.stringify(s))
    return true
  })
}

const checkVolume = (v: unknown, other: number) => (typeof v === 'number' && v >= 0 && v <= 100 ? v : other)

export function loadSettings(store?: Store): Settings {
  const s = guard<Partial<Settings> | null>(null, () =>
    JSON.parse((store ?? localStorage).getItem(SETTINGS) ?? 'null'),
  )
  return {
    quality: s?.quality === 'high' || s?.quality === 'low' ? s.quality : 'auto',
    battleSpeed: s?.battleSpeed === 2 ? 2 : 1,
    keys: loadKeys(s?.keys),
    shortcuts: s?.shortcuts !== false,
    trainer: checkTrainer(s?.trainer),
    wear: checkWear(s?.wear),
    effects: checkVolume(s?.effects, 60),
    music: checkVolume(s?.music, 50),
  }
}
