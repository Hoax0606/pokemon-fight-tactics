import { expect, test } from 'vitest'
import { Sim, simulate } from './battle/sim'
import { randomTeam, team } from './battle/testkit'
import { BattleLog, shiftOf } from './battleLog'
import { UNITS } from '../data/units'
import { Rng } from './rng'
import type { StartStats } from './types'

const logOf = (events: Sim['events']) => {
  const log = new BattleLog()
  for (const e of events) log.add(e)
  return log
}
const total = (rows: { total: number }[]) => rows.reduce((sum, r) => sum + r.total, 0)

test('체력이나 보호막이 바뀐 사건에는 모두 주인과 원인과 양이 있다', () => {
  for (let seed = 0; seed < 150; seed++) {
    const rng = new Rng(seed)
    const { events } = simulate(randomTeam(rng, 10), randomTeam(rng, 10), seed)
    const now = new Map<number, number>()
    for (const e of events) {
      if (e.k === 'spawn') now.set(e.id, e.hp)
      if (e.k === 'revive') now.set(e.id, e.hp)
      if (e.k !== 'hp') continue
      const was = now.get(e.id)!
      now.set(e.id, e.hp + e.shield)
      if (!e.by) {
        // 섀도스틸에 보호막을 빼앗긴 때뿐이다.
        expect(e.delta, `${seed}/${e.t}`).toBe(0)
        continue
      }
      const sign = e.by.kind === 'heal' || e.by.kind === 'shield' ? 1 : -1
      expect(e.hp + e.shield - was, `${seed}/${e.t} ${e.by.cause}`).toBeCloseTo(sign * e.by.amount)
    }
  }
})

/** 원인별로 준 유닛과 양을 더한다. */
const causes = (events: Sim['events']) => {
  const sum: Record<string, number> = {}
  for (const e of events) if (e.k === 'hp' && e.by) sum[`${e.by.from} ${e.by.cause}`] = (sum[`${e.by.from} ${e.by.cause}`] ?? 0) + e.by.amount
  return sum
}

test('준 피해에 반동을 더하면 상대가 받은 피해와 같다', () => {
  for (let seed = 0; seed < 30; seed++) {
    const rng = new Rng(seed)
    const { events } = simulate(randomTeam(rng, 8), randomTeam(rng, 8), seed)
    const log = logOf(events)
    for (const [side, foe] of [['a', 'b'], ['b', 'a']] as const) {
      const recoil = events.reduce((n, e) => n + (e.k === 'hp' && e.by?.cause === 'recoil' && log.units.get(e.id)!.side === foe ? e.by.amount : 0), 0)
      expect(total(log.meter(side, 'dealt')) + recoil).toBeCloseTo(total(log.meter(foe, 'taken')))
    }
  }
})

test('많이 준 순서로 놓고, 아무것도 안 한 유닛도 보인다', () => {
  const s = new Sim(team('infernape', 'infernape', 'infernape'), team('golurk'), 1)
  const [a, b, , dst] = s.fighters
  s.hit(a, dst, 50, 'true')
  s.hit(b, dst, 80, 'true')
  s.hit(a, dst, 10, 'true')
  const log = logOf(s.events)
  expect(log.meter('a', 'dealt').map((r) => [r.id, r.total])).toEqual([[1, 80], [0, 60], [2, 0]])
  expect(log.meter('b', 'taken')).toEqual([{ id: 3, total: 140, parts: { true: 140 } }])
})

test('화상과 독은 건 유닛의 피해로 남고, 불비는 시너지 줄로 모인다', () => {
  const s = new Sim(team('charizard', 'salazzle'), team('golurk'), 1)
  const [fire, , dst] = s.fighters
  s.fighters.forEach((f) => (f.nextAttack = 1e9))
  s.addStatus(dst, 'burn', 100, 0.1, fire.id)
  s.addPoison(dst, 2, 5, 1)
  for (let i = 0; i < 31; i++) s.step()
  s.hit(null, dst, 7, 'true', false, 0, { from: null, cause: 'fire' })
  expect(causes(s.events)).toMatchObject({ '0 burn': dst.maxHp * 0.1, '1 poison': 10, 'null fire': 7 })
  expect(logOf(s.events).meter('a', 'dealt').at(-1)).toMatchObject({ id: null, total: 7 })
})

test('강철 반사는 맞은 유닛의 피해로 남는다', () => {
  const s = new Sim(team('aggron'), team('infernape'), 1)
  s.tiers.a.steel = 3
  s.hit(s.fighters[1], s.fighters[0], 100, 'true')
  expect(causes(s.events)).toMatchObject({ '0 steel': 15 })
})

