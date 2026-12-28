import { expect, test, vi } from 'vitest'
import { CONFIG } from '../../data/config'
import { EFFECT, SYNERGIES, TYPES } from '../../data/synergies'
import { distance } from '../hex'
import { Rng } from '../rng'
import type { TypeId, UnitDef } from '../types'
import { type Fighter, Sim, seconds, simulate, startStats } from './sim'
import { BattleLog } from '../battleLog'
import { unitStats } from '../units'
import { team, violations } from './testkit'

// 임시 유닛이 바뀌어도 흔들리지 않게 시험용 유닛을 쓴다: 타입마다 10계열, 타입 없는 dummy, 모든 타입을 가진 all
vi.mock('../../data/units', async () => {
  const { TYPES } = await import('../../data/synergies')
  const make = (id: string, types: TypeId[], manaMax: number): UnitDef => ({
    id, names: [id, id, id], dex: [id, id, id], types, cost: 1, role: 'fighter',
    stats: { hp: 1000, atk: 50, def: 0, spAtk: 100, spDef: 0, atkSpeed: 1, manaStart: 0, manaMax, range: 1, crit: 0.25, critMult: 1.4 },
    skill: { name: '시험', mana: manaMax, text: '', steps: [{ aim: 'target', special: 100 }] },
  })
  const UNITS = Array.from({ length: 10 }, (_, i) => [
    ...TYPES.map((t) => make(`${t}-${i}`, [t], 60)),
    make(`dummy-${i}`, [], 1e9),
    make(`all-${i}`, TYPES, 60),
  ]).flat()
  return { UNITS, unitDef: (id: string) => UNITS.find((u) => u.id === id)! }
})

const of = (kind: string, n: number) => team(...Array.from({ length: n }, (_, i) => `${kind}-${i}`))
/** type 시너지를 n계열 켠 a팀과 타입 없는 b팀 */
const setup = (type: TypeId, n: number, foes = 3) => {
  const s = new Sim(of(type, n), of('dummy', foes), 1)
  return { s, own: s.team('a'), foe: s.team('b') }
}
const max = (t: TypeId) => SYNERGIES[t].tiers.at(-1)!
const val = (t: TypeId, tier: number) => SYNERGIES[t].values[tier - 1]
const run = (s: Sim, secs: number) => {
  for (let i = 0; i < seconds(secs); i++) s.step()
}
/** 서로 닿지 않게 모두 묶어 두고 시간만 흘린다 */
const hold = (s: Sim) => s.fighters.forEach((f) => (f.nextAttack = 1e9))
const fields = (s: Sim, effect: string) => s.events.filter((e) => e.k === 'field' && e.effect === effect).length
const near = (x: number, y: number) => expect(x).toBeCloseTo(y, 5)

test('시너지가 꺼지면 어떤 타입도 효과가 없다', () => {
  for (const type of TYPES) {
    const { s, own, foe } = setup(type, SYNERGIES[type].tiers[0] - 1)
    for (const f of own) expect([f.maxHp, f.shield, f.mana, f.stats.atk, f.stats.spAtk, f.stats.def], type).toEqual([1000, 0, 0, 50, 100, 0])
    for (let i = 0; i < 3; i++) s.attack(own[0], foe[0])
    expect(foe[0].statuses, type).toEqual({})
    expect(foe[1].hp, type).toBe(1000)
  }
})

test('불꽃: 공격이 화상을 입히고 1초마다 최대 체력에 비례해 깎는다', () => {
  const { s, own, foe } = setup('fire', 2)
  hold(s)
  s.attack(own[0], foe[0])
  const hp = foe[0].hp
  run(s, EFFECT.burnSeconds + 1)
  near(hp - foe[0].hp, 1000 * val('fire', 1) * EFFECT.burnSeconds)
  expect(s.has(foe[0], 'burn')).toBe(false)
})

