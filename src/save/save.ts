import { CONFIG } from '../data/config'
import { UNITS } from '../data/units'
import type { MatchState } from '../game/types'

export interface Settings {
  quality: 'auto' | 'high' | 'low'
  battleSpeed: 1 | 2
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
        p.shop.every((id) => id === null || known.has(id)),
    ) &&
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
  }
}
