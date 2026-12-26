import { expect, test } from 'vitest'
import season from '../../tools/roster/season1.json'
import type { TypeId } from '../game/types'
import { CONFIG, cycle, roundKind } from './config'
import { faceAt } from '../board/sheets'
import { CREDITS } from './credits'
import { ITEM_NAMES, VITAMINS, VITAMIN_STATS, itemName } from './items'
import { SYNERGIES } from './synergies'
import { UNITS, WILDS, unitDef, wildTeam } from './units'

test('등장 확률은 레벨마다 합이 100이다', () => {
  expect(CONFIG.odds).toHaveLength(CONFIG.maxLevel)
  for (const row of CONFIG.odds) expect(row.reduce((a, b) => a + b)).toBe(100)
  expect(CONFIG.xpToNext).toHaveLength(CONFIG.maxLevel - 1)
})

test('라운드 순서는 야생 3번 뒤 대전 3, 아이템, 대전 2, 야생을 반복한다', () => {
  expect(Array.from({ length: 10 }, (_, i) => roundKind(i + 1))).toEqual([
    'wild', 'wild', 'wild', 'pvp', 'pvp', 'pvp', 'item', 'pvp', 'pvp', 'wild',
  ])
  expect(roundKind(17)).toBe('wild')
  expect([1, 3, 4, 10, 11, 18].map(cycle)).toEqual([0, 0, 1, 1, 2, 3])
})

test('시너지는 18종이고 단계가 기획과 같다', () => {
  const special: Partial<Record<TypeId, number[]>> = {
    water: [2, 4, 6, 8, 10],
    fire: [2, 4, 6, 8, 10],
    grass: [3, 5, 7, 10],
    dragon: [2, 3, 4, 5],
    fairy: [2, 3, 4, 5],
  }
  const entries = Object.entries(SYNERGIES)
  expect(entries).toHaveLength(18)
  for (const [type, s] of entries) {
    expect(s.tiers, type).toEqual(special[type as TypeId] ?? [2, 4, 6])
    expect(s.values, type).toHaveLength(s.tiers.length)
    expect(s.text, type).toHaveLength(s.tiers.length)
  }
})

test('시즌 1은 63계열이고 코스트별 수가 정한 대로다', () => {
  expect(new Set(UNITS.map((u) => u.id)).size).toBe(63)
  expect(UNITS.filter((u) => u.id.startsWith('tmp-'))).toEqual([])
  expect([1, 2, 3, 4, 5].map((c) => UNITS.filter((u) => u.cost === c).length)).toEqual([14, 14, 12, 13, 10])
  for (const u of UNITS) expect(new Set(u.types).size, u.id).toBe(u.types.length)
  expect(unitDef(UNITS[3].id)).toBe(UNITS[3])
  expect(() => unitDef('없음')).toThrow()
})

test('명단은 사용자가 정한 것과 이름, 타입, 코스트, 그림, 진화 순서가 같다', () => {
  const inGame = UNITS.map((u) => ({ cost: u.cost, types: u.types, forms: [...new Set(u.names.map((name, i) => `${name} ${u.dex[i]}`))] }))
  const chosen = season.map((l) => ({ cost: l.cost, types: l.types, forms: l.mons.map((m) => `${m.name} ${m.folder.replace('/', '-')}`) }))
  const sorted = (xs: { forms: string[] }[]) => xs.toSorted((a, b) => a.forms[0].localeCompare(b.forms[0]))
  expect(sorted(inGame)).toEqual(sorted(chosen))
})

test('모든 타입은 마지막 시너지 단계를 딱 채울 만큼 있다', () => {
  for (const [type, s] of Object.entries(SYNERGIES))
    expect(UNITS.filter((u) => u.types.includes(type as TypeId)).length, type).toBe(s.tiers.at(-1))
})

test('드래곤은 3코스트부터 나오고, 한 코스트에 같은 타입이 셋을 넘지 않는다', () => {
  for (const u of UNITS) if (u.types.includes('dragon')) expect(u.cost, u.id).toBeGreaterThanOrEqual(3)
  for (const type of Object.keys(SYNERGIES) as TypeId[])
    for (const cost of [1, 2, 3, 4, 5]) expect(UNITS.filter((u) => u.cost === cost && u.types.includes(type)).length, `${cost}코스트 ${type}`).toBeLessThanOrEqual(3)
})

test('별이 오르면 진화하고, 더 진화할 수 없으면 그대로다', () => {
  expect(unitDef('charizard').names).toEqual(['파이리', '리자드', '리자몽'])
  expect(unitDef('pelipper').names).toEqual(['갈모매', '패리퍼', '패리퍼'])
  expect(unitDef('lapras').names).toEqual(['라프라스', '라프라스', '라프라스'])
  for (const u of UNITS) for (const s of [1, 2]) expect(u.dex[s] === u.dex[s - 1], u.id).toBe(u.names[s] === u.names[s - 1])
})

