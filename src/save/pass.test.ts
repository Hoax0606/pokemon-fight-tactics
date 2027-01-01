import { expect, test } from 'vitest'
import { EVERY_WEEK, ONCE, PASS, WEEKLY, rewardAt } from '../data/pass'
import { SYNERGIES } from '../data/synergies'
import { UNITS } from '../data/units'
import { newTally } from '../game/tally'
import type { Tally, TypeId } from '../game/types'
import type { Done } from './career'
import { NO_PASS, type Pass, addPass, checkPass, daysLeft, gainOf, levelOf, onceRows, passXp, waiting, weeklyRows } from './pass'

const DAY = 86_400_000
const on = (week: number, day = 0) => PASS.opened + (week * 7 + day) * DAY
let n = 0
/** week 는 0부터 센 주 */
const game = (did: Partial<Tally> = {}, week = 0, place = 8): Done => ({ at: on(week) + ++n, place, team: [], did: { ...newTally(), ...did } })
const games = (count: number, week = 0) => Array.from({ length: count }, () => game({}, week))
const week = (p: Pass, id: string, at: number) => weeklyRows(p, at).find((r) => r.id === id)
const once = (p: Pass, id: string) => onceRows(p).find((r) => r.id === id)!

test('임무의 XP 합과 이름이 설계와 같다', () => {
  for (const set of WEEKLY) expect([EVERY_WEEK, ...set].reduce((sum, m) => sum + m.xp, 0)).toBe(4400)
  expect(WEEKLY).toHaveLength(4)
  expect(ONCE).toHaveLength(11)
  expect(ONCE.reduce((sum, m) => sum + m.xp, 0)).toBe(20000)
  const ids = [EVERY_WEEK, ...WEEKLY.flat(), ...ONCE].map((m) => m.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test('등수마다 XP를 받고, 기권한 판과 열기 전의 판은 세지 않는다', () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map((place) => addPass(NO_PASS, [game({}, 0, place)]).xp)).toEqual([300, 270, 240, 215, 185, 160, 130, 100])
  const { did: _, ...quit } = game()
  expect(addPass(NO_PASS, [quit])).toEqual(NO_PASS)
  expect(addPass(NO_PASS, [{ ...game({ orbs: 9 }), at: PASS.opened - 1 }])).toEqual(NO_PASS)
  expect(NO_PASS).toMatchObject({ xp: 0, counts: {}, units: [], types: [] })
})

test('주간 임무는 그 주까지 열린 만큼만 채워지고 미리 해 둘 수 없다', () => {
  let p = addPass(NO_PASS, games(5))
  expect(week(p, EVERY_WEEK.id, on(0))).toMatchObject({ done: 4, goal: 4, left: 0 })
  expect(week(p, EVERY_WEEK.id, on(1))).toMatchObject({ done: 0, goal: 4, left: 1 })
  expect(passXp(p)).toBe(5 * 100 + 2000)
  p = addPass(p, games(1, 1))
  expect(week(p, EVERY_WEEK.id, on(1))).toMatchObject({ done: 1, left: 1 })
})

test('아직 열리지 않은 묶음은 보이지도 채워지지도 않는다', () => {
  const p = addPass(NO_PASS, [game({ items: 12 })])
  expect(weeklyRows(p, on(0))).toHaveLength(5)
  expect(weeklyRows(p, on(1))).toHaveLength(9)
  expect(weeklyRows(p, on(3))).toHaveLength(17)
  expect(weeklyRows(p, on(40))).toHaveLength(17)
  expect(week(p, 'items', on(1))).toMatchObject({ done: 0, left: 1 })
  expect(weeklyRows(NO_PASS, PASS.opened - 1)).toEqual([])
})

test('늦게 시작해도 지난 임무가 남아 있고, 다시 나온 임무는 더해진다', () => {
  expect(week(NO_PASS, 'orbs', on(4))).toMatchObject({ done: 0, goal: 100, left: 2 })
  const half = addPass(NO_PASS, [game({ orbs: 150 }, 4)])
  expect(week(half, 'orbs', on(4))).toMatchObject({ done: 50, goal: 100, left: 1 })
  const full = addPass(half, [game({ orbs: 150 }, 4)])
  expect(week(full, 'orbs', on(4))).toMatchObject({ done: 100, left: 0 })
  expect(passXp(full)).toBe(200 + 800)
})

test('두 타입을 함께 켜고 이긴 전투는 한 번이다', () => {
  const wonWith: TypeId[][] = [['fire', 'water'], ['ice'], [], ['grass']]
  const p = addPass(NO_PASS, [game({ wonWith })])
  expect(week(p, 'starters', on(0))).toMatchObject({ done: 2, goal: 5 })
  expect(week(p, 'wins', on(0))).toMatchObject({ done: 4, goal: 50 })
})

test('컴퓨터의 시계를 뒤로 돌려도 줄지 않는다', () => {
  const p = addPass(NO_PASS, games(4, 1).concat(games(4, 1)))
  expect(p.counts[EVERY_WEEK.id]).toBe(8)
  const back = addPass(p, games(1, 0))
  expect(back.counts[EVERY_WEEK.id]).toBe(8)
  expect(passXp(back)).toBe(passXp(p) + 100)
  expect(week(back, EVERY_WEEK.id, on(0))).toMatchObject({ done: 4, left: 0 })
})

test('한 번 임무는 한 번만 준다', () => {
  let p = addPass(NO_PASS, [game({ top: true, star3c5: 1, streak: 8, spread: 8, low: true, goldOrbs: 9 }, 0, 4)])
  for (const id of ['top', 'star3c5', 'streak8', 'spread8', 'comeback', 'goldOrbs']) expect(once(p, id)).toMatchObject({ left: 0 })
  const before = passXp(p)
  p = addPass(p, [game({ top: true, star3c5: 2, streak: 9, goldOrbs: 9 }, 0, 8)])
  expect(passXp(p)).toBe(before + 100)
  // 5위로 끝나면 낮은 체력이었어도 아니다.
  expect(once(addPass(NO_PASS, [game({ low: true }, 0, 5)]), 'comeback')).toMatchObject({ done: 0, left: 1 })
  expect(once(addPass(NO_PASS, [game({ streak: 7, spread: 7 })]), 'streak8').done).toBe(0)
})

test('포켓몬과 타입은 여러 판에 걸쳐 모은다', () => {
  const ids = UNITS.map((u) => u.id)
  const types = Object.keys(SYNERGIES) as TypeId[]
  let p = addPass(NO_PASS, [game({ fought: ids.slice(0, 40), types: types.slice(0, 10) })])
  expect(once(p, 'units')).toMatchObject({ done: 40, goal: 63, left: 1 })
  p = addPass(p, [game({ fought: ids.slice(30), types })])
  expect(once(p, 'units')).toMatchObject({ done: 63, left: 0 })
  expect(once(p, 'types')).toMatchObject({ done: 18, goal: 18, left: 0 })
  expect(passXp(p)).toBe(200 + 1500 + 1000)
})

test('새 임무까지 남은 날을 센다', () => {
  expect([on(0), on(0) + 1, on(0, 6), on(1) - 1, on(1)].map(daysLeft)).toEqual([7, 7, 1, 1, 7])
})

test('1,000 XP마다 한 단계이고 60단계 뒤로는 보너스를 센다', () => {
  expect(levelOf(0)).toEqual({ level: 0, into: 0, extra: 0 })
  expect(levelOf(999)).toEqual({ level: 0, into: 999, extra: 0 })
  expect(levelOf(1000)).toEqual({ level: 1, into: 0, extra: 0 })
  expect(levelOf(60_000)).toEqual({ level: 60, into: 0, extra: 0 })
  expect(levelOf(62_500)).toEqual({ level: 60, into: 500, extra: 2 })
})

test('단계마다 보상의 종류가 있다', () => {
  const all = Array.from({ length: PASS.levels }, (_, i) => rewardAt(i + 1))
  expect(all.slice(0, 10)).toEqual(['scale', 'face:raichu-2', 'dust', 'scale', 'title:sprout', 'dust', 'face:sylveon-1', 'scale', 'dust', 'shiny:charizard'])
  expect([15, 20, 25, 30, 40, 50, 55, 60].map(rewardAt)).toEqual(['statue:sylveon-1', 'trainer:stargazer', 'title:streak', 'shiny:blastoise', 'map:starfest', 'shiny:venusaur', 'statue:dragonite-1', 'shiny:mimikyu'])
  expect([61, 62, 200].map(rewardAt)).toEqual(['scale', 'scale', 'scale'])
  const count = (r: string) => all.filter((x) => x.split(':')[0] === r).length
  expect(['scale', 'dust', 'face', 'title', 'statue', 'trainer', 'map', 'shiny'].map(count)).toEqual([18, 18, 12, 3, 3, 1, 1, 4])
  expect(new Set(all).size).toBe(2 + 24)
})

test('이번 판으로 얻은 것을 알려준다', () => {
  const before = addPass(NO_PASS, games(3))
  const after = addPass(before, [game({ star3: 1 }, 0, 1)])
  expect(gainOf(before, after)).toEqual({ xp: 300 + 2000 + 600, missions: [{ text: EVERY_WEEK.text, xp: 2000 }, { text: WEEKLY[0].find((m) => m.id === 'star3')!.text, xp: 600 }], from: 0, to: 3 })
  expect(gainOf(after, after)).toEqual({ xp: 0, missions: [], from: 3, to: 3 })
})

test('망가진 저장은 버리고, 모르는 포켓몬과 임무는 뺀다', () => {
  for (const bad of [null, 'x', 3, [], {}, { season: 99, xp: 500 }, { season: 1, xp: -1, counts: 'x', units: 3 }]) expect(checkPass(bad)).toEqual(NO_PASS)
  const { got: _, ...old } = { ...NO_PASS, xp: 5000 }
  expect(checkPass(old).got).toBe(0)
  for (const got of [-1, 1.5, '3', null]) expect(checkPass({ ...NO_PASS, got }).got).toBe(0)
  expect(checkPass({ ...NO_PASS, xp: 5000, got: 3 }).got).toBe(3)
  expect(checkPass({ ...NO_PASS, types: [['fire'], ['fire']] }).types).toEqual([])
  const good = addPass(NO_PASS, [game({ orbs: 3, fought: [UNITS[0].id], types: ['fire'] })])
  expect(checkPass(JSON.parse(JSON.stringify(good)))).toEqual(good)
  expect(checkPass({ ...good, counts: { ...good.counts, 없음: 5, wins: -2 }, units: [UNITS[0].id, '없음', UNITS[0].id], types: ['fire', 'x'] })).toEqual(good)
})

test('지난주에 한 판이 늦게 와도 그 뒤에 열린 목표에 센다', () => {
  const late = games(4, 0)
  const p = addPass(addPass(NO_PASS, games(4, 1)), late, on(1))
  expect(p.counts[EVERY_WEEK.id]).toBe(8)
  expect(passXp(p)).toBe(800 + 2 * EVERY_WEEK.xp)
  // 아직 열리지 않은 목표까지 세지는 않는다.
  expect(addPass(p, games(3, 0), on(1)).counts[EVERY_WEEK.id]).toBe(8)
})

test('오른 단계에서 받은 단계를 뺀 만큼 받을 수 있고, 60단계 뒤도 이어 센다', () => {
  const at = (xp: number, got: number) => waiting({ ...NO_PASS, xp, got })
  expect([at(0, 0), at(999, 0), at(3500, 0), at(3500, 2), at(3500, 3), at(62_000, 60), at(62_000, 0)]).toEqual([0, 0, 3, 1, 0, 2, 62])
  // 다른 컴퓨터에서 더 받은 것을 읽은 경우
  expect(at(3000, 5)).toBe(0)
})

test('터무니없이 큰 값은 읽지 않는다', () => {
  expect(checkPass({ ...NO_PASS, xp: 9000, got: 5e9 }).got).toBe(0)
  expect(checkPass({ ...NO_PASS, xp: 1e300 })).toEqual(NO_PASS)
})
