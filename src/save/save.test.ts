import { NO_WEAR } from './shop'
import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import { apply } from '../game/match'
import { newTally } from '../game/tally'
import type { MatchState } from '../game/types'
import { proceed, startMatch } from '../session'
import { DEFAULT_KEYS } from '../ui/keys'
import { clearMatch, loadClock, loadMatch, loadPlans, loadSettings, saveClock, saveMatch, savePlans, saveSettings } from './save'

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

test('싸우는 중에 저장한 판도 같은 전투로 이어진다', () => {
  const store = memory()
  let s = proceed(startMatch(7))
  // 야생과의 전투와, 사람끼리의 첫 전투
  for (const round of [1, 4]) {
    while (s.round < round || s.phase !== 'battle') s = proceed(s)
    expect(saveMatch(s, store)).toBe(true)
    const loaded = loadMatch(store) as MatchState
    expect(loaded.phase).toBe('battle')
    expect(loaded.players).toEqual(s.players)
    expect(loaded.fights.map((f) => f.result)).toEqual(s.fights.map((f) => f.result))
    expect(proceed(loaded)).toEqual(proceed(s))
  }
})

test('싸우는 중에 준 아이템도 저장된다', () => {
  const store = memory()
  let s = proceed(startMatch(7))
  s = { ...s, players: s.players.map((p, i) => (i ? p : { ...p, items: ['atk'] })) }
  const given = apply(s, 0, { t: 'equip', item: 0, uid: s.players[0].units[0].uid, at: 30 })
  if (!given.ok) throw new Error(given.reason)
  saveMatch(given.state, store)
  const loaded = loadMatch(store) as MatchState
  expect(loaded.fights[0].gifts).toHaveLength(1)
  expect(loaded.fights[0].result).toEqual(given.state.fights[0].result)
})

test('이 판에서 한 일도 저장되고, 옛 판은 0부터 센다', () => {
  const store = memory()
  const first = startMatch(7)
  const rolled = apply({ ...first, players: first.players.map((p) => ({ ...p, gold: 9 })) }, 0, { t: 'reroll' })
  if (!rolled.ok) throw new Error(rolled.reason)
  saveMatch(rolled.state, store)
  expect((loadMatch(store) as MatchState).players[0].did).toEqual({ ...newTally(), rerolls: 1 })

  for (const version of [1, 2]) {
    const old = { ...first, version, players: first.players.map(({ did: _, ...p }) => p) }
    let s = loadMatch(memory({ 'pft:match': JSON.stringify(old) })) as MatchState
    expect(s.players.map((p) => p.did)).toEqual([newTally(), ...Array(7).fill(undefined)])
    s = proceed(proceed(s))
    expect(s.round).toBe(2)
    expect(s.players[0].did!.fought.length).toBeGreaterThan(0)
    expect(saveMatch(s, store)).toBe(true)
    expect(loadMatch(store)).toEqual(s)
  }
})

test('한 일의 기록이 망가져도 판은 버리지 않는다', () => {
  const good = startMatch(7)
  for (const did of [null, 'x', 3, [], { rerolls: -1, orbs: 'x', wonWith: [null, ['없음', 'fire']], fought: ['없음', UNITS[0].id, UNITS[0].id], types: 5, top: 1 }]) {
    const s = loadMatch(memory({ 'pft:match': JSON.stringify({ ...good, players: good.players.map((p) => (p.id ? p : { ...p, did })) }) })) as MatchState
    const some = did && typeof did === 'object' && !Array.isArray(did)
    expect(s.players[0].did).toEqual(some ? { ...newTally(), wonWith: [[], ['fire']], fought: [UNITS[0].id] } : newTally())
  }
})

test('끝난 판은 저장하지 않고, 망가진 전투는 broken이다', () => {
  const store = memory()
  const s = proceed(startMatch(7))
  expect(saveMatch({ ...s, phase: 'over' }, store)).toBe(false)
  expect(loadMatch(store)).toBe('none')
  saveMatch(s, store)
  const saved = JSON.parse(store.getItem('pft:match')!)
  const [first, ...rest] = saved.fights
  for (const fights of [undefined, [], [{ ...first, seed: 'x' }, ...rest], [{ ...first, a: 8 }, ...rest], [{ ...first, gifts: null }, ...rest], [{ ...first, gifts: [null] }, ...rest], [{ ...first, teams: { a: [{ ...first.teams.a[0], defId: '없음' }], b: [] } }, ...rest]])
    expect(loadMatch(memory({ 'pft:match': JSON.stringify({ ...saved, fights }) }))).toBe('broken')
  for (const drops of [5, [null]]) expect(loadMatch(memory({ 'pft:match': JSON.stringify({ ...saved, drops }) }))).toBe('broken')
})

test('떠난 때는 그 전투에만 쓴다', () => {
  const store = memory()
  expect(loadClock(5, store)).toBeNull()
  saveClock(5, { tick: 123.4, at: 1000 }, store)
  expect(loadClock(5, store)).toEqual({ tick: 123.4, at: 1000 })
  expect(loadClock(6, store)).toBeNull()
  expect(loadClock(5, memory({ 'pft:clock': '{"seed":5,"tick":"x","at":1}' }))).toBeNull()
  expect(loadClock(5, memory({ 'pft:clock': '{"seed":5,"tick":1}' }))).toBeNull()
  expect(loadClock(5, blocked)).toBeNull()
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
    JSON.stringify({ ...good, version: 4 }),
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
  expect(loadSettings(store)).toEqual({ quality: 'auto', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: null, wear: NO_WEAR, effects: 60, music: 50 })
  expect(saveSettings({ quality: 'low', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: false, trainer: 'girl', wear: NO_WEAR, effects: 60, music: 50 }, store)).toBe(true)
  expect(loadSettings(store)).toEqual({ quality: 'low', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: false, trainer: 'girl', wear: NO_WEAR, effects: 60, music: 50 })
  expect(loadSettings(memory({ 'pft:settings': '{"quality":"초고화질","battleSpeed":2}' }))).toEqual({
    quality: 'auto', battleSpeed: 2, keys: DEFAULT_KEYS, shortcuts: true, trainer: null, wear: NO_WEAR, effects: 60, music: 50,
  })
})

test('저장소가 막혀 있어도 멈추지 않는다', () => {
  expect(saveMatch(startMatch(7), blocked)).toBe(false)
  expect(loadMatch(blocked)).toBe('none')
  expect(() => clearMatch(blocked)).not.toThrow()
  expect(saveSettings({ quality: 'high', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: 'girl', wear: NO_WEAR, effects: 60, music: 50 }, blocked)).toBe(false)
  expect(loadSettings(blocked)).toEqual({ quality: 'auto', battleSpeed: 1, keys: DEFAULT_KEYS, shortcuts: true, trainer: null, wear: NO_WEAR, effects: 60, music: 50 })
  // node에는 localStorage가 없거나 막혀 있을 수 있다. 저장소를 넘기지 않아도 안전해야 한다.
  expect(() => loadSettings()).not.toThrow()
})

test('효과음 크기는 0부터 100까지만 받는다', () => {
  const effects = (v: unknown) => loadSettings(memory({ 'pft:settings': JSON.stringify({ effects: v }) })).effects
  expect([0, 35, 100].map(effects)).toEqual([0, 35, 100])
  expect([-1, 101, '50', null].map(effects)).toEqual([60, 60, 60, 60])
  const music = (v: unknown) => loadSettings(memory({ 'pft:settings': JSON.stringify({ music: v }) })).music
  expect([0, 35, 101, null].map(music)).toEqual([0, 35, 50, 50])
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
