import { EVERY_WEEK, type Mission, ONCE, PASS, WEEKLY } from '../data/pass'
import { SYNERGIES } from '../data/synergies'
import { UNITS } from '../data/units'
import type { TypeId } from '../game/types'
import type { Done } from './career'

/** 계정에 남기는 것. 단계와 전체 경험치는 여기서 계산한다. */
export interface Pass {
  season: number
  /** 판의 등수로 얻은 것만 */
  xp: number
  /** 임무마다 센 수. 그때까지 열린 목표를 넘지 않는다. */
  counts: Record<string, number>
  /** 함께 싸운 포켓몬과 켜 본 타입 */
  units: string[]
  types: TypeId[]
  /** 보상을 받은 단계. 앞에서부터 차례로 받고 60단계 뒤도 이어 센다. */
  got: number
}
export const NO_PASS: Pass = { season: PASS.season, xp: 0, counts: {}, units: [], types: [], got: 0 }

const WEEK = 7 * 86_400_000
const ALL = [EVERY_WEEK, ...WEEKLY.flat(), ...ONCE]
const weekOf = (at: number) => Math.floor((at - PASS.opened) / WEEK)

/** 다음 묶음이 열릴 때까지 남은 날 */
export const daysLeft = (now: number): number => Math.ceil((PASS.opened + (weekOf(now) + 1) * WEEK - now) / 86_400_000)

/** 이 주까지 그 임무가 열린 횟수 */
function opened(m: Mission, week: number): number {
  if (week < 0) return 0
  if (m === EVERY_WEEK) return week + 1
  const set = WEEKLY.findIndex((ms) => ms.includes(m))
  return set < 0 ? 1 : week < set ? 0 : Math.floor((week - set) / WEEKLY.length) + 1
}

const countOf = (p: Pass, m: Mission) => (typeof m.by === 'string' ? p[m.by].length : (p.counts[m.id] ?? 0))
const claimed = (p: Pass, m: Mission) => Math.floor(countOf(p, m) / m.goal)

/**
 * 끝난 판을 더한다. 기권한 판과 시즌을 열기 전의 판은 세지 않는다.
 * 끊긴 채 한 판이 다른 컴퓨터의 판보다 늦게 올 수 있어, 더하는 때(now)까지 열린 목표에 센다.
 */
export function addPass(pass: Pass, games: Done[], now = 0): Pass {
  return games.reduce((p, { at, place, did }) => {
    if (!did || weekOf(at) < 0) return p
    const week = Math.max(weekOf(at), weekOf(now))
    const counts = { ...p.counts }
    for (const m of ALL) {
      if (typeof m.by === 'string') continue
      const was = counts[m.id] ?? 0
      // 시계를 뒤로 돌리면 열린 횟수가 줄지만, 이미 센 것은 줄이지 않는다.
      const sum = Math.max(was, Math.min(opened(m, week) * m.goal, was + m.by(did, place)))
      if (sum) counts[m.id] = sum
    }
    return {
      ...p,
      xp: p.xp + PASS.placeXp[place - 1],
      counts,
      units: [...new Set([...p.units, ...did.fought])],
      types: [...new Set([...p.types, ...did.types])],
    }
  }, pass)
}

export const passXp = (p: Pass): number => ALL.reduce((sum, m) => sum + claimed(p, m) * m.xp, p.xp)

/** into 는 다음 단계까지 모은 경험치, extra 는 마지막 단계 뒤로 1,000 XP를 채운 횟수 */
export function levelOf(xp: number): { level: number; into: number; extra: number } {
  const steps = Math.floor(xp / PASS.levelXp)
  return { level: Math.min(PASS.levels, steps), into: xp % PASS.levelXp, extra: Math.max(0, steps - PASS.levels) }
}

/** 받지 않은 보상의 수 */
export function waiting(p: Pass): number {
  const { level, extra } = levelOf(passXp(p))
  return Math.max(0, level + extra - p.got)
}

/** 화면의 임무 한 줄. done 은 지금 채우는 한 번의 진행, left 는 남은 횟수다. */
export interface Row {
  id: string
  text: string
  xp: number
  done: number
  goal: number
  left: number
}
const rowOf = (p: Pass, m: Mission, times: number): Row => {
  const left = Math.max(0, times - claimed(p, m))
  return { id: m.id, text: m.text, xp: m.xp, goal: m.goal, left, done: left ? countOf(p, m) % m.goal : m.goal }
}

/** 지금까지 열린 주간 임무. 이번 주의 묶음이 앞에 온다. */
export function weeklyRows(p: Pass, now: number): Row[] {
  const week = weekOf(now)
  const sets = WEEKLY.map((_, i) => WEEKLY[(((week - i) % WEEKLY.length) + WEEKLY.length) % WEEKLY.length])
  return [EVERY_WEEK, ...sets.flat()].flatMap((m) => (opened(m, week) ? [rowOf(p, m, opened(m, week))] : []))
}
export const onceRows = (p: Pass): Row[] => ONCE.map((m) => rowOf(p, m, 1))

/** 이번 판으로 얻은 것 */
export interface Gain {
  xp: number
  /** 끝낸 임무와 그 경험치. 나머지 경험치는 등수로 받은 것이다. */
  missions: { text: string; xp: number }[]
  from: number
  to: number
}
export const gainOf = (before: Pass, after: Pass): Gain => ({
  xp: passXp(after) - passXp(before),
  missions: ALL.flatMap((m) => {
    const times = claimed(after, m) - claimed(before, m)
    return times > 0 ? [{ text: m.text, xp: times * m.xp }] : []
  }),
  from: levelOf(passXp(before)).level,
  to: levelOf(passXp(after)).level,
})

/** 저장된 값을 직접 고쳐 아주 큰 수를 넣으면 그만큼 세다가 화면이 멈춘다. */
const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e8
const UNIT_IDS = new Set<unknown>(UNITS.map((u) => u.id))

/** 망가졌거나 다른 시즌의 것이면 처음부터다. */
export function checkPass(raw: unknown): Pass {
  const p = raw as Partial<Pass> | null | undefined
  if (p?.season !== PASS.season || !isCount(p.xp)) return NO_PASS
  const list = <T>(v: T[] | undefined, ok: (x: T) => boolean): T[] => (Array.isArray(v) ? [...new Set(v.filter(ok))] : [])
  return {
    season: p.season,
    xp: p.xp,
    counts: Object.fromEntries(ALL.flatMap((m) => (isCount(p.counts?.[m.id]) ? [[m.id, p.counts[m.id]]] : []))),
    units: list(p.units, (id) => UNIT_IDS.has(id)),
    types: list(p.types, (t) => typeof t === 'string' && Object.hasOwn(SYNERGIES, t)),
    got: isCount(p.got) && p.got < 1e6 ? p.got : 0,
  }
}
