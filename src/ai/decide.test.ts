import { expect, test } from 'vitest'
import { CONFIG } from '../data/config'
import { UNITS, unitDef } from '../data/units'
import { apply, createMatch } from '../game/match'
import { Rng } from '../game/rng'
import type { MatchState, Player, Unit } from '../game/types'
import { decide, viewOf } from './decide'
import { PERSONALITIES } from './personalities'

const NAMES = PERSONALITIES.map((p) => p.name)
const bench = (uid: number, slot: number, defId: string, star: Unit['star'] = 1): Unit => ({
  uid, defId, star, items: [], pos: { zone: 'bench', slot },
})
const make = (patch: Partial<Player>): MatchState => {
  const s = createMatch(1, NAMES)
  return { ...s, players: s.players.map((p) => (p.id === 1 ? { ...p, ...patch } : p)) }
}
/** 1번 플레이어가 더 할 일이 없을 때까지 움직인 결과 */
const play = (s: MatchState, who = PERSONALITIES[0]) => {
  const rng = new Rng(1)
  for (let i = 0; i < 100; i++) {
    const cmd = decide(viewOf(s, 1), who, rng)
    if (!cmd) return s.players[1]
    const r = apply(s, 1, cmd)
    if (!r.ok) throw new Error(`${JSON.stringify(cmd)}: ${r.reason}`)
    s = r.state
  }
  throw new Error('끝나지 않음')
}

test('성격은 7개이고 이름이 다르다', () => {
  expect(new Set(NAMES).size).toBe(7)
})

test('AI는 다른 플레이어의 골드, 상점, 벤치, 아이템과 공용 풀을 볼 수 없다', () => {
  const s = make({})
  s.players[2] = { ...s.players[2], gold: 77, items: ['hp'], units: [bench(5, 0, UNITS[0].id)] }
  const view = viewOf(s, 1)
  expect(Object.keys(view).sort()).toEqual(['me', 'others', 'round'])
  expect(view.others).toHaveLength(7)
  for (const o of view.others) expect(Object.keys(o).sort()).toEqual(['board', 'hp', 'id', 'level', 'place'])
  expect(view.others.find((o) => o.id === 2)!.board).toEqual([])
})

test('승급이 되는 유닛은 아끼지 않고 산다', () => {
  const id = UNITS[0].id
  const me = play(make({ gold: 1, shop: [null, id, null, null, null], units: [bench(50, 0, id), bench(51, 1, id)] }))
  expect(me.units).toMatchObject([{ defId: id, star: 2 }])
})

test('배치할 수 있는 만큼 강한 유닛을 올린다', () => {
  const [a, b, c] = UNITS
  const me = play(make({
    gold: 0, level: 2, units: [bench(50, 0, a.id), bench(51, 1, b.id, 3), bench(52, 2, c.id, 2)],
  }))
  expect(me.units.filter((u) => u.pos.zone === 'board').map((u) => u.uid).sort()).toEqual([51, 52])
})

test('근접은 앞쪽, 원거리는 뒤쪽에 놓는다', () => {
  const me = play(make({ gold: 0, level: 6, units: UNITS.slice(0, 6).map((u, i) => bench(50 + i, i, u.id)) }))
  for (const u of me.units) {
    if (u.pos.zone !== 'board') throw new Error('배치하지 않음')
    expect(u.pos.row < 2).toBe(unitDef(u.defId).stats.range === 1)
  }
})

test('가진 아이템을 보드 유닛에게 준다', () => {
  const me = play(make({ gold: 0, items: ['hp', 'atk', 'def'], units: [bench(50, 0, UNITS[0].id)] }))
  expect(me.items).toEqual([])
  expect(me.units[0].items).toEqual(['hp+atk', 'def'])
})