test('불꽃 6: 화상 입은 적이 쓰러지면 옆 적에게 옮겨붙는다', () => {
  const { s, own, foe } = setup('fire', 6)
  s.attack(own[0], foe[0])
  s.hit(own[0], foe[0], 1e6, 'true')
  expect(s.has(foe[1], 'burn')).toBe(true)
  expect(s.has(foe[2], 'burn')).toBe(false)
})

test('불꽃 10: 시작부터 화상, 6초마다 불비, 화상 입은 적은 회복 불가', () => {
  const { s, foe } = setup('fire', 10)
  hold(s)
  expect(foe.every((f) => s.has(f, 'burn'))).toBe(true)
  run(s, EFFECT.firestormEvery + 0.1)
  expect(fields(s, 'firestorm')).toBe(1)
  const hp = foe[0].hp
  near(1000 - hp, 1000 * (val('fire', 5) * EFFECT.firestormEvery + EFFECT.firestormDamage))
  s.heal(foe[0], 100, { from: null, cause: 'grass' })
  expect(foe[0].hp).toBe(hp)
})

test('전기: 3번째 공격마다 다른 적에게 번개가 튀고 6단계는 매번 튄다', () => {
  const low = setup('electric', 2, 5)
  for (let i = 0; i < 2; i++) low.s.attack(low.own[0], low.foe[0])
  expect(low.foe[1].hp).toBe(1000)
  low.s.attack(low.own[0], low.foe[0])
  expect(low.foe.slice(1).filter((f) => f.hp < 1000)).toHaveLength(2)
  expect(low.foe.some((f) => low.s.has(f, 'stun'))).toBe(false)
  const high = setup('electric', 6, 6)
  high.s.attack(high.own[0], high.foe[0])
  expect(high.foe.slice(1).filter((f) => f.hp < 1000 && high.s.has(f, 'stun'))).toHaveLength(4)
})

test('격투: 공격할수록 빨라지고 6단계에서 가득 차면 두 번 때린다', () => {
  const { s, own, foe } = setup('fighting', 6)
  const slow = s.attackTicks(own[0])
  for (let i = 0; i < 30; i++) {
    foe[0].hp = 1000
    s.attack(own[0], foe[0])
  }
  expect(own[0].stacks.fighting).toBe(EFFECT.fightingMaxStacks)
  expect(s.attackTicks(own[0])).toBe(Math.round(slow / (1 + val('fighting', 3) * EFFECT.fightingMaxStacks)))
  const before = s.events.filter((e) => e.k === 'hp' && e.id === foe[0].id).length
  foe[0].hp = 1000
  s.attack(own[0], foe[0])
  expect(s.events.filter((e) => e.k === 'hp' && e.id === foe[0].id).length - before).toBe(2)
})

test('드래곤: 6초에 각성하고 5단계는 면역과 범위 기술을 얻는다', () => {
  const low = setup('dragon', 2)
  hold(low.s)
  run(low.s, EFFECT.dragonAwake)
  expect(low.own[0].stats.atk).toBe(50)
  low.s.step()
  near(low.own[0].stats.atk, 50 * (1 + val('dragon', 1)))
  const { s, own, foe } = setup('dragon', 5)
  hold(s)
  run(s, EFFECT.dragonAwake + 0.1)
  near(own[0].stats.spAtk, 100 * (1 + val('dragon', 4)))
  expect(own[0].mana).toBe(60)
  s.addStatus(own[0], 'stun', 100, 0)
  expect(s.has(own[0], 'stun')).toBe(false)
  own[0].target = foe[0].id
  own[0].at = { r: 2, c: 6 }
  s.cast(own[0])
  expect(foe[0].hp).toBeLessThan(1000)
  expect(foe[1].hp).toBeLessThan(1000)
})

