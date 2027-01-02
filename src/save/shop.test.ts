import { expect, test } from 'vitest'
import { GOODS } from '../data/shop'
import { MAPS } from '../board/maps'
import { SEASON_TRAINERS, STARTERS, TRAINERS } from '../data/trainers'
import { newTally } from '../game/tally'
import { PASS, rewardAt } from '../data/pass'
import { NO_PASS } from './pass'
import { NO_SHOP, NO_WEAR, type Shop, addDust, balance, buy, checkShop, checkWear, claim, scales, uses, wearing, worn } from './shop'

const game = (place: number) => ({ at: place, place, team: [], did: newTally() })
const rich = (dust: number, owned: Shop['owned'] = {}): Shop => ({ dust, owned })

test('등수마다 받는 별의모래가 다르고, 기권한 판은 받지 않는다', () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map((p) => addDust(NO_SHOP, [game(p)]).dust)).toEqual([100, 80, 70, 60, 50, 40, 30, 20])
  expect(addDust(NO_SHOP, [{ at: 1, place: 8, team: [] }])).toEqual(NO_SHOP)
  expect(addDust(rich(10), [game(1), game(3)]).dust).toBe(180)
})

test('잔액은 받은 것에서 별의모래로 산 값만 뺀다', () => {
  expect(balance(rich(900, { 'trainer:florist': [500, 'dust'], 'shiny:x': [100, 1] }), NO_PASS)).toBe(400)
  // 두 곳에서 함께 산 경우
  expect(balance(rich(100, { 'trainer:florist': [500, 'dust'] }), NO_PASS)).toBe(0)
})

test('사면 값만큼 줄고, 모자라거나 이미 가졌거나 없는 물건은 사지 못한다', () => {
  const after = buy(rich(600), NO_PASS, 'trainer:florist')!
  expect(after).toEqual(rich(600, { 'trainer:florist': [500, 'dust'] }))
  expect(balance(after, NO_PASS)).toBe(100)
  expect(buy(rich(499), NO_PASS, 'trainer:florist')).toBeNull()
  expect(buy(rich(9999, { 'trainer:florist': [500, 'dust'] }), NO_PASS, 'trainer:florist')).toBeNull()
  for (const id of ['trainer:boy', 'map:road', 'toString', '']) expect(buy(rich(9999), NO_PASS, id), id).toBeNull()
})

test('망가진 저장값은 처음부터이고, 모르는 물건과 칸은 남긴다', () => {
  for (const bad of [null, 'x', 7, [], { dust: -1, owned: [] }, { dust: 1.5 }, { dust: '9', owned: 'x' }]) expect(checkShop(bad)).toEqual(NO_SHOP)
  const kept = { dust: 50, owned: { 'hat:later': [70, 'dust'], 'shiny:x': [100, 2] }, later: 1 }
  expect(checkShop(kept)).toEqual(kept)
  expect(checkShop({ dust: 50, owned: { a: [-5, 'dust'], b: 'x', c: [1, 'gold'], d: [5, 'dust'] } })).toEqual(rich(50, { d: [5, 'dust'] }))
})

test('파는 것은 기본 둘을 뺀 트레이너 일곱이다', () => {
  expect(GOODS.filter((g) => g.kind === 'trainer' && g.pay === 'scale').map((g) => [g.id, g.price])).toEqual([['trainer:red', 100]])
  expect(GOODS.filter((g) => g.kind === 'trainer' && g.pay === 'dust').map((g) => g.id)).toEqual(TRAINERS.filter((t) => ![...STARTERS, ...SEASON_TRAINERS].includes(t.id)).map((t) => `trainer:${t.id}`))
  expect(new Set(GOODS.map((g) => g.id)).size).toBe(GOODS.length)
  for (const g of GOODS) if (g.kind === 'map' && g.pay === 'dust') expect(Object.keys(MAPS)).toContain(g.id.slice(4))
})

