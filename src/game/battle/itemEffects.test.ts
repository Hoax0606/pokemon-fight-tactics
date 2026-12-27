import { expect, test } from 'vitest'
import { ITEM, ITEMS, type MadeId, VITAMIN_STATS } from '../../data/items'
import { UNITS, unitDef } from '../../data/units'
import type { BattleSetup, ItemId, Star } from '../types'
import { gainXp } from '../economy'
import { CONFIG } from '../../data/config'
import { advance, createMatch } from '../match'
import { unitStats } from '../units'
import { type Fighter, Sim, seconds } from './sim'

const of = (test: (u: (typeof UNITS)[number]) => boolean) => UNITS.find(test)!.id
// 시너지 하나로는 켜지지 않는 유닛들
const MELEE = of((u) => u.role === 'fighter' && u.stats.range === 1 && u.cost === 1)
const TANK = of((u) => u.role === 'tank' && u.cost === 1)

/** 앞줄 같은 열에 마주 선 두 편. 첫 유닛만 아이템을 든다. */
function duel(items: ItemId[], { me = MELEE, foe = TANK, star = 1 as Star, mates = 0, seed = 1 } = {}): { s: Sim; f: Fighter; e: Fighter } {
  const line = (defId: string, held: ItemId[], n: number, star: Star): BattleSetup => ({
    units: Array.from({ length: n + 1 }, (_, i) => ({ uid: i + 1, defId, star, items: i ? [] : held, pos: { zone: 'board', row: 0, col: 3 + i } })),
  })
  const s = new Sim(line(me, items, mates, star), line(foe, [], 0, 1), seed)
  return { s, f: s.fighters[0], e: s.fighters.find((x) => x.side === 'b')! }
}
const dealt = (items: ItemId[], kind: 'physical' | 'special', o = {}) => {
  const { s, f, e } = duel(items, o)
  e.maxHp = e.hp = 1e6
  return s.hit(f, e, 100, kind)
}
const stat = (items: ItemId[], star: Star = 1) => unitStats({ uid: 1, defId: MELEE, star, items, pos: { zone: 'bench', slot: 0 } })

test('배율 아이템은 재료까지 더한 능력치에 곱하고, 진화의휘석은 3성이면 재료만 남는다', () => {
  const { stats } = unitDef(MELEE)
  expect(stat(['atk+atk']).atk).toBeCloseTo((stats.atk + 2 * VITAMIN_STATS.atk) * (1 + ITEMS['atk+atk'].mult.atk))
  expect(stat(['def+spDef']).def).toBeCloseTo((stats.def + VITAMIN_STATS.def) * (1 + ITEM.eviolite))
  expect(stat(['def+spDef'], 3).def).toBeCloseTo(stats.def + VITAMIN_STATS.def)
  expect(stat(['crit+crit']).crit).toBeCloseTo(stats.crit + 2 * VITAMIN_STATS.crit)
  expect(stat(['crit+crit', 'crit+crit', 'crit+crit']).crit).toBe(1)
  expect(stat(['hp+crit']).critMult).toBeGreaterThan(stats.critMult)
})

test('기합의띠는 한 번만 버틴다', () => {
  const { s, f, e } = duel(['atk+def'])
  s.hit(e, f, 1e6, 'true')
  expect([f.alive, f.hp]).toEqual([true, 1])
  expect(s.hit(e, f, 1e6, 'true')).toBe(0)
  s.tick += seconds(ITEM.sashSeconds)
  s.hit(e, f, 1e6, 'true')
  expect(f.alive).toBe(false)
})

test('기합의머리띠는 정한 확률로 버틴다', () => {
  const kept = Array.from({ length: 300 }, (_, seed) => {
    const { s, f, e } = duel(['hp+atk'], { seed })
    s.hit(e, f, 1e6, 'true')
    return f.alive ? 1 : 0
  }).reduce((a: number, b) => a + b, 0)
  expect(Math.abs(kept / 300 - ITEM.bandChance)).toBeLessThan(0.1)
})

test('피해를 바꾸는 아이템', () => {
  const base = dealt([], 'special')
  expect(dealt(['spDef+mana'], 'special') / base).toBeCloseTo(1 + ITEM.glasses)
  expect(dealt(['spDef+mana'], 'physical') / dealt([], 'physical')).toBeCloseTo(1)
  expect(dealt(['spAtk+crit'], 'special') / base).toBeCloseTo(1 + ITEM.orbBoost)
  expect(dealt(['atk+atkSpeed'], 'special') / base).toBeCloseTo(1 + ITEM.expertBelt)
  expect(dealt(['atk+atkSpeed'], 'special', { foe: MELEE }) / dealt([], 'special', { foe: MELEE })).toBeCloseTo(1)
})