test('악: 체력이 낮은 적에게 강하고 6단계는 처형한다', () => {
  const { s, own, foe } = setup('dark', 2)
  s.hit(own[0], foe[0], 100, 'true')
  expect(foe[0].hp).toBe(900)
  foe[0].hp = 400
  s.hit(own[0], foe[0], 100, 'true')
  near(foe[0].hp, 400 - 100 * (1 + val('dark', 1)))
  const high = setup('dark', 6)
  high.foe[0].hp = 125
  high.s.hit(high.own[0], high.foe[0], 10, 'true')
  expect(high.foe[0].alive).toBe(false)
})

test('비행: 기본 공격을 확률로 피하고 6단계는 제자리에서 나와 적 뒤로 날아간다', () => {
  const { s, own, foe } = setup('flying', 6)
  const spawns = s.events.flatMap((e) => (e.k === 'spawn' && e.side === 'a' ? [e.at.r] : []))
  expect(Math.min(...spawns)).toBe(4)
  s.foes('a').forEach((f) => (f.nextAttack = 1e9))
  run(s, EFFECT.flyingAfter - 0.1)
  expect(s.events.filter((e) => e.k === 'move')).toEqual([])
  run(s, 0.2)
  expect(s.events.filter((e) => e.k === 'move' && e.ticks === seconds(EFFECT.flyingTime)).map((e) => 'id' in e && e.id)).toEqual(own.map((f) => f.id))
  for (let i = 0; i < 4000; i++) {
    own[0].hp = 1000
    s.attack(foe[0], own[0])
  }
  const attacks = s.events.filter((e) => e.k === 'attack')
  expect(attacks.filter((e) => e.k === 'attack' && e.miss).length / attacks.length).toBeCloseTo(val('flying', 3), 1)
  const back = Math.min(...foe.map((f) => f.at.r))
  expect(own.every((f) => f.at.r <= back)).toBe(true)
  expect(violations([...s.events, { t: 1e9, k: 'end', winner: 'draw' }])).toEqual([])
  expect(setup('flying', 2).own[0].at.r).toBe(4)
})

test('강철: 방어가 오르고 6단계는 피해를 한 번만 반사한다', () => {
  expect(setup('steel', 2).own[0].stats).toMatchObject({ def: val('steel', 1), spDef: val('steel', 1) })
  const s = new Sim(of('steel', 6), of('steel', 6), 1)
  const [a, b] = [s.team('a')[0], s.team('b')[0]]
  s.hit(a, b, 100, 'true')
  near(1000 - b.hp, 100)
  near(1000 - a.hp, 100 * EFFECT.steelReflect)
  // 연장전에는 피해가 늘지만 반사 비율은 그대로다.
  const [hpA, hpB] = [a.hp, b.hp]
  s.tick = seconds(CONFIG.battleSeconds)
  s.hit(a, b, 100, 'true')
  near(hpA - a.hp, (hpB - b.hp) * EFFECT.steelReflect)
})

test('바위: 보호막으로 시작하고 6단계는 깨질 때 옆 적을 기절시킨다', () => {
  expect(setup('rock', 2).own[0].shield).toBe(1000 * val('rock', 1))
  const { s, own, foe } = setup('rock', 6)
  foe[0].at = { r: 3, c: 0 }
  expect(distance(own[0].at, foe[0].at)).toBe(1)
  s.hit(foe[1], own[0], 1000 * val('rock', 3) - 1, 'true')
  expect(s.has(foe[0], 'stun')).toBe(false)
  s.hit(foe[1], own[0], 10, 'true')
  expect(s.has(foe[0], 'stun')).toBe(true)
  expect(s.has(foe[2], 'stun')).toBe(false)
})

test('땅: 체력이 늘고 6단계는 다른 아군도 강해진다', () => {
  expect(setup('ground', 2).own[0].maxHp).toBe(1000 + val('ground', 1))
  const ids = Array.from({ length: 6 }, (_, i) => `ground-${i}`)
  const s = new Sim(team(...ids, 'dummy-0'), of('dummy', 1), 1)
  const ally = s.team('a')[6]
  expect(s.team('a')[0].hp).toBe(1000 + val('ground', 3))
  expect(ally.maxHp).toBe(1000 + EFFECT.groundAlly)
  near(ally.stats.atk, 50 * (1 + EFFECT.groundAtk))
  expect(ally.scale).toBe(EFFECT.groundScale)
})

