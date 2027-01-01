import { expect, test } from 'vitest'
import { GOODS } from '../data/shop'
import { MAPS } from '../board/maps'
import { STARTERS, TRAINERS } from '../data/trainers'
import { newTally } from '../game/tally'
import { NO_SHOP, NO_WEAR, type Shop, addDust, balance, buy, checkShop, checkWear, uses, wearing, worn } from './shop'

const game = (place: number) => ({ at: place, place, team: [], did: newTally() })
const rich = (dust: number, owned: Shop['owned'] = {}): Shop => ({ dust, owned })

test('등수마다 받는 별의모래가 다르고, 기권한 판은 받지 않는다', () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map((p) => addDust(NO_SHOP, [game(p)]).dust)).toEqual([100, 80, 70, 60, 50, 40, 30, 20])
  expect(addDust(NO_SHOP, [{ at: 1, place: 8, team: [] }])).toEqual(NO_SHOP)
  expect(addDust(rich(10), [game(1), game(3)]).dust).toBe(180)
})

test('잔액은 받은 것에서 별의모래로 산 값만 뺀다', () => {
  expect(balance(rich(900, { 'trainer:florist': [500, 'dust'], 'shiny:x': [100, 1] }))).toBe(400)
  // 두 곳에서 함께 산 경우
  expect(balance(rich(100, { 'trainer:florist': [500, 'dust'] }))).toBe(0)
})

test('사면 값만큼 줄고, 모자라거나 이미 가졌거나 없는 물건은 사지 못한다', () => {
  const after = buy(rich(600), 'trainer:florist')!
  expect(after).toEqual(rich(600, { 'trainer:florist': [500, 'dust'] }))
  expect(balance(after)).toBe(100)
  expect(buy(rich(499), 'trainer:florist')).toBeNull()
  expect(buy(rich(9999, { 'trainer:florist': [500, 'dust'] }), 'trainer:florist')).toBeNull()
  for (const id of ['trainer:boy', 'map:road', 'toString', '']) expect(buy(rich(9999), id), id).toBeNull()
})

test('망가진 저장값은 처음부터이고, 모르는 물건과 칸은 남긴다', () => {
  for (const bad of [null, 'x', 7, [], { dust: -1, owned: [] }, { dust: 1.5 }, { dust: '9', owned: 'x' }]) expect(checkShop(bad)).toEqual(NO_SHOP)
  const kept = { dust: 50, owned: { 'hat:later': [70, 'dust'], 'shiny:x': [100, 2] }, later: 1 }
  expect(checkShop(kept)).toEqual(kept)
  expect(checkShop({ dust: 50, owned: { a: [-5, 'dust'], b: 'x', c: [1, 'gold'], d: [5, 'dust'] } })).toEqual(rich(50, { d: [5, 'dust'] }))
})

test('파는 것은 기본 둘을 뺀 트레이너 일곱이다', () => {
  expect(GOODS.filter((g) => g.kind === 'trainer').map((g) => g.id)).toEqual(TRAINERS.filter((t) => !STARTERS.includes(t.id)).map((t) => `trainer:${t.id}`))
  expect(new Set(GOODS.map((g) => g.id)).size).toBe(GOODS.length)
  for (const g of GOODS) if (g.kind === 'map') expect(Object.keys(MAPS)).toContain(g.id.slice(4))
})

test('가지지 않은 것을 쓴다고 적혀 있으면 기본으로 보인다', () => {
  const wear = { trainer: 'florist', map: 'sea', shinies: ['x', 'y'] }
  expect(worn(NO_SHOP, wear, 'girl')).toEqual({ trainer: 'girl', map: 'road', shinies: [] })
  expect(worn(rich(0, { 'trainer:florist': [500, 'dust'], 'map:sea': [800, 'dust'], 'shiny:y': [0, 1] }), wear, 'girl')).toEqual({ trainer: 'florist', map: 'sea', shinies: ['y'] })
  expect(worn(rich(0, { 'trainer:hat': [5, 'dust'] }), { ...NO_WEAR, trainer: 'hat' }, 'boy').trainer).toBe('boy')
  expect(worn(NO_SHOP, NO_WEAR, null).trainer).toBe('boy')
})

test('쓰는 것의 저장값이 망가졌으면 그 칸만 기본이고, 모르는 이름은 남긴다', () => {
  for (const bad of [null, 'x', 3, { trainer: 1, map: [], shinies: 'x' }]) expect(checkWear(bad)).toEqual(NO_WEAR)
  expect(checkWear({ trainer: 'later', map: 'sea', shinies: ['a', 'a', 3] })).toEqual({ trainer: 'later', map: 'sea', shinies: ['a'] })
})

test('이로치는 여럿을 켜고 끄며, 트레이너와 맵은 하나만 쓴다', () => {
  const both = wearing(wearing(NO_WEAR, 'shiny', 'palkia'), 'shiny', 'jynx')
  expect(both.shinies).toEqual(['palkia', 'jynx'])
  expect(wearing(both, 'shiny', 'palkia')).toEqual({ ...NO_WEAR, shinies: ['jynx'] })
  expect(wearing(wearing(both, 'map', 'sea'), 'trainer', 'florist')).toEqual({ trainer: 'florist', map: 'sea', shinies: ['palkia', 'jynx'] })
  const now = worn(rich(0, { 'shiny:jynx': [250, 'dust'] }), both, 'girl')
  expect([uses(now, 'shiny', 'jynx'), uses(now, 'shiny', 'palkia'), uses(now, 'trainer', 'girl'), uses(now, 'map', 'sea')]).toEqual([true, false, true, false])
})

test('패스에서만 주는 이로치는 팔지 않는다', () => {
  for (const id of ['mimikyu', 'charizard', 'blastoise', 'venusaur']) expect(buy(rich(9999), `shiny:${id}`)).toBeNull()
  expect(balance(buy(rich(1000), 'shiny:dragonite')!)).toBe(750)
})

test('이로치는 진화 전 모습의 이름으로 판다', () => {
  expect(GOODS.filter((g) => g.kind === 'shiny').map((g) => g.name)).toEqual(['미뇽', '펄기아', '에레키드', '릴링', '이어롤', '뽀뽀라', '냐오불', '야도뇽', '판짱'])
})
