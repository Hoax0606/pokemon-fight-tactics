import { GOODS } from '../data/shop'
import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { UNITS } from '../data/units'
import { newTally } from '../game/tally'
import { EVERY_WEEK, ONCE, PASS, WEEKLY } from '../data/pass'
import { SYNERGIES } from '../data/synergies'
import { startMatch } from '../session'
import type { Unit } from '../game/types'
import { type Done, type Game, KEPT, NO_CAREER, addGames, checkCareer, checkDone, gameOf, givenUp, totals } from './career'

const game = (at: number, place = 1): Game => ({ at, place, team: [[UNITS[0].id, 2]] })

test('순위를 더하고 최근 20판을 새것부터 남긴다. 한꺼번에 더한 나머지는 시각만 남았다가 다음 판에 지워진다', () => {
  const c = addGames(NO_CAREER, Array.from({ length: 25 }, (_, i) => game(i + 1, (i % 8) + 1)))
  expect(c.places).toEqual([4, 3, 3, 3, 3, 3, 3, 3])
  expect(c.recent.map((g) => g.at)).toEqual(Array.from({ length: 25 }, (_, i) => 25 - i))
  expect(addGames(c, [game(26, 1)]).recent.map((g) => g.at)).toEqual(Array.from({ length: KEPT }, (_, i) => 26 - i))
  expect(NO_CAREER.recent).toEqual([])
})

test('같은 판을 두 번 더하지 않는다', () => {
  const c = addGames(NO_CAREER, [game(1, 3)])
  expect(addGames(c, [game(1, 3), game(2, 1)]).places).toEqual([1, 0, 1, 0, 0, 0, 0, 0])
})

test('한 일은 보낼 때까지만 지니고 최근 판에는 남기지 않는다', () => {
  const done: Done = { ...game(1), did: { ...newTally(), orbs: 3 } }
  expect(addGames(NO_CAREER, [done]).recent).toEqual([game(1)])
  expect(checkDone(JSON.parse(JSON.stringify([done, game(2)])))).toEqual([done, game(2)])
  expect(checkDone([{ ...done, did: 'x' }, { at: 1 }])).toEqual([{ ...game(1), did: newTally() }])
  expect(givenUp(startMatch(7))).not.toHaveProperty('did')
})

test('판 수, 평균 순위, 1위, 4위 안 비율을 센다', () => {
  expect(totals(addGames(NO_CAREER, [game(1, 1), game(2, 4), game(3, 8), game(4, 5)]))).toEqual({ games: 4, average: 4.5, wins: 1, top4: 0.5 })
  expect(totals(NO_CAREER).games).toBe(0)
})

test('망가진 기록은 버리고, 없어진 포켓몬은 팀에서만 뺀다', () => {
  for (const bad of [null, 'x', {}, { places: [1], recent: 'x' }, { places: Array(8).fill(-1), recent: [null, { at: 1, place: 9, team: [] }, { at: 'a', place: 1, team: [] }, { at: 1, place: 1 }] }])
    expect(checkCareer(bad)).toEqual(NO_CAREER)
  const good = addGames(NO_CAREER, [game(1)])
  expect(checkCareer(JSON.parse(JSON.stringify(good)))).toEqual(good)
  expect(checkCareer({ ...good, recent: [{ ...game(1), team: [['없음', 1], [UNITS[0].id, 4], null, [UNITS[0].id, 2]] }] }).recent).toEqual([game(1)])
})

test('마지막 팀은 보드의 유닛이고 비싼 것과 별이 높은 것이 앞이다', () => {
  const [cheap, dear] = [UNITS.find((u) => u.cost === 1)!.id, UNITS.find((u) => u.cost === 5)!.id]
  const unit = (uid: number, defId: string, star: 1 | 2, zone: 'board' | 'bench'): Unit =>
    ({ uid, defId, star, items: [], pos: zone === 'board' ? { zone, row: 0, col: uid } : { zone, slot: uid } })
  expect(gameOf([unit(1, cheap, 1, 'board'), unit(2, cheap, 2, 'board'), unit(3, dear, 1, 'board'), unit(4, dear, 2, 'bench')], 2))
    .toEqual({ place: 2, team: [[dear, 1], [cheap, 2], [cheap, 1]] })
})

test('기권하면 그때 남은 사람 가운데 꼴찌다', () => {
  const s = startMatch(7)
  expect(givenUp(s).place).toBe(8)
  expect(givenUp({ ...s, players: s.players.map((p) => (p.id > 5 ? { ...p, place: p.id + 1 } : p)) }).place).toBe(6)
})

test('가득 찬 기록과 팀 셋과 패스와 모두 산 상점이 계정 한 칸(16KB)에 들어간다', () => {
  const long = [...UNITS].sort((a, b) => b.id.length - a.id.length).slice(0, CONFIG.maxLevel).map((u) => u.id)
  const career = addGames({ ...NO_CAREER, places: Array(8).fill(9999) }, Array.from({ length: KEPT }, (_, i) => ({ at: 1.8e12 + i, place: 8, team: long.map((id): [string, 3] => [id, 3]) })))
  const counts = Object.fromEntries([EVERY_WEEK, ...WEEKLY.flat(), ...ONCE].map((m) => [m.id, 9999]))
  const pass = { season: PASS.season, xp: 999_999, counts, units: UNITS.map((u) => u.id), types: Object.keys(SYNERGIES), got: 999 }
  // 데이터베이스는 쉼표와 쌍점 뒤에 빈칸을 하나씩 넣어 잰다.
  const owned = Object.fromEntries([...GOODS.map((g) => g.id), ...UNITS.map((u) => `shiny:${u.id}`)].map((id) => [id, [500, 'dust']]))
  const wear = { trainer: 'beachcomber', map: 'stadium', shinies: UNITS.map((u) => u.id) }
  const text = JSON.stringify({ career, plans: { active: 2, teams: [long, long, long] }, pass, shop: { dust: 9_999_999, owned }, wear, rev: 'abcdefghijkl' }).replace(/[,:]/g, '$& ')
  expect(new TextEncoder().encode(text).length).toBeLessThan(16384 - 2000)
})