test('풀: 2초마다 회복하고 5단계부터 넘친 회복은 보호막이 된다', () => {
  const { s, own } = setup('grass', 3)
  hold(s)
  own[0].hp = 500
  run(s, EFFECT.grassEvery + 0.1)
  near(own[0].hp, 500 + 1000 * val('grass', 1))
  expect(own[1].shield).toBe(0)
  const mid = setup('grass', 5)
  hold(mid.s)
  run(mid.s, 25)
  near(mid.own[1].shield, 1000 * EFFECT.grassShieldMax)
})

test('풀 10: 나무가 적을 묶고 아군은 한 번씩만 되살아난다', () => {
  const { s, own, foe } = setup('grass', 10)
  hold(s)
  run(s, EFFECT.treeAt + 0.1)
  expect(fields(s, 'tree')).toBe(1)
  expect(foe.every((f) => s.has(f, 'stun'))).toBe(true)
  s.hit(foe[0], own[0], 1e6, 'true')
  expect(own[0].alive).toBe(true)
  near(own[0].hp, 1000 * EFFECT.reviveHp)
  s.hit(foe[0], own[0], 1e6, 'true')
  expect(own[0].alive).toBe(false)
})

test('물: 기술 뒤 기력을 돌려받고 10단계는 해일이 기절시킨다', () => {
  const { s, own, foe } = setup('water', 6)
  own[0].target = foe[0].id
  s.cast(own[0])
  expect(own[0].mana).toBe(val('water', 3))
  expect(own[1].mana).toBe(EFFECT.waterAlly)
  const high = setup('water', 10)
  hold(high.s)
  // 물 10은 대개 12초 안에 이긴다. 첫 해일은 그 전에 온다.
  run(high.s, 5.1)
  expect(fields(high.s, 'tidal')).toBe(1)
  near(high.foe[0].hp, 1000 * (1 - EFFECT.tidalDamage))
  expect(high.s.has(high.foe[0], 'stun')).toBe(true)
})

test('노말: 켜진 시너지 종류만큼 강해진다', () => {
  near(setup('normal', 2).own[0].maxHp, 1000 * (1 + val('normal', 1)))
  const s = new Sim(team('normal-0', 'normal-1', 'psychic-0', 'psychic-1'), of('dummy', 1), 1)
  near(s.team('a')[0].stats.atk, 50 * (1 + 2 * val('normal', 1)))
  near(s.team('a')[2].stats.atk, 50)
})

test('얼음: 공격한 적이 느려지고 6단계는 8초에 모두 얼린다', () => {
  const { s, own, foe } = setup('ice', 6)
  hold(s)
  const fast = s.attackTicks(foe[0])
  s.attack(own[0], foe[0])
  expect(s.attackTicks(foe[0])).toBe(Math.round(fast / (1 - val('ice', 3))))
  run(s, EFFECT.freezeAt + 0.1)
  expect(fields(s, 'freeze')).toBe(1)
  expect(foe.every((f) => s.has(f, 'stun'))).toBe(true)
})

test('독: 5번까지 중첩되고 6단계는 회복을 절반으로 줄인다', () => {
  const { s, own, foe } = setup('poison', 6)
  hold(s)
  for (let i = 0; i < 8; i++) s.attack(own[0], foe[0])
  const hp = foe[0].hp
  run(s, 1.1)
  near(hp - foe[0].hp, val('poison', 3) * EFFECT.poisonMaxStacks)
  const now = foe[0].hp
  s.heal(foe[0], 100, { from: null, cause: 'grass' })
  near(foe[0].hp - now, 100 * EFFECT.poisonHeal)
})