test('남은 체력을 넘는 피해는 세지 않는다', () => {
  const s = new Sim(team('infernape'), team('golurk', 'golurk'), 1)
  const [a, dst] = s.fighters
  s.hit(a, dst, 1e6, 'true')
  expect(total(logOf(s.events).meter('a', 'dealt'))).toBeCloseTo(dst.maxHp)
})

test('악 시너지의 즉시 쓰러뜨리기도 남은 체력만큼 피해로 남는다', () => {
  const s = new Sim(team('weavile'), team('golurk', 'golurk'), 1)
  s.tiers.a.dark = 3
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp * 0.15
  s.hit(src, dst, dst.maxHp * 0.05, 'true')
  expect(dst.alive).toBe(false)
  expect(total(logOf(s.events).meter('a', 'dealt'))).toBeCloseTo(dst.maxHp * 0.15)
})

test('치유와 보호막은 준 유닛의 줄에 남는다', () => {
  const s = new Sim(team('pelipper', 'golurk'), team('golurk'), 1)
  const [src, ally] = s.fighters
  ally.hp = 10
  s.heal(ally, 40, { from: src.id, cause: 'skill' })
  s.addShield(ally, 60, { from: src.id, cause: 'skill' })
  expect(logOf(s.events).meter('a', 'healed')[0]).toEqual({ id: 0, total: 100, parts: { heal: 40, shield: 60 } })
})

test('전투 중에 바뀐 능력치가 상태창이 읽는 값에 들어간다', () => {
  // 불꽃춤은 특수공격을 쓸 때마다 15% 올린다.
  const s = new Sim(team('volcarona'), team('golurk'), 1)
  const [moth] = s.fighters
  const before = logOf(s.events).units.get(moth.id)!.stats!.spAtk
  for (let i = 0; i < 2; i++) s.cast(moth)
  s.step()
  expect(logOf(s.events).units.get(moth.id)!.stats!.spAtk).toBeCloseTo(before * 1.3)
})

test('시간제 변화는 끝나면 상태창에서도 돌아온다', () => {
  const s = new Sim(team('electivire'), team('golurk'), 1)
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp = 1e6
  const speed = () => logOf(s.events).units.get(src.id)!.stats!.atkSpeed
  const before = speed()
  s.cast(src)
  s.step()
  expect(speed()).toBeCloseTo(before * 2)
  src.stats.manaMax = 1e9
  for (let i = 0; i < 6 * 30; i++) s.step()
  expect(speed()).toBeCloseTo(before)
})

test('전투가 끝날 때 상태창의 능력치는 살아 있는 유닛의 지금 값과 같다', () => {
  for (let seed = 0; seed < 40; seed++) {
    const rng = new Rng(seed)
    const s = new Sim(randomTeam(rng, 9), randomTeam(rng, 9), seed)
    while (!s.winner) s.step()
    expect(s.events.at(-1)!.k).toBe('end')
    const { units } = logOf(s.events)
    // 마지막 틱에 끝나는 시간제 변화까지 보려고 한 틱 되돌려 견준다.
    s.tick--
    for (const f of s.fighters.filter((x) => x.alive))
      for (const stat of ['atk', 'spAtk', 'def', 'spDef'] as const) expect(units.get(f.id)!.stats![stat], `${seed} ${f.defId} ${stat}`).toBeCloseTo(s.statOf(f, stat))
  }
})

test('능력치가 시작보다 올랐는지 내렸는지 알고, 싸우는 중에 받은 아이템은 오른 것으로 치지 않는다', () => {
  const stats = { atk: 100, spAtk: 100, def: 40, spDef: 40, atkSpeed: 1 } as StartStats
  const log = logOf([{ t: 0, k: 'spawn', id: 1, side: 'a', defId: UNITS[0].id, star: 1, at: { r: 0, c: 0 }, hp: 500, scale: 1, clone: false, items: [], stats }])
  const u = log.units.get(1)!
  const now = () => (['atk', 'spAtk', 'def', 'spDef', 'atkSpeed'] as const).map((k) => shiftOf(u, k))
  expect(now()).toEqual([0, 0, 0, 0, 0])
  log.add({ t: 5, k: 'stats', id: 1, now: { atk: 75, spAtk: 100, def: 70, spDef: 40, atkSpeed: 1.3 } })
  expect(now()).toEqual([-1, 0, 1, 0, 1])
  log.add({ t: 6, k: 'gear', id: 1, items: ['def'], hp: 500, maxHp: 500, stats: { ...stats, atk: 90, def: 90, atkSpeed: 1.3 } })
  expect(now()).toEqual([-1, 0, 1, 0, 1])
  // 기술이 풀리면 아이템까지 더한 새 바탕으로 돌아온다.
  log.add({ t: 9, k: 'stats', id: 1, now: { atk: 120, spAtk: 100, def: 60, spDef: 40, atkSpeed: 1 } })
  expect(now()).toEqual([0, 0, 0, 0, 0])
})
