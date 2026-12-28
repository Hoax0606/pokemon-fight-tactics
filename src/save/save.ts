import { CONFIG } from '../data/config'
import { type TrainerId, checkTrainer } from '../data/trainers'
import { UNITS } from '../data/units'
import type { MatchState } from '../game/types'
import { type Keys, loadKeys } from '../ui/keys'

export interface Settings {
  quality: 'auto' | 'high' | 'low'
  battleSpeed: 1 | 2
  keys: Keys
  /** 단축키를 쓰는가. 끄면 글자 하나로 하는 명령이 모두 멈춘다. */
  shortcuts: boolean
  /** 보드 옆에 설 내 트레이너. 아직 고르지 않았으면 null */
  trainer: TrainerId | null
}
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const MATCH = 'pft:match'
const SETTINGS = 'pft:settings'
const VERSION = 1

/** localStorage는 접근만 해도 예외가 날 수 있어 모든 사용을 이 함수로 감싼다. */
function guard<T>(fallback: T, use: () => T): T {
  try {
    return use()
  } catch {
    return fallback
  }
}

export function saveMatch(s: MatchState, store?: Store): boolean {
  if (s.phase !== 'prep') return false
  return guard(false, () => {
    ;(store ?? localStorage).setItem(MATCH, JSON.stringify(s))
    return true
  })
}

/** 저장 형식이 바뀌었거나 유닛 목록이 달라진 판을 걸러낸다. */
function isMatch(s: MatchState): boolean {
  const known = new Set(UNITS.map((u) => u.id))
  return (
    s.version === VERSION &&
    s.phase === 'prep' &&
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
    const s = JSON.parse(raw) as MatchState
    return isMatch(s) ? s : 'broken'
  })
}

export function clearMatch(store?: Store): void {
  guard(undefined, () => (store ?? localStorage).removeItem(MATCH))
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
  }
}