test('에스퍼: 특수공격이 오르고 6단계는 기술을 한 번 더 쓴다', () => {
  expect(setup('psychic', 2).own[0].stats.spAtk).toBe(100 + val('psychic', 1))
  const { s, own, foe } = setup('psychic', 6)
  own[0].target = foe[0].id
  own[0].at = { r: 2, c: 6 }
  s.cast(own[0])
  near(1000 - foe[0].hp, (100 + val('psychic', 3)) * (1 + EFFECT.psychicRecast))
})

test('고스트: 정해진 수만 되살아나 5초 뒤 쓰러진다', () => {
  const low = setup('ghost', 2)
  hold(low.s)
  for (const f of low.own) low.s.hit(low.foe[0], f, 1e6, 'true')
  expect(low.own.map((f) => f.alive)).toEqual([true, false])
  run(low.s, EFFECT.ghostSeconds + 0.1)
  expect(low.own[0].alive).toBe(false)
  const high = setup('ghost', 6)
  for (const f of high.own) high.s.hit(high.foe[0], f, 1e6, 'true')
  expect(high.own.every((f) => f.alive && high.s.has(f, 'invuln'))).toBe(true)
  const hp = high.own[0].hp
  high.s.hit(high.foe[0], high.own[0], 100, 'true')
  expect(high.own[0].hp).toBe(hp)
})

test('벌레: 쓰러지면 남은 벌레가 빨라지고 6단계는 분신을 만든다', () => {
  const { s, own, foe } = setup('bug', 2)
  const before = s.attackTicks(own[1])
  s.hit(foe[0], own[0], 1e6, 'true')
  expect(s.attackTicks(own[1])).toBe(Math.round(before / (1 + val('bug', 1))))
  const high = setup('bug', 6)
  const clones = high.own.filter((f) => f.clone)
  expect(clones).toHaveLength(6)
  near(clones[0].maxHp, 1000 * EFFECT.bugClone)
  expect(high.s.result().survivors.a).toBe(6)
  expect(violations([...high.s.events, { t: 0, k: 'end', winner: 'a' }])).toEqual([])
})

test('페어리: 기력으로 시작하고 첫 상태이상을 막으며 5단계는 8초간 면역이다', () => {
  expect(setup('fairy', 2).own.every((f) => f.mana === val('fairy', 1))).toBe(true)
  const mid = setup('fairy', 4)
  mid.s.addStatus(mid.own[0], 'stun', 30, 0)
  expect(mid.s.has(mid.own[0], 'stun')).toBe(false)
  mid.s.addStatus(mid.own[0], 'stun', 30, 0)
  expect(mid.s.has(mid.own[0], 'stun')).toBe(true)
  const { s, own, foe } = setup('fairy', 5)
  expect(own[0].mana).toBe(60)
  expect(s.has(own[0], 'immune')).toBe(true)
  own[0].target = foe[0].id
  own[0].at = { r: 2, c: 6 }
  s.cast(own[0])
  near(1000 - foe[0].hp, 100 * (1 + EFFECT.fairySkill))
  hold(s)
  run(s, EFFECT.fairyImmune + 0.1)
  expect(s.has(own[0], 'immune')).toBe(false)
})

test('고스트와 풀이 함께 켜져도 효과마다 한 번씩만 되살아난다', () => {
  const s = new Sim(of('all', 10), of('dummy', 3), 1)
  hold(s)
  run(s, EFFECT.treeAt + 0.1)
  const f = s.team('a').find((x: Fighter) => !x.clone)!
  let lives = 0
  while (f.alive && lives < 10) {
    f.statuses = {}
    f.shield = 0
    s.hit(null, f, 1e6, 'true')
    lives++
  }
  expect(lives).toBe(3)
})