test('가지지 않은 것을 쓴다고 적혀 있으면 기본으로 보인다', () => {
  const wear = { ...NO_WEAR, trainer: 'florist', map: 'sea', shinies: ['x', 'y'] }
  const plain = { face: null, title: null, statue: null }
  expect(worn(NO_SHOP, wear, 'girl')).toEqual({ trainer: 'girl', map: 'road', shinies: [], ...plain })
  expect(worn(rich(0, { 'trainer:florist': [500, 'dust'], 'map:sea': [800, 'dust'], 'shiny:y': [0, 1] }), wear, 'girl')).toEqual({ trainer: 'florist', map: 'sea', shinies: ['y'], ...plain })
  expect(worn(rich(0, { 'trainer:hat': [5, 'dust'] }), { ...NO_WEAR, trainer: 'hat' }, 'boy').trainer).toBe('boy')
  expect(worn(NO_SHOP, NO_WEAR, null).trainer).toBe('boy')
})

test('쓰는 것의 저장값이 망가졌으면 그 칸만 기본이고, 모르는 이름은 남긴다', () => {
  for (const bad of [null, 'x', 3, { trainer: 1, map: [], shinies: 'x' }]) expect(checkWear(bad)).toEqual(NO_WEAR)
  expect(checkWear({ trainer: 'later', map: 'sea', shinies: ['a', 'a', 3], face: 'raichu-2', title: 3 })).toEqual({ ...NO_WEAR, trainer: 'later', map: 'sea', shinies: ['a'], face: 'raichu-2' })
})

test('이로치는 여럿을 켜고 끄며, 트레이너와 맵은 하나만 쓴다', () => {
  const both = wearing(wearing(NO_WEAR, 'shiny', 'palkia'), 'shiny', 'jynx')
  expect(both.shinies).toEqual(['palkia', 'jynx'])
  expect(wearing(both, 'shiny', 'palkia')).toEqual({ ...NO_WEAR, shinies: ['jynx'] })
  expect(wearing(wearing(both, 'map', 'sea'), 'trainer', 'florist')).toEqual({ ...NO_WEAR, trainer: 'florist', map: 'sea', shinies: ['palkia', 'jynx'] })
  const now = worn(rich(0, { 'shiny:jynx': [250, 'dust'] }), both, 'girl')
  expect([uses(now, 'shiny', 'jynx'), uses(now, 'shiny', 'palkia'), uses(now, 'trainer', 'girl'), uses(now, 'map', 'sea')]).toEqual([true, false, true, false])
})

test('패스에서만 주는 이로치는 팔지 않는다', () => {
  for (const id of ['mimikyu', 'charizard', 'blastoise', 'venusaur']) expect(buy(rich(9999), NO_PASS, `shiny:${id}`)).toBeNull()
  expect(balance(buy(rich(1000), NO_PASS, 'shiny:dragonite')!, NO_PASS)).toBe(750)
})

test('이로치는 진화 전 모습의 이름으로 판다', () => {
  expect(GOODS.filter((g) => g.kind === 'shiny' && g.pay === 'dust').map((g) => g.name)).toEqual(['미뇽', '펄기아', '에레키드', '릴링', '이어롤', '뽀뽀라', '냐오불', '야도뇽', '판짱'])
})

const reached = (levels: number, got = 0) => ({ ...NO_PASS, xp: levels * PASS.levelXp, got })

test('60단계까지 받으면 하트비늘 360, 별의모래 540, 물건 24개다', () => {
  const now = claim(rich(10), reached(60))!
  expect(now.pass.got).toBe(60)
  expect(Object.keys(now.shop.owned)).toHaveLength(24)
  expect(Object.values(now.shop.owned).every(([price, paid]) => price === 0 && paid === PASS.season)).toBe(true)
  expect([scales(now.shop, now.pass), balance(now.shop, now.pass)]).toEqual([360, 550])
  // 받은 별의모래는 판으로 받은 것에 더하지 않는다. 두 곳에서 받아도 늘지 않게 계산만 한다.
  expect(now.shop.dust).toBe(10)
  expect(claim(now.shop, now.pass)).toBeNull()
  const more = claim(now.shop, { ...now.pass, xp: 62_000 })!
  expect([more.pass.got, scales(more.shop, more.pass), Object.keys(more.shop.owned).length]).toEqual([62, 400, 24])
})

