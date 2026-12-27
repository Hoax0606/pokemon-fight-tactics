import { expect, test } from 'vitest'
import { PERSONALITIES } from './ai/personalities'
import { CONFIG, prepSeconds, roundKind } from './data/config'
import { createMatch } from './game/match'
import { newPool } from './game/shop'
import type { MatchState } from './game/types'
import { copies } from './game/units'
import { playAiTurns, proceed, startMatch } from './session'

const EIGHT = [...PERSONALITIES.map((p) => p.name), PERSONALITIES[0].name]

function playOut(seed: number) {
  // 자리 순서가 결과에 섞이지 않게 시드마다 성격을 돌려 앉힌다.
  const names = EIGHT.map((_, i) => EIGHT[(i + seed) % 8])
  let s = playAiTurns(createMatch(seed, names))
  let seconds = 0
  while (s.phase !== 'over' && s.round <= 60) {
    if (s.phase === 'prep' && roundKind(s.round) !== 'item') seconds += prepSeconds(s.round)
    if (s.phase === 'prep' && s.round > 3)
      for (const p of s.players)
        if (p.place === null) expect(p.units.some((u) => u.pos.zone === 'board'), `${seed}/${s.round}`).toBe(true)
    s = proceed(s)
    const ticks = s.fights.map((f) => f.result.ticks)
    if (ticks.length) seconds += ticks.reduce((a, b) => a + b) / ticks.length / CONFIG.tickRate
  }
  return { s, minutes: seconds / 60 }
}
const games = Array.from({ length: 20 }, (_, i) => playOut(i))
const stock = (s: MatchState) => {
  const sum = { ...s.pool }
  for (const p of s.players) {
    for (const id of p.shop) if (id) sum[id]++
    for (const u of p.units) sum[u.defId] += copies(u)
  }
  return sum
}

test('AI 8명의 판은 항상 우승자 한 명으로 끝나고 유닛 수가 맞는다', () => {
  for (const { s } of games) {
    expect(s.phase).toBe('over')
    expect(s.players.map((p) => p.place).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(stock(s)).toEqual(newPool())
  }
})

test('같은 시드는 같은 판이 된다', () => {
  expect(playOut(3).s).toEqual(games[3].s)
})

test('한 성격이 1위를 독차지하지 않는다', () => {
  const wins = new Map<string, number>()
  for (const { s } of games) {
    const name = s.players.find((p) => p.place === 1)!.ai!
    wins.set(name, (wins.get(name) ?? 0) + 1)
  }
  expect(Math.max(...wins.values())).toBeLessThanOrEqual(12)
})

test('평균 판 길이는 30~40분이다', () => {
  const minutes = games.reduce((sum, g) => sum + g.minutes, 0) / games.length
  expect(minutes).toBeGreaterThan(30)
  expect(minutes).toBeLessThan(40)
})

test('새 판에서 AI는 먼저 움직이고 사람은 그대로다', () => {
  const s = startMatch(5)
  expect(s.players[0]).toEqual(createMatch(5, PERSONALITIES.map((p) => p.name)).players[0])
  expect(s.players.slice(1).every((p) => p.units.length > 0)).toBe(true)
  expect(s.phase).toBe('prep')
})