test('타입 강화 도구는 그 타입이 지닐 때만 피해를 올린다', () => {
  const fire = of((u) => u.types.includes('fire'))
  const other = of((u) => !u.types.includes('fire'))
  expect(dealt(['hp+def'], 'special', { me: fire }) / dealt([], 'special', { me: fire })).toBeCloseTo(1 + ITEM.typeBoost)
  expect(dealt(['hp+def'], 'special', { me: other }) / dealt([], 'special', { me: other })).toBeCloseTo(1)
})

test('검은안경은 체력이 절반 아래인 적에게만 세다', () => {
  const { s, f, e } = duel(['crit+crit'], { me: of((u) => !u.types.includes('dark')) })
  const first = s.hit(f, e, 10, 'true')
  e.hp = e.maxHp * 0.4
  expect(s.hit(f, e, 10, 'true') / first).toBeCloseTo(1 + ITEM.darkBoost)
})

test('메트로놈은 같은 적을 때릴수록 세지고, 적이 바뀌면 처음부터다', () => {
  const { s, f, e } = duel(['spAtk+atkSpeed'])
  e.hp = e.maxHp = 1e6
  const first = s.hit(f, e, 100, 'true')
  for (let i = 0; i < 20; i++) s.attack(f, e)
  expect(s.hit(f, e, 100, 'true') / first).toBeCloseTo(1 + ITEM.metronomeMax)
  f.stacks.beatFoe = 99
  expect(s.hit(f, e, 100, 'true') / first).toBeCloseTo(1)
})

test('흡혈은 준 피해만큼 회복하고, 큰뿌리는 회복량도 늘린다', () => {
  for (const [item, rate] of [['atk+spAtk', ITEM.shellBell], ['atk+spDef', ITEM.rootDrain * (1 + ITEM.rootHeal)]] as [MadeId, number][]) {
    const { s, f, e } = duel([item])
    f.hp = 100
    const got = s.hit(f, e, 100, 'true')
    expect(f.hp - 100).toBeCloseTo(got * rate)
  }
})

test('방호패드는 받는 피해를 줄이고 돌려받는 피해를 막는다', () => {
  const { s, f, e } = duel(['def+crit'])
  expect(s.hit(e, f, 100, 'true')).toBeCloseTo(100 * (1 - ITEM.pads))
  expect(s.hit(null, f, 100, 'reflect')).toBe(0)
})

test('울퉁불퉁멧은 옆 칸에서 때린 적만 다치게 한다', () => {
  for (const [r, hurt] of [[1, true], [3, false]] as const) {
    const { s, f, e } = duel(['def+def'])
    e.at = { r: f.at.r - r, c: f.at.c }
    s.attack(e, f)
    expect(e.hp < e.maxHp).toBe(hurt)
  }
})

test('약점보험은 체력이 내려가면 한 번만 공격과 특공을 올린다', () => {
  const { s, f } = duel(['def+atkSpeed'])
  const [atk, sp] = [s.statOf(f, 'atk'), s.statOf(f, 'spAtk')]
  s.step()
  expect(s.statOf(f, 'atk')).toBe(atk)
  // 맞지 않고 반동으로 내려가도 켜진다.
  s.recoil(f, f.maxHp * 0.5)
  s.step()
  s.step()
  expect(s.statOf(f, 'atk') / atk).toBeCloseTo(1 + ITEM.policyBoost)
  expect(s.statOf(f, 'spAtk') / sp).toBeCloseTo(1 + ITEM.policyBoost)
})

test('시작 효과: 파워풀허브는 기력을 채우고, 빛의점토는 옆 아군까지 지키고, 멘탈허브는 기절을 막는다', () => {
  expect(duel(['def+mana']).f.mana).toBe(unitDef(MELEE).skill.mana)
  const clay = duel(['def+spAtk'], { mates: 2 }).s.fighters.filter((x) => x.side === 'a').map((x) => x.shield > 0)
  expect(clay).toEqual([true, true, false])
  const { s, f } = duel(['spDef+crit'])
  expect(s.addStatus(f, 'stun', 30, 0)).toBe(false)
})

test('때리면 거는 것: 화상, 특방 감소, 기력, 자기 피해', () => {
  const hit = (item: MadeId) => {
    const d = duel([item])
    d.e.hp = d.e.maxHp = 1e6
    d.s.attack(d.f, d.e)
    return d
  }
  const burn = hit('atkSpeed+atkSpeed')
  expect(burn.s.has(burn.e, 'burn')).toBe(true)
  const spoon = hit('atkSpeed+mana')
  spoon.s.attack(spoon.f, spoon.e)
  expect(spoon.s.statOf(spoon.e, 'spDef')).toBeCloseTo(spoon.e.stats.spDef * (1 - ITEM.spoonShred))
  const start = unitStats({ uid: 1, defId: MELEE, star: 1, items: ['atk+mana'], pos: { zone: 'bench', slot: 0 } }).manaStart
  expect(hit('atk+mana').f.mana - start).toBe(CONFIG.manaPerAttack + ITEM.fangMana)
  const orb = hit('spAtk+crit').f
  expect(orb.maxHp - orb.hp).toBeCloseTo(orb.maxHp * ITEM.orbCost)
})