test('모든 타입이 최고 단계여도 200판이 규칙을 지키고 끝난다', () => {
  const rng = new Rng(8)
  const limit = seconds(CONFIG.battleSeconds + CONFIG.overtimeSeconds)
  for (let i = 0; i < 200; i++) {
    const r = simulate(of('all', 10), rng.int(2) ? of('all', 10) : of(rng.pick(TYPES), 1 + rng.int(10)), i)
    expect(violations(r.events), `판 ${i}`).toEqual([])
    expect(r.ticks).toBeLessThanOrEqual(limit)
  }
  for (const t of TYPES) expect(new Sim(of('all', 10), team(), 1).tiers.a[t]).toBe(SYNERGIES[t].tiers.length)
  expect(max('grass')).toBe(10)
}, 20_000)

test('싸우기 전에 보여 줄 능력치는 전투가 시작될 때와 같다', () => {
  for (const [type, n] of [['ground', 6], ['normal', 4], ['bug', 6], ['steel', 4], ['psychic', 4], ['fairy', 5], ['all', 10]] as const) {
    const a = of(type, n)
    const s = new Sim(a, of('dummy', 1), 1)
    const shown = startStats(a.units)
    const log = new BattleLog()
    s.events.forEach((e) => log.add(e))
    a.units.forEach((u, i) => {
      const f = s.fighters[i]
      expect(shown.get(u.uid)).toEqual({ ...f.stats, hp: f.maxHp, manaStart: f.mana, skillPower: 1 + (f.stacks.skillBonus ?? 0) })
      // 전투 중의 정보 창은 기록에서 읽는다.
      expect(log.units.get(f.id)!.stats).toEqual(shown.get(u.uid))
    })
  }
  expect([...startStats(of('ground', 2).units).values()].map((s) => s.hp)).toEqual([1150, 1150])
  expect([...startStats(of('fairy', 5).units).values()][0].skillPower).toBeCloseTo(1.3)
  const [steel] = of('steel', 2).units
  expect(startStats(of('steel', 2).units).get(steel.uid)!.def).toBeGreaterThan(unitStats(steel).def)
  // 벤치 유닛이 앞에 섞여 있어도 보드 유닛의 체력이 밀리지 않고, 시너지에도 세지 않는다.
  const [bench, ...board] = of('ground', 3).units
  const some = startStats([{ ...bench, pos: { zone: 'bench', slot: 0 } }, ...board])
  expect([...some].map(([uid, s]) => [uid, s.hp])).toEqual(board.map((u) => [u.uid, 1150]))
})

test('화면이 그릴 수 있게 각성, 보호막 깨짐, 뒤로 날기, 되살린 시너지를 한 번씩 알린다', () => {
  const told = (s: Sim, type: string) => s.events.flatMap((e) => (e.k === 'synergy' && e.type === type ? [e] : []))
  const dragon = setup('dragon', 2)
  hold(dragon.s)
  run(dragon.s, EFFECT.dragonAwake + 1)
  expect(told(dragon.s, 'dragon').map((e) => e.id)).toEqual(dragon.own.map((f) => f.id))
  const rock = setup('rock', 6)
  for (let i = 0; i < 3; i++) rock.s.hit(rock.foe[1], rock.own[0], 400, 'true')
  expect(told(rock.s, 'rock').map((e) => e.id)).toEqual([rock.own[0].id])
  const flying = setup('flying', 6)
  hold(flying.s)
  run(flying.s, EFFECT.flyingAfter + 0.1)
  const flew = told(flying.s, 'flying')
  expect(flew.length).toBeGreaterThan(0)
  for (const e of flew) expect(e.to).toEqual(flying.own.find((f) => f.id === e.id)!.at)
  const ghost = setup('ghost', 2)
  hold(ghost.s)
  ghost.s.hit(ghost.foe[0], ghost.own[0], 1e6, 'true')
  expect(ghost.s.events.find((e) => e.k === 'revive')).toMatchObject({ by: 'ghost' })
})