test('받은 데의 다음부터 받고, 받기 전에는 재화가 늘지 않는다', () => {
  expect([scales(NO_SHOP, reached(9)), balance(NO_SHOP, reached(9))]).toEqual([0, 0])
  expect(claim(NO_SHOP, reached(0))).toBeNull()
  const now = claim(NO_SHOP, reached(9, 5))!
  expect(Object.keys(now.shop.owned)).toEqual(['face:sylveon-1'])
  // 1, 4, 8단계와 3, 6, 9단계
  expect([scales(now.shop, now.pass), balance(now.shop, now.pass)]).toEqual([60, 90])
})

test('패스에서 받을 것을 이미 샀으면 낸 값이 남는다', () => {
  const now = claim(rich(300, { 'shiny:charizard': [250, 'dust'] }), reached(10))!
  expect(now.shop.owned['shiny:charizard']).toEqual([250, 'dust'])
  expect(balance(now.shop, now.pass)).toBe(300 + 90 - 250)
})

test('하트비늘과 별의모래는 서로 섞이지 않는다', () => {
  const { shop, pass } = claim(rich(1000), reached(60))!
  const icon = buy(shop, pass, 'face:mimikyu-1')!
  expect(icon.owned['face:mimikyu-1']).toEqual([20, PASS.season])
  expect([scales(icon, pass), balance(icon, pass)]).toEqual([340, 1540])
  const doll = buy(icon, pass, 'shiny:dragonite')!
  expect([scales(doll, pass), balance(doll, pass)]).toEqual([340, 1290])
  // 다른 시즌에 하트비늘로 산 것은 이번 하트비늘을 줄이지 않는다.
  expect(scales({ ...shop, owned: { 'face:x-1': [300, PASS.season + 1] } }, pass)).toBe(360)
  expect(buy(rich(9999), NO_PASS, 'face:mimikyu-1')).toBeNull()
})

test('패스 상점에서 파는 것은 열다섯 가지이고 모두 사면 730이다', () => {
  const sold = GOODS.filter((g) => g.pay === 'scale')
  expect(['face', 'title', 'statue', 'shiny'].map((k) => sold.filter((g) => g.kind === k).length)).toEqual([6, 3, 2, 3])
  expect(sold.reduce((sum, g) => sum + g.price, 0)).toBe(730)
})

test('패스에서 받는 것은 모두 이름이 있고 살 수 없다', () => {
  const gifts = Array.from({ length: PASS.levels }, (_, i) => rewardAt(i + 1)).filter((r) => r.includes(':'))
  expect(GOODS.filter((g) => g.pay === 'gift').map((g) => g.id)).toEqual(gifts)
  for (const id of gifts) {
    expect(GOODS.find((g) => g.id === id)!.name, id).toBeTruthy()
    expect(buy(rich(9999), reached(60, 60), id), id).toBeNull()
  }
})

test('프로필 아이콘, 칭호, 조각상은 가진 것 하나만 쓰고, 처음 모습으로 돌아갈 수 있다', () => {
  const shop = rich(0, { 'face:raichu-2': [0, 1], 'statue:later-9': [0, 1] })
  const wear = wearing(wearing(wearing(NO_WEAR, 'face', 'raichu-2'), 'title', 'sprout'), 'statue', 'later-9')
  const now = worn(shop, wear, 'boy')
  // 가지지 않은 칭호와, 이 버전이 모르는 조각상은 처음 모습이다.
  expect(now).toMatchObject({ face: 'raichu-2', title: null, statue: null })
  expect([uses(now, 'face', 'raichu-2'), uses(now, 'title', 'sprout'), uses(now, 'title', '')]).toEqual([true, false, true])
  expect(worn(shop, wearing(wear, 'face', null), 'boy').face).toBeNull()
})