test('기술로 때리면 거는 것과 1초마다 하는 것', () => {
  const skill = { from: 0, cause: 'skill' } as const
  const { s, f, e } = duel(['hp+spAtk'])
  s.hit(f, e, 1, 'true')
  expect(s.has(e, 'poison')).toBe(false)
  s.hit(f, e, 1, 'true', false, 0, skill)
  expect(e.stacks.poison).toBe(ITEM.toxicStacks)
  const rest = duel(['hp+mana'])
  rest.f.hp = 1
  rest.f.nextAttack = rest.e.nextAttack = 1e9
  for (let i = 0; i <= seconds(1); i++) rest.s.step()
  expect(rest.f.hp - 1).toBeCloseTo(rest.f.maxHp * ITEM.leftovers)
})

test('예리한손톱이 있어야 기술이 급소에 맞는다', () => {
  const crits = (items: ItemId[]) => {
    const { s, f, e } = duel(items)
    f.stats.crit = 1
    e.hp = e.maxHp = 1e6
    s.cast(f)
    for (let i = 0; i < 60; i++) s.step()
    return s.events.some((x) => x.k === 'hp' && x.id === e.id && x.crit && x.by?.cause === 'skill')
  }
  expect(crits(['atk+crit'])).toBe(true)
  expect(crits(['hp+hp'])).toBe(false)
})

test('행복의알은 보드에 세운 수만큼 전투마다 경험치를 더 준다', () => {
  const run = (items: ItemId[], zone: 'board' | 'bench') => {
    const s = createMatch(3, ['1', '2', '3', '4', '5', '6', '7'])
    const pos = zone === 'board' ? { zone, row: 0, col: 3 } as const : { zone, slot: 0 } as const
    // 보드가 비면 벤치에서 저절로 나가므로 다른 유닛 하나를 세워 둔다.
    const guard = { uid: 901, defId: TANK, star: 3 as Star, items: [], pos: { zone: 'board', row: 1, col: 3 } as const }
    s.players[0] = { ...s.players[0], level: zone === 'board' ? 6 : 1, xp: 0, units: [{ uid: 900, defId: MELEE, star: 3, items, pos }, guard] }
    const { level, xp } = advance(advance({ ...s, round: 4 })).players[0]
    return { level, xp }
  }
  expect(run(['hp+hp', 'hp+hp'], 'board')).toEqual(gainXp(6, 0, CONFIG.autoXp + 2 * ITEM.eggXp))
  expect(run(['hp+hp'], 'bench')).toEqual(gainXp(1, 0, CONFIG.autoXp))
})

test('버티는 아이템은 유령의 시간이 다한 것까지 막지 않는다', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { s, f } = duel(['hp+atk', 'atk+def'], { seed })
    s.defeat(f, true)
    expect(f.alive).toBe(false)
  }
})

test('울퉁불퉁멧으로 돌려준 피해는 왕의징표석과 흡혈을 부르지 않는다', () => {
  const { s, f, e } = duel(['def+def', 'mana+crit', 'atk+spAtk'])
  e.at = { r: f.at.r - 1, c: f.at.c }
  for (let i = 0; i < 40; i++) {
    e.hp = e.maxHp = 1e4
    f.maxHp = 1e6
    f.hp = 5e5
    const hp = f.hp
    s.attack(e, f)
    expect(f.hp).toBeLessThanOrEqual(hp)
    expect(s.has(e, 'stun')).toBe(false)
  }
})

test('약한 효과를 이어 걸어도 더 센 둔화와 화상은 제때 끝나고, 그 뒤에 약한 것이 남는다', () => {
  for (const [item, status, weak] of [['hp+spDef', 'slow', ITEM.ironSlow], ['hp+def', 'burn', ITEM.charcoalBurn]] as const) {
    const { s, f, e } = duel([item])
    e.maxHp = e.hp = f.maxHp = f.hp = 1e6
    s.addStatus(e, status, seconds(2), 0.3)
    for (let i = 0; i < seconds(1); i++) s.step()
    expect(e.statuses[status]!.power).toBe(0.3)
    for (let i = 0; i < seconds(2.5); i++) s.step()
    expect(e.statuses[status]!.power).toBeCloseTo(weak)
  }
})

