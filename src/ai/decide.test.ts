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
