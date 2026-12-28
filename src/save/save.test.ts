import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import type { MatchState } from '../game/types'
import { proceed, startMatch } from '../session'
import { DEFAULT_KEYS } from '../ui/keys'
import { clearMatch, loadMatch, loadPlans, loadSettings, saveMatch, savePlans, saveSettings } from './save'

const memory = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init))
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}
const fail = () => {
  throw new DOMException('막힘', 'SecurityError')
}
const blocked = { getItem: fail, setItem: fail, removeItem: fail }

test('저장한 판을 불러와 똑같이 이어서 한다', () => {
  const store = memory()
  const s = startMatch(7)
  expect(saveMatch(s, store)).toBe(true)
  const loaded = loadMatch(store) as MatchState
  expect(loaded).toEqual(s)
  expect(proceed(loaded)).toEqual(proceed(s))
  clearMatch(store)
  expect(loadMatch(store)).toBe('none')
})

test('준비 단계만 저장한다', () => {
  const store = memory()
  expect(saveMatch(proceed(startMatch(7)), store)).toBe(false)
  expect(loadMatch(store)).toBe('none')
})

test('깨졌거나 버전이 다른 저장은 broken이다', () => {
  const good = startMatch(7)
  const unit = { uid: 900, defId: UNITS[0].id, star: 1, items: [], pos: { zone: 'bench', slot: 0 } }
  const orb = { id: 1, look: 'grey', at: { r: 0, c: 0 }, gold: 1, units: [UNITS[0].id], items: [], removers: 0 }
  const patched = (patch: object) => ({ ...good, players: good.players.map((p, i) => (i === 1 ? { ...p, ...patch } : p)) })
  // 바꾼 곳 말고는 멀쩡해야 그 검사를 시험하는 것이다.
  expect(loadMatch(memory({ 'pft:match': JSON.stringify(patched({ units: [unit] })) }))).not.toBe('broken')
  expect(loadMatch(memory({ 'pft:match': JSON.stringify(patched({ orbs: [orb] })) }))).not.toBe('broken')
  for (const raw of [
    '{', 'null', '3', '[]', '{"version":1}',
    JSON.stringify({ ...good, version: 2 }),
    JSON.stringify({ ...good, loot: [['없는 구체']] }),
    JSON.stringify({ ...good, players: undefined }),
    JSON.stringify({ ...good, players: good.players.slice(1) }),
    ...[
      { units: [{ ...unit, defId: '사라진 유닛' }] },
      { units: [{ ...unit, star: 4 }] },
      { shop: ['사라진 유닛', null, null, null, null] },
      { orbs: [{ ...orb, units: ['사라진 유닛'] }] },
      { orbs: [{ ...orb, items: null }] },
      { orbs: 3 },
      { level: 0 },
      { level: 11 },
      { id: 9 },
    ].map((patch) => JSON.stringify(patched(patch))),
    JSON.stringify({ ...good, pool: Object.fromEntries(Object.entries(good.pool).map(([id, n], i) => [i ? id : '사라진 유닛', n])) }),
  ])
    expect(loadMatch(memory({ 'pft:match': raw })), raw.slice(0, 40)).toBe('broken')
})

test('설정을 저장하고 잘못된 값은 기본값으로 바꾼다', () => {
  const store = memory()
  expect(loadSettings(store)).toEqual({ quality: 'auto', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: null })
  expect(saveSettings({ quality: 'low', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: false, trainer: 'girl' }, store)).toBe(true)
  expect(loadSettings(store)).toEqual({ quality: 'low', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: false, trainer: 'girl' })
  expect(loadSettings(memory({ 'pft:settings': '{"quality":"초고화질","battleSpeed":2}' }))).toEqual({
    quality: 'auto', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: true, trainer: null,
  })
})

test('저장소가 막혀 있어도 멈추지 않는다', () => {
  expect(saveMatch(startMatch(7), blocked)).toBe(false)
  expect(loadMatch(blocked)).toBe('none')
  expect(() => clearMatch(blocked)).not.toThrow()
  expect(saveSettings({ quality: 'high', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: 'girl' }, blocked)).toBe(false)
  expect(loadSettings(blocked)).toEqual({ quality: 'auto', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: null })
  // node에는 localStorage가 없거나 막혀 있을 수 있다. 저장소를 넘기지 않아도 안전해야 한다.
  expect(() => loadSettings()).not.toThrow()
})

test('짜 둔 팀을 저장하고, 깨진 값은 걸러 낸다', () => {
  const store = memory()
  const none = { active: 0, teams: [[], [], []] }
  expect(loadPlans(store)).toEqual(none)
  const plans = { active: 2, teams: [[UNITS[0].id], [], [UNITS[1].id, UNITS[2].id]] }
  expect(savePlans(plans, store)).toBe(true)
  expect(loadPlans(store)).toEqual(plans)
  expect(savePlans(plans, blocked)).toBe(false)
  for (const bad of ['{', 'null', '3', '{"active":9,"teams":5}', '{"active":"length"}', '{"active":"1"}', '{"active":"x","teams":[["없음",3,null]]}'])
    expect(loadPlans(memory({ 'pft:plans': bad })), bad).toEqual(none)
  expect(loadPlans(memory({ 'pft:plans': JSON.stringify({ active: 0, teams: [UNITS.map((u) => u.id)] }) })).teams[0]).toHaveLength(10)
})