test('평소에는 이자를 남기고 체력이 낮으면 다 쓴다', () => {
  const saver = PERSONALITIES.find((p) => p.style === 'economy')!
  const units = [bench(50, 0, UNITS[0].id), bench(51, 1, UNITS[1].id)]
  const shop = [null, null, null, null, null]
  expect(play(make({ gold: 50, units, shop, level: 2 }), saver).gold).toBeGreaterThanOrEqual(saver.saveGold - 5)
  expect(play(make({ gold: 50, units, shop, level: 2, hp: 20 }), saver).gold).toBeLessThan(CONFIG.xpCost + 5)
})

test('다시 뽑는 AI 도 10라운드부터는 레벨을 올리고, 레벨을 서두르는 AI 도 이자는 남긴다', () => {
  const units = [bench(50, 0, UNITS[0].id), bench(51, 1, UNITS[1].id)]
  const at = (round: number, style: string, gold: number) =>
    play({ ...make({ gold, units, shop: [null, null, null, null, null], level: 5 }), round }, PERSONALITIES.find((p) => p.style === style)!)
  const grown = (p: Player) => p.level > 5 || p.xp > 0
  expect(grown(at(9, 'reroll', 60))).toBe(false)
  expect(grown(at(10, 'reroll', 60))).toBe(true)
  const fast = at(10, 'fast', 60)
  expect(grown(fast)).toBe(true)
  expect(fast.gold).toBeGreaterThanOrEqual(40)
})

test('같은 계열을 두 마리 세우기보다 새 계열을 올린다', () => {
  const [a, b, c] = UNITS.filter((u) => u.cost === 1)
  const on = (uid: number, col: number, defId: string): Unit => ({ ...bench(uid, 0, defId), pos: { zone: 'board', row: 0, col } })
  const me = play(make({
    gold: 0, level: 3, shop: [null, null, null, null, null],
    units: [on(50, 0, a.id), on(51, 1, a.id), on(52, 2, b.id), bench(53, 0, c.id)],
  }))
  expect(new Set(me.units.filter((u) => u.pos.zone === 'board').map((u) => u.defId)).size).toBe(3)
})

test('벤치가 가득 차면 하나를 판다', () => {
  const units = UNITS.slice(0, CONFIG.benchSize).map((u, i) => bench(50 + i, i, u.id))
  const main: Unit = { ...bench(80, 0, UNITS[CONFIG.benchSize].id, 3), pos: { zone: 'board', row: 0, col: 3 } }
  const me = play(make({ gold: 0, level: 1, shop: [null, null, null, null, null], units: [main, ...units] }))
  expect(me.units.length).toBe(CONFIG.benchSize)
})

test('타입이 안 맞아도 보드의 가장 약한 유닛보다 세면 산다', () => {
  const who = PERSONALITIES[0]
  const [a, b] = UNITS.filter((u) => u.cost === 1)
  const five = UNITS.find((u) => u.cost === 5 && !u.types.some((t) => [...a.types, ...b.types, ...who.favorite].includes(t)))!
  const on = (uid: number, col: number, defId: string, star: Unit['star']): Unit => ({ ...bench(uid, 0, defId, star), pos: { zone: 'board', row: 0, col } })
  const buys = (star: Unit['star']) => play(make({ gold: 15, level: 2, shop: [null, five.id, null, null, null], units: [on(50, 0, a.id, star), on(51, 1, b.id, star)] }), who).units.some((u) => u.defId === five.id)
  expect(buys(1)).toBe(true)
  expect(buys(3)).toBe(false)
})

test('1성 5코스트를 2성 2코스트보다 세게 보고 보드에 올린다', () => {
  const two = UNITS.find((u) => u.cost === 2 && u.types.length === 1)!
  const five = UNITS.find((u) => u.cost === 5 && !u.types.some((t) => [...two.types, ...PERSONALITIES[0].favorite].includes(t)))!
  const me = play(make({ gold: 0, level: 1, shop: [null, null, null, null, null], units: [{ ...bench(50, 0, two.id, 2), pos: { zone: 'board', row: 0, col: 3 } }, bench(51, 0, five.id)] }))
  expect(me.units.find((u) => u.defId === five.id)!.pos.zone).toBe('board')
})
