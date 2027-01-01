import { expect, test } from 'vitest'
import { roundKind } from './data/config'
import { startMatch } from './session'
import { type MatchView, matchReducer, summarize } from './useMatch'

const start = (): MatchView => matchReducer({ match: null, error: null, notice: null }, { t: 'new', seed: 1 })
const skipTo = (round: number): MatchView => {
  let s = start()
  s = { ...s, match: { ...s.match!, players: s.match!.players.map((p) => ({ ...p, hp: 1e6 })) } }
  while (s.match!.round < round) {
    if (roundKind(s.match!.round) === 'item') s = matchReducer(s, { t: 'nextItemRound' })
    else s = matchReducer(matchReducer(s, { t: 'begin' }), { t: 'finish' })
  }
  return s
}

test('실패한 명령은 판을 그대로 두고 이유를 알려준다', () => {
  const s = start()
  const failed = matchReducer(s, { t: 'cmd', cmd: { t: 'sell', uid: 999 } })
  expect(failed.match).toBe(s.match)
  expect(failed.error).toBe('없는 유닛입니다')
  const told = { ...failed, notice: '승리' }
  expect(matchReducer(told, { t: 'cmd', cmd: { t: 'toggleLock' } })).toMatchObject({ error: null, notice: null })
})

test('전투 시작을 두 번 보내도 한 번만 진행한다', () => {
  const once = matchReducer(start(), { t: 'begin' })
  expect(once.match).toMatchObject({ round: 1, phase: 'battle' })
  expect(matchReducer(once, { t: 'begin' })).toBe(once)
  const done = matchReducer(once, { t: 'finish' })
  expect(done.match).toMatchObject({ round: 2, phase: 'prep' })
  expect(matchReducer(done, { t: 'finish' })).toBe(done)
})

test('아이템 라운드는 다음을 눌러야만 넘어간다', () => {
  const s = skipTo(7)
  expect(roundKind(7)).toBe('item')
  expect(matchReducer(s, { t: 'begin' })).toBe(s)
  const next = matchReducer(s, { t: 'nextItemRound' })
  expect(next.match).toMatchObject({ round: 8, phase: 'prep' })
  expect(matchReducer(next, { t: 'nextItemRound' })).toBe(next)
})

test('불러오기와 그만두기', () => {
  const match = startMatch(9)
  const s = matchReducer({ match: null, error: null, notice: null }, { t: 'load', match })
  expect(s.match).toBe(match)
  expect(matchReducer(s, { t: 'quit' }).match).toBeNull()
})

test('라운드가 끝나면 결과를 한 줄로 알려준다', () => {
  const s = matchReducer(start(), { t: 'begin' })
  const match = s.match!
  const result = { ...match.fights[0].result, winner: 'b' as const }
  const prev = { ...match, fights: [{ ...match.fights[0], a: 0, result }] }
  const hurt = { ...prev, players: prev.players.map((p) => ({ ...p, hp: p.hp - 3 })) }
  expect(summarize(prev, hurt)).toBe('패배 · 체력 -3')
  const won = { ...prev, fights: [{ ...prev.fights[0], result: { ...result, winner: 'a' as const } }] }
  expect(summarize(won, won)).toBe('승리')
})

test('골드와 이자는 알리지 않고 들어오기만 한다', () => {
  let s = matchReducer(skipTo(4), { t: 'begin' })
  const m = s.match!
  s = { ...s, match: { ...m, players: m.players.map((p) => (p.human ? { ...p, gold: 49 } : p)), fights: m.fights.map((f) => (f.a === 0 ? { ...f, result: { ...f.result, winner: 'a' as const } } : f)) } }
  const won = matchReducer(s, { t: 'result' })
  expect(won).toMatchObject({ notice: '승리', match: { round: 4, phase: 'battle' } })
  expect(won.match!.players[0].gold).toBe(50)
  const next = matchReducer(won, { t: 'finish' })
  expect(next).toMatchObject({ notice: '승리', match: { round: 5 } })
  expect(next.match!.players[0].gold).toBeGreaterThanOrEqual(60)
})

test('미리 계산한 전투 시작은 그 사이에 판이 바뀌었으면 버린다', () => {
  const s = matchReducer({ match: null, error: null, notice: null }, { t: 'new', seed: 7 })
  const ready = { from: s.match!, view: matchReducer(s, { t: 'begin' }) }
  expect(matchReducer(s, { t: 'begin', ready })).toBe(ready.view)
  const changed = matchReducer(s, { t: 'cmd', cmd: { t: 'toggleLock' } })
  const begun = matchReducer(changed, { t: 'begin', ready })
  expect(begun.match).toMatchObject({ phase: 'battle' })
  expect(begun.match!.players[0].locked).toBe(!s.match!.players[0].locked)
})

test('판이 끝나면 순위와 마지막 팀을 남긴다', () => {
  // 유닛 하나로 버티면 곧 탈락한다. 탈락하면 유닛이 풀로 돌아간다.
  let s = start()
  while (!s.ended) {
    expect(s.match!.players[0].place).toBeNull()
    s = roundKind(s.match!.round) === 'item' ? matchReducer(s, { t: 'nextItemRound' }) : matchReducer(matchReducer(s, { t: 'begin' }), { t: 'finish' })
  }
  const me = s.match!.players[0]
  expect(me.units).toEqual([])
  expect(s.ended!.place).toBe(me.place)
  expect(s.ended!.team.length).toBeGreaterThan(0)
  expect(s.ended!.did).toBe(me.did)
  expect(s.ended!.did!.fought.length).toBeGreaterThan(0)
})

test('탈락하면 그때 전적에 한 번 남고, 판은 이어진다', () => {
  let s = matchReducer(skipTo(4), { t: 'begin' })
  const m = s.match!
  s = { ...s, match: { ...m, players: m.players.map((p) => (p.human ? { ...p, hp: 1 } : p)), fights: m.fights.map((f) => (f.a === 0 ? { ...f, result: { ...f.result, winner: 'b' as const } } : f)) } }
  const out = matchReducer(s, { t: 'finish' })
  expect(out).toMatchObject({ match: { phase: 'prep', round: 5 }, ended: { place: 8 } })
  let next = matchReducer(out, { t: 'begin' })
  expect(next.ended).toBeUndefined()
  next = matchReducer(next, { t: 'finish' })
  expect(next.ended).toBeUndefined()
  expect(next.match!.round).toBe(6)
})