test('약점보험은 내려간 바로 그 틱에 회복해도 켜진다', () => {
  const { s, f, e } = duel(['def+atkSpeed'])
  const atk = s.statOf(f, 'atk')
  s.hit(e, f, f.maxHp * 0.45, 'true')
  s.heal(f, f.maxHp, { from: f.id, cause: 'item' })
  expect(s.statOf(f, 'atk')).toBeGreaterThan(atk)
})

test('기합의띠와 머리띠는 든 순서와 상관없이 머리띠를 먼저 굴린다', () => {
  const kept = (items: ItemId[]) =>
    Array.from({ length: 100 }, (_, seed) => {
      const { s, f, e } = duel(items, { seed })
      let n = 0
      while (f.alive && n < 20) {
        s.hit(e, f, 1e6, 'true')
        delete f.statuses.invuln
        n++
      }
      return n
    })
  expect(kept(['atk+def', 'hp+atk'])).toEqual(kept(['hp+atk', 'atk+def']))
})

test('설명한 효과가 실제로 일어난다', () => {
  const big = (items: ItemId[], o = {}) => {
    const d = duel(items, o)
    for (const x of [d.f, d.e]) x.hp = x.maxHp = 1e6
    return d
  }
  // 목탄은 화상을, 검은철구는 둔화를 건다.
  for (const [item, status] of [['hp+def', 'burn'], ['hp+spDef', 'slow']] as const) {
    const { s, e } = big([item])
    for (let i = 0; i <= seconds(ITEM.charcoalEvery); i++) s.step()
    expect(s.has(e, status)).toBe(true)
  }
  // 신비의물방울은 1초마다 기력을 준다.
  const water = big(['mana+mana'])
  water.f.mana = 0
  water.f.nextAttack = water.e.nextAttack = 1e9
  for (let i = 0; i <= seconds(1); i++) water.s.step()
  expect(water.f.mana).toBe(ITEM.waterMana)
  // 자석은 기술 뒤에 가까운 적을 때린다.
  const magnet = big(['spAtk+spDef'])
  magnet.f.mana = magnet.f.stats.manaMax
  magnet.s.step()
  expect(magnet.s.events.some((v) => v.k === 'hp' && v.id === magnet.e.id && v.by?.cause === 'item')).toBe(true)
  // 돌격조끼는 특수 피해만 줄인다.
  const vest = big(['spDef+spDef'])
  const bare = big([])
  const took = (d: typeof vest, kind: 'physical' | 'special') => d.s.hit(d.e, d.f, 100, kind) * (1 + d.s.statOf(d.f, kind === 'special' ? 'spDef' : 'def') / 100)
  expect(took(vest, 'special') / took(bare, 'special')).toBeCloseTo(1 - ITEM.vest)
  expect(took(vest, 'physical') / took(bare, 'physical')).toBeCloseTo(1)
  // 예리한이빨과 왕의징표석은 풀죽이고, 선제공격손톱은 다음 공격을 당긴다.
  const often = (item: ItemId, hit: (d: typeof vest) => boolean) => Array.from({ length: 200 }, (_, seed) => big([item], { seed })).filter((d) => (d.s.attack(d.f, d.e), hit(d))).length / 200
  expect(Math.abs(often('atkSpeed+crit', (d) => d.s.has(d.e, 'stun')) - ITEM.razorFang)).toBeLessThan(0.1)
  expect(Math.abs(often('mana+crit', (d) => d.s.has(d.e, 'stun')) - ITEM.rockChance)).toBeLessThan(0.1)
  const claw = often('hp+atkSpeed', (d) => {
    d.f.nextAttack = 1e9
    const { events } = d.s
    events.length = 0
    d.s.attack(d.f, d.e)
    return d.f.nextAttack < 1e9
  })
  expect(Math.abs(claw - ITEM.quickClaw)).toBeLessThan(0.08)
})

test('겹친 상태이상은 때린 유닛의 것으로 남고, 끝나는 틱에 다시 걸려도 기다리던 것을 잃지 않는다', () => {
  const { s, f, e } = duel([])
  s.addStatus(e, 'burn', 1e9, 0.05)
  s.addStatus(e, 'burn', seconds(3), 0.05, f.id)
  expect(e.statuses.burn!.from).toBe(f.id)
  s.addStatus(e, 'slow', seconds(5), 0.1)
  s.addStatus(e, 'slow', seconds(1), 0.5)
  s.tick += seconds(1)
  s.addStatus(e, 'slow', seconds(0.5), 0.05)
  expect(e.statuses.slow!.power).toBe(0.1)
  expect(s.events.filter((v) => v.k === 'status' && v.status === 'slow')).toHaveLength(1)
})