test('모든 유닛에 그림 제작자와 이용 조건이 있다', () => {
  expect(CREDITS.map((c) => c.defId).sort()).toEqual([...UNITS, ...WILDS].map((u) => u.id).sort())
  for (const c of CREDITS) {
    expect(c.authors.length, c.defId).toBeGreaterThan(0)
    expect(c.license, c.defId).toBeTruthy()
    expect(c.source).toMatch(/^https:/)
  }
})

test('영양제는 7종이고 이름과 능력치가 있다', () => {
  expect(VITAMINS).toHaveLength(7)
  for (const v of VITAMINS) {
    expect(ITEM_NAMES[v]).toBeTruthy()
    expect(VITAMIN_STATS[v]).toBeGreaterThan(0)
  }
  expect(itemName('hp+atk')).toBe('맥스업+타우린')
})

test('야생 팀은 겹치지 않는 칸에 서고 점점 강해진다', () => {
  expect([1, 2, 3].map((r) => wildTeam(r).length)).toEqual([1, 2, 3])
  for (const round of [1, 2, 3, 9, 15, 21, 27, 63]) {
    const team = wildTeam(round)
    expect(team.length).toBeLessThanOrEqual(CONFIG.maxLevel)
    expect(new Set(team.map((u) => JSON.stringify(u.pos))).size).toBe(team.length)
  }
  expect(wildTeam(9).every((u) => u.star === 1)).toBe(true)
  expect(wildTeam(21).every((u) => u.star === 2)).toBe(true)
})

test('야생은 라운드마다 한 가지만 나오고, 시즌 1에 없는 포켓몬이다', () => {
  const season = new Set(UNITS.flatMap((u) => u.dex))
  const seen = [1, 10, 17, 24, 31, 38, 45, 52].map((round) => {
    const ids = new Set(wildTeam(round).map((u) => u.defId))
    expect(ids.size, `${round}`).toBe(1)
    return [...ids][0]
  })
  expect(new Set(seen).size).toBe(8)
  for (const u of WILDS) for (const dex of u.dex) expect(season.has(dex), u.names[0]).toBe(false)
  expect(wildTeam(59)).toEqual(wildTeam(52))
})

test('초상화가 있는 포켓몬은 모두 그림판에서 서로 다른 칸을 쓴다', () => {
  const spots = [...new Set([...UNITS, ...WILDS].flatMap((u) => u.dex))].map((dex) => faceAt(dex).join())
  expect(new Set(spots).size).toBe(spots.length)
  expect(faceAt('0001')).toEqual([0, 0])
})

test('초상화 제작자도 적는다', () => {
  const rattata = CREDITS.find((c) => c.defId === 'rattata')!
  expect(rattata.authors.length).toBeGreaterThan(1)
  expect(rattata.license).toContain('원작 게임 그림')
})

test('방어형은 같은 코스트의 근접 공격형보다, 근접 공격형은 원거리보다 단단하다', () => {
  for (const cost of [1, 2, 3, 4, 5]) {
    const of = (role: string) => UNITS.filter((u) => u.cost === cost && u.role === role).map((u) => u.stats)
    const [tank, fighter, ranged] = [of('tank'), of('fighter'), of('ranged')]
    for (const xs of [tank, fighter, ranged]) expect(xs.length, `${cost}코스트`).toBeGreaterThan(0)
    for (const [hard, soft] of [[tank, fighter], [fighter, ranged]])
      for (const key of ['hp', 'def', 'spDef'] as const)
        expect(Math.min(...hard.map((x) => x[key])), `${cost} ${key}`).toBeGreaterThan(Math.max(...soft.map((x) => x[key])))
  }
  expect(UNITS.every((u) => (u.role === 'ranged') === (u.stats.range > 1))).toBe(true)
})

test('기력을 빼고도, 같은 코스트에 능력치가 똑같은 포켓몬이 없다', () => {
  const seen = new Map<string, string>()
  for (const u of UNITS) {
    const key = JSON.stringify([u.cost, { ...u.stats, manaStart: 0, manaMax: 0 }])
    expect(seen.get(key), u.names[2]).toBeUndefined()
    seen.set(key, u.names[2])
  }
})

test('빠른 포켓몬은 자주, 느린 포켓몬은 세게 때리고, 초당 기본 피해는 같은 역할에서 1.6배 안이다', () => {
  const { stats: fast } = unitDef('swellow')
  const { stats: slow } = unitDef('centiskorch')
  expect(fast.atkSpeed).toBeGreaterThan(slow.atkSpeed)
  expect(fast.atk).toBeLessThan(slow.atk)
  for (const cost of [1, 2, 3, 4, 5])
    for (const role of ['tank', 'fighter', 'ranged']) {
      const dps = UNITS.filter((u) => u.cost === cost && u.role === role).map((u) => u.stats.atk * u.stats.atkSpeed)
      expect(Math.max(...dps) / Math.min(...dps), `${cost} ${role}`).toBeLessThan(1.6)
    }
})
