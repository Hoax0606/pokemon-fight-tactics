import { expect, test } from 'vitest'
import { CONFIG } from '../../data/config'
import { VITAMIN_STATS } from '../../data/items'
import { SKILLS, ULTIMATES } from '../../data/skills'
import { EFFECT, SYNERGIES } from '../../data/synergies'
import { UNITS, unitDef } from '../../data/units'
import { distance } from '../hex'
import { skillText } from '../skillText'
import { skillOf, starScale, unitStats } from '../units'
import type { Aim, Skill, SkillStep, Star, Unit } from '../types'
import { Sim, seconds } from './sim'
import { castSkill, runSkill } from './skills'
import { team, violations } from './testkit'
import { TYPE_EFFECTS } from './typeEffects'

const MELEE = UNITS[0].id

/** 방어가 없는 두 편. 치명타와 시너지 없이 기술만 본다. */
function duel(a = team(MELEE), b = team(MELEE)): Sim {
  const s = new Sim(a, b, 1)
  for (const f of s.fighters) f.stats.def = f.stats.spDef = 0
  return s
}
const lost = (s: Sim, id: number) => s.fighters[id].maxHp - s.fighters[id].hp
/** 정해진 계열의 진짜 기술을 쓴다 */
const skill = (id: string) => unitDef(id).skill.steps
const damages = (s: Sim, id: number) => s.events.flatMap((e) => (e.k === 'hp' && e.id === id && e.delta < 0 ? [-e.delta] : []))
/** 모두 묶어 두고 시간만 흘린다 */
const wait = (s: Sim, secs: number) => {
  s.fighters.forEach((f) => (f.nextAttack = 1e9))
  for (let i = 0; i < seconds(secs); i++) s.step()
}
const use = (s: Sim, steps: SkillStep[], id = 0) => runSkill(s, s.fighters[id], steps, 1, 0)

/** 1성 5코스트의 배율 */
const RARE = CONFIG.star1Mult[4]

test('설명에 적힌 수치는 실제 단계의 수치와 같다', () => {
  const numbers = (list: string[]) => [...new Set(list)].sort()
  const real = (skill: Pick<Skill, 'steps'>) =>
    numbers(
      skill.steps
        .flatMap((x) => {
          const times = x.repeat && !x.perSecond ? x.repeat.times : 1
          const all: [string, number | undefined, number?][] = [
            ['p', x.physical, times], ['s', x.special, times], ['s', x.heal, times], ['s', x.shield], ['s', x.thorns?.special], ['p', x.onHit?.physical],
            ...[x.physicalBy, x.healBy, x.shieldBy].flatMap((by): typeof all => [['h', by?.hp, times * 100], ['d', by?.def, times * 100], ['r', by?.spDef, times * 100]]),
          ]
          return all.flatMap(([kind, n, k = 1]) => (n === undefined ? [] : [kind + Math.round(n * k)]))
        }),
    )
  const stun = (skill: Pick<Skill, 'steps'>) => Math.max(0, ...skill.steps.map((x) => (x.status?.name === 'stun' ? x.status.secs : 0)))
  for (const u of UNITS) {
    const shown = [...u.skill.text.matchAll(/\{([pshdr])(\d+)(?:\|(\d+))?\}/g)]
    expect(numbers(shown.map((m) => m[1] + m[2])), u.id).toEqual(real(u.skill))
    const byStar = u.skill.text.match(/([\d.]+)\/([\d.]+)\/([\d.]+)초 기절/)
    if (!u.ultimate) {
      expect(byStar, u.id).toBeNull()
      expect(shown.every((m) => !m[3]), u.id).toBe(true)
      continue
    }
    // 강화된 기술에서 더 나오는 것(에레키블의 번개)은 일부러 적지 않는다.
    expect(real(u.ultimate), u.id).toEqual(expect.arrayContaining(numbers(shown.map((m) => m[1] + (m[3] ?? m[2])))))
    expect(byStar ? [+byStar[1], +byStar[2], +byStar[3]] : [0, 0, 0], u.id).toEqual([stun(u.skill), stun(u.skill), stun(u.ultimate)])
  }
})

test('공격 아이템은 물리 기술만, 특공 아이템은 특수 기술만 세게 한다', () => {
  const s = duel()
  const [src] = s.fighters
  use(s, [{ aim: 'target', physical: 100 }])
  expect(lost(s, 1)).toBeCloseTo(100)
  src.stats.atk *= 1.5
  use(s, [{ aim: 'target', special: 100 }])
  expect(lost(s, 1)).toBeCloseTo(200)
  use(s, [{ aim: 'target', physical: 100 }])
  expect(lost(s, 1)).toBeCloseTo(350)
  src.stats.spAtk *= 2
  use(s, [{ aim: 'target', special: 100 }])
  expect(lost(s, 1)).toBeCloseTo(550)
})

test('기술 피해는 별 배율을 한 번만 받는다', () => {
  const s = duel(team([MELEE, 2]))
  use(s, [{ aim: 'target', physical: 100 }])
  expect(lost(s, 1)).toBeCloseTo(180)
  use(s, [{ aim: 'target', special: 100 }])
  expect(lost(s, 1)).toBeCloseTo(360)
})

test('대상을 모두 고른 뒤 사건을 한 번만 내보낸다', () => {
  const s = duel()
  use(s, [{ aim: 'target', special: 10 }, { aim: 'self', shield: 30 }])
  expect(s.events.filter((e) => e.k === 'cast')).toMatchObject([{ id: 0, targets: [1, 0] }])
  expect(s.fighters[0].shield).toBeCloseTo(30)
})

test('사건은 맞은 적 가운데 주 대상을 가장 먼저 적는다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const last = s.fighters.filter((f) => f.side === 'b').at(-1)!
  // 번호가 가장 늦은 적을 주 대상으로 만든다.
  s.fighters[0].stats.range = 9
  s.fighters[0].target = last.id
  expect(s.targetOf(s.fighters[0])).toBe(last)
  use(s, [{ aim: 'splash', n: 9, special: 1 }])
  const cast = s.events.find((e) => e.k === 'cast')!
  expect(cast.targets).toHaveLength(3)
  expect(cast.targets[0]).toBe(last.id)
})

test('노릴 적이 없으면 아무 일도 하지 않는다', () => {
  const s = duel(team(MELEE), team())
  use(s, [{ aim: 'target', special: 10 }, { aim: 'self', shield: 30 }])
  expect(s.events.some((e) => e.k === 'cast')).toBe(false)
  expect(s.fighters[0].shield).toBe(0)
})

test('설명은 능력치의 몇 %인지 별마다 적고 지금 값을 함께 보여 준다', () => {
  const unit = (defId: string, star: Star, items: Unit['items'] = []): Unit => ({ uid: 1, defId, star, items, pos: { zone: 'bench', slot: 0 } })
  // 공격력이 별을 따라 오르므로 비율은 하나다.
  const deer = SKILLS.sawsbuck.steps[0].physical!
  const rate = Math.round((deer / unitDef('sawsbuck').stats.atk) * 100)
  expect(skillText(unit('sawsbuck', 1))).toContain(`공격력의 ${rate}%(${deer})만큼 물리 피해`)
  expect(skillText(unit('sawsbuck', 2))).toContain(`공격력의 ${rate}%(${Math.round(deer * 1.8)})만큼`)
  // 최대 체력도 별을 따라 오르고, 방어는 오르지 않아 비율이 오른다.
  const { hp } = unitDef('golurk').stats
  const heavy = SKILLS.golurk.steps[0].physicalBy!.hp!
  expect(skillText(unit('golurk', 2))).toContain(`최대 체력의 ${Math.round(heavy * 100)}%(${Math.round(hp * 1.8 * heavy)})만큼 물리 피해`)
  expect(skillText(unit('aggron', 2, ['def']))).toContain(`방어의 200%/360%/1600%(${Math.round(3.6 * (unitDef('aggron').stats.def + VITAMIN_STATS.def))})`)
  expect(skillText(unit('nihilego', 2))).toContain('특수공격력의 170%/306%/551%(306)만큼 특수 피해')
  // 강화된 기술도 1성과 같은 문장이고 수치만 다르다.
  expect(skillText(unit('palkia', 1))).toContain('특수공격력의 300%/450%/3200%(300)만큼')
  expect(skillText(unit('palkia', 3)).replace('(3200)', '(300)')).toBe(skillText(unit('palkia', 1)))
  // 야생은 별이 오르지 않는다.
  expect(skillText(unit('pidgey', 1))).toContain('공격력의 240%(120)만큼')
  // 아이템과 시너지는 지금 값에만 들어간다.
  const s = unitStats(unit('nihilego', 1, ['spAtk']))
  expect(skillText(unit('nihilego', 1, ['spAtk']))).toContain('551%(204)')
  expect(skillText(unit('nihilego', 1), { ...s, skillPower: 2 })).toContain('551%(408)')
  for (const u of UNITS) for (const star of [1, 2, 3] as const) expect(skillText(unit(u.id, star)), u.id).not.toMatch(/[{}]|NaN|undefined/)
})

test('트리플악셀은 세 번 나눠 때리고 점점 세진다', () => {
  const s = duel()
  use(s, skill('weavile'))
  const [a, b, c] = damages(s, 1)
  expect(damages(s, 1)).toHaveLength(3)
  expect(b / a).toBeCloseTo(70 / 40)
  expect(c / a).toBeCloseTo(110 / 40)
})

test('드릴라이너는 방어를 절반만 본다', () => {
  const s = duel()
  s.fighters[1].stats.def = 100
  use(s, skill('excadrill'))
  expect(lost(s, 1)).toBeCloseTo(skill('excadrill')[0].physical! / 1.5)
})

test('전격부리는 기술을 아직 안 쓴 적에게 2배다', () => {
  const s = duel()
  s.fighters[1].hp = s.fighters[1].maxHp = 1e5
  use(s, skill('arctozolt'))
  s.fighters[1].stacks.casts = 1
  use(s, skill('arctozolt'))
  const [fresh, after] = damages(s, 1)
  expect(fresh / after).toBeCloseTo(2)
})

test('만나자마자는 처음만 2배이고 재발동은 처음의 절반이다', () => {
  const s = duel(team('golisopod'))
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp = 1e5
  s.cast(src)
  s.useSkill(src, 0.5)
  s.cast(src)
  const [first, again, second] = damages(s, 1)
  expect(first / second).toBeCloseTo(2)
  expect(again / first).toBeCloseTo(0.5)
})

test('베놈쇼크는 독에 2배, 병상첨병은 상태이상 수만큼 세다', () => {
  const s = duel()
  const dst = s.fighters[1]
  dst.hp = dst.maxHp = 1e5
  use(s, skill('nihilego'))
  use(s, skill('chandelure'))
  s.addStatus(dst, 'poison', 1e9, 0)
  use(s, skill('nihilego'))
  use(s, skill('chandelure'))
  s.addStatus(dst, 'burn', 1e9, 0)
  use(s, skill('chandelure'))
  const [venom, hex, venom2, hex2, hex3] = damages(s, 1)
  expect(venom2 / venom).toBeCloseTo(2)
  expect(hex2 / hex).toBeCloseTo(1.5)
  expect(hex3 / hex).toBeCloseTo(2)
})

test('기가드레인과 우드혼은 입힌 피해의 절반을 회복한다', () => {
  for (const id of ['bellossom', 'sawsbuck']) {
    const s = duel(team(MELEE), team(MELEE, MELEE))
    const src = s.fighters[0]
    src.hp = 1
    use(s, skill(id))
    expect(src.hp - 1, id).toBeCloseTo((lost(s, 1) + lost(s, 2)) / 2)
  }
})

test('바늘미사일은 대상이 쓰러지면 다음 적에게 간다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE))
  s.fighters[1].hp = s.fighters[2].hp = 60
  use(s, skill('cacturne'))
  expect(s.foes('a')).toHaveLength(0)
})

test('파동탄은 쓰러뜨리면 기력 절반을 돌려받는다', () => {
  const s = duel(team('lucario'), team(MELEE, MELEE))
  const src = s.fighters[0]
  s.useSkill(src, 1)
  expect(src.mana).toBe(0)
  s.foes('a').forEach((f) => (f.hp = 1))
  s.useSkill(src, 1)
  expect(src.mana).toBe(src.stats.manaMax / 2)
})

test('무릎차기는 못 쓰러뜨리면 체력을 잃되 쓰러지지 않는다', () => {
  const s = duel(team('medicham'))
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp = 1e5
  s.useSkill(src, 1)
  expect(src.maxHp - src.hp).toBeCloseTo(src.maxHp * 0.03)
  src.hp = 5
  s.useSkill(src, 1)
  expect(src).toMatchObject({ alive: true, hp: 1 })
  dst.hp = 1
  src.hp = 100
  s.useSkill(src, 1)
  expect(src.hp).toBe(100)
})

test('하이드로펌프는 가장 먼 적을 노린다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const [, a, b, c] = s.fighters
  s.fighters[0].at = { r: 7, c: 3 }
  a.at = { r: 5, c: 3 }
  b.at = { r: 0, c: 3 }
  c.at = { r: 4, c: 3 }
  use(s, skill('kingdra'))
  expect([a, b, c].map((f) => f.hp < f.maxHp)).toEqual([false, true, false])
})

test('마그넷봄은 적이 쓰러지면 남은 폭탄이 다음 적에게 간다', () => {
  const s = duel(team('genesect'), team(MELEE, MELEE))
  const [src, first, second] = s.fighters
  s.targetOf(src)
  const [main, other] = src.target === first.id ? [first, second] : [second, first]
  main.hp = 1
  s.useSkill(src, 1)
  expect(main.alive).toBe(false)
  expect(lost(s, other.id)).toBeCloseTo(4 * SKILLS.genesect.steps[0].physical!)
})

test('10만볼트와 거대해머는 대상과 다른 적을 다른 세기로 때린다', () => {
  for (const [id, count] of [['raichu', 2], ['tinkaton', 1]] as const) {
    const s = duel(team(MELEE), team(MELEE, MELEE, MELEE, MELEE))
    const [src, main, ...rest] = s.fighters
    src.at = { r: 5, c: 0 }
    main.at = { r: 4, c: 0 }
    rest.forEach((f, i) => (f.at = { r: 4, c: 1 + i * 2 }))
    use(s, skill(id))
    const hit = rest.filter((f) => f.hp < f.maxHp)
    expect(hit, id).toHaveLength(count)
    for (const f of hit) expect(lost(s, f.id) / lost(s, main.id), id).toBeCloseTo(0.5)
  }
})

test('헤비봄버는 자신의 최대 체력만큼 아프다', () => {
  const s = duel(team('golurk'))
  const src = s.fighters[0]
  s.useSkill(src, 1)
  expect(lost(s, 1)).toBeCloseTo(src.maxHp * SKILLS.golurk.steps[0].physicalBy!.hp!)
  expect(src.shield).toBeGreaterThan(0)
})

test('독 시너지가 없어도 독은 1중첩에 정한 만큼 아프다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const [, a, weak, immune] = s.fighters
  s.fighters[0].at = { r: 3, c: 3 }
  ;[a, weak, immune].forEach((f, i) => (f.at = { r: 2, c: 2 + i }))
  s.addStatus(weak, 'poison', 1e9, 1)
  s.addStatus(immune, 'immune', 1e9, 0)
  use(s, skill('clodsire'))
  expect(a.stacks.poison).toBe(EFFECT.poisonMaxStacks)
  const before = a.hp
  wait(s, 1.1)
  expect(before - a.hp).toBeCloseTo(EFFECT.poisonMaxStacks * EFFECT.skillPoison)
  expect(weak.maxHp - weak.hp).toBeCloseTo(EFFECT.poisonMaxStacks * EFFECT.skillPoison)
  expect(immune.hp).toBe(immune.maxHp)
})

test('트라이어택은 셋에게 화상, 감속, 기절을 하나씩 건다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  use(s, skill('porygon-z'))
  const got = s.foes('a').map((f) => Object.keys(f.statuses).join())
  expect(got.sort()).toEqual(['burn', 'slow', 'stun'])
})

test('우드해머와 이판사판태클은 자신도 다친다', () => {
  for (const id of ['abomasnow', 'wyrdeer']) {
    const s = duel(team(id))
    s.useSkill(s.fighters[0], 1)
    expect(lost(s, 1), id).toBeCloseTo(SKILLS[id].steps[0].physical!)
    expect(lost(s, 0), id).toBeCloseTo(s.fighters[0].maxHp * 0.03)
    expect(s.has(s.fighters[1], 'stun'), id).toBe(id === 'abomasnow')
  }
})

test('공간절단은 적이 가장 많은 두 줄을 벤다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE, MELEE))
  s.fighters[0].at = { r: 7, c: 0 }
  const rows = [6, 1, 2, 1]
  s.foes('a').forEach((f, i) => (f.at = { r: rows[i], c: i }))
  use(s, skill('palkia'))
  expect(s.foes('a').map((f) => f.hp < f.maxHp)).toEqual([false, true, true, true])
})

test('다이아스톰은 자신과 옆 칸 아군만 지킨다', () => {
  const s = duel(team(MELEE, MELEE, MELEE))
  use(s, skill('diancie'))
  expect(s.team('a').map((f) => f.shield > 0)).toEqual([true, true, false])
})

test('악마의키스는 가장 센 둘을 고른다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const [, a, b, c] = s.fighters
  a.stats.atk = 90
  b.stats.spAtk = 200
  use(s, skill('jynx'))
  expect([a, b, c].map((f) => s.has(f, 'stun'))).toEqual([true, true, false])
})

test('플레어드라이브는 화상을 입히고 자신도 다치지만 쓰러지지 않는다', () => {
  const s = duel()
  const [src, dst] = s.fighters
  use(s, skill('infernape'))
  expect(src.maxHp - src.hp).toBeCloseTo(src.maxHp * 0.03)
  expect(dst.statuses.burn!.power).toBe(EFFECT.skillBurn)
  src.hp = 2
  dst.hp = dst.maxHp
  use(s, skill('infernape'))
  expect(src.hp).toBe(1)
})

test('껍질에숨기는 4초 뒤 방어가 돌아오고, 겹쳐 써도 한 번만 오른다', () => {
  const s = duel(team('blastoise'))
  const [src] = s.fighters
  s.useSkill(src, 1)
  s.useSkill(src, 1)
  expect(s.statOf(src, 'def')).toBe(30)
  wait(s, 3.9)
  expect(s.statOf(src, 'def')).toBe(30)
  wait(s, 0.2)
  expect(s.statOf(src, 'def')).toBe(0)
})

test('능력치 변화가 실제 피해와 공격 간격에 들어간다', () => {
  const s = duel(team(MELEE, MELEE))
  const [src, ally, dst] = s.fighters
  const slow = s.attackTicks(ally)
  use(s, skill('pelipper'))
  expect(s.attackTicks(ally)).toBeLessThan(slow)
  s.addMod(dst, 'x', { stat: 'def', add: 100 })
  s.hit(src, dst, 100, 'physical')
  expect(lost(s, dst.id)).toBeCloseTo(50)
})

test('불꽃춤은 쓸 때마다 특공이 쌓인다', () => {
  const s = duel(team('volcarona'))
  s.useSkill(s.fighters[0], 1)
  s.useSkill(s.fighters[0], 1)
  wait(s, 10)
  expect(s.statOf(s.fighters[0], 'spAtk')).toBeCloseTo(130)
})

test('도우미는 가장 센 아군 둘만 돕는다', () => {
  const s = duel(team(MELEE, MELEE, MELEE))
  const [weak, a, b] = s.fighters
  a.stats.atk = 90
  b.stats.spAtk = 200
  use(s, skill('magearna'))
  expect([weak, a, b].map((f) => f.mods.length > 0)).toEqual([false, true, true])
  const [atk, spAtk] = SKILLS.magearna.steps[0].mods!
  expect(s.statOf(a, 'atk')).toBeCloseTo(90 * (1 + atk.mult!))
  expect(s.statOf(b, 'spAtk')).toBeCloseTo(200 * (1 + spAtk.mult!))
})

test('바디프레스는 방어가 높을수록 아프다', () => {
  const s = duel(team('aggron'))
  const [src] = s.fighters
  s.fighters[1].hp = s.fighters[1].maxHp = 1e5
  s.useSkill(src, 1)
  src.mods = []
  src.stats.def = 100
  s.useSkill(src, 1)
  const [plain, hard] = damages(s, 1)
  expect(hard - plain).toBeCloseTo(100 * SKILLS.aggron.steps[0].physicalBy!.def!)
})

test('방어형의 보호막과 회복은 적힌 능력치를 따르고, 별이 오르면 그만큼 커진다', () => {
  for (const [id, stat] of [['blastoise', 'def'], ['rhyperior', 'def'], ['turtonator', 'def'], ['diancie', 'spDef'], ['scrafty', 'spDef']] as const) {
    const gain = (star: Star) => {
      const s = duel(team([id, star]))
      const [src] = s.fighters
      s.useSkill(src, 1)
      const plain = src.shield
      src.shield = 0
      src.mods = []
      src.stats[stat] = 100
      s.useSkill(src, 1)
      return src.shield - plain
    }
    expect(gain(1), id).toBeGreaterThan(10)
    expect(gain(2) / gain(1), id).toBeCloseTo(1.8)
  }
  const heal = (spDef: number) => {
    const s = duel(team('pachirisu'))
    const [src] = s.fighters
    src.maxHp = 1e5
    src.hp = 1
    src.stats.spDef = spDef
    s.useSkill(src, 1)
    return src.hp - 1
  }
  expect(heal(100) - heal(0)).toBeCloseTo(100 * SKILLS.pachirisu.steps.find((x) => x.healBy)!.healBy!.spDef!)
  for (const id of ['aurorus', 'swampert', 'clodsire']) {
    const s = duel(team(id))
    const [src] = s.fighters
    s.useSkill(src, 1)
    const plain = src.shield
    src.maxHp *= 2
    src.shield = 0
    s.useSkill(src, 1)
    const { hp } = SKILLS[id].steps.find((x) => x.shieldBy)!.shieldBy!
    expect(src.shield - plain, id).toBeCloseTo((src.maxHp / 2) * hp!)
  }
})

test('베놈트랩은 이미 독에 걸려 있던 적만 약하게 한다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE))
  const [, clean, sick] = s.fighters
  s.addPoison(sick, 1, EFFECT.skillPoison, null)
  use(s, skill('salazzle'))
  expect(s.statOf(clean, 'atk')).toBe(clean.stats.atk)
  expect(s.statOf(sick, 'atk')).toBeCloseTo(sick.stats.atk * 0.75)
  expect([clean, sick].map((f) => f.stacks.poison)).toEqual([3, 4])
})

test('분신의 능력치 변화는 원본에 번지지 않는다', () => {
  const s = duel()
  const src = s.fighters[0]
  s.addClone(src, { r: 7, c: 6 }, 0.3)
  s.addMod(s.fighters.at(-1)!, 'x', { stat: 'def', add: 50 })
  expect(s.statOf(src, 'def')).toBe(0)
})

test('면역이면 나쁜 변화를 받지 않고, 걸린 것도 풀린다', () => {
  const s = duel()
  const dst = s.fighters[1]
  s.addMod(dst, 'x', { stat: 'atk', mult: -0.5 })
  s.addMod(dst, 'y', { stat: 'def', add: 10 })
  s.addStatus(dst, 'immune', 1e9, 0)
  expect(s.statOf(dst, 'atk')).toBe(dst.stats.atk)
  s.addMod(dst, 'x', { stat: 'atk', mult: -0.5 })
  expect(s.statOf(dst, 'atk')).toBe(dst.stats.atk)
  expect(s.statOf(dst, 'def')).toBe(10)
})

test('게으름피우기는 3초에 걸쳐, 희망사항은 2초 뒤에 회복한다', () => {
  const slow = duel(team('slowbro'))
  slow.fighters[0].hp = 1
  slow.useSkill(slow.fighters[0], 1)
  wait(slow, 1.1)
  const { heal, healBy } = SKILLS.slowbro.steps[0]
  const once = heal! + healBy!.hp! * slow.fighters[0].maxHp
  expect(slow.fighters[0].hp - 1).toBeCloseTo(once)
  wait(slow, 2)
  expect(slow.fighters[0].hp - 1).toBeCloseTo(once * 3)

  const wish = duel(team('sylveon', MELEE, MELEE, MELEE, MELEE))
  const [src, a, b, c, late] = wish.fighters
  ;[a, b, c].forEach((f) => (f.hp = 100))
  wish.useSkill(src, 1)
  wait(wish, 1.9)
  expect(a.hp).toBe(100)
  // 고르는 것은 2초 뒤다. 그사이 나은 둘 대신 새로 다친 유닛을 고친다.
  for (const f of [b, c]) f.hp = f.maxHp
  late.hp = 100
  wait(wish, 0.2)
  expect([a, late].map((f) => f.hp > 100)).toEqual([true, true])
})

test('씨뿌리기는 쓴 유닛이 쓰러져도 피해는 가고 회복은 없다', () => {
  const s = duel(team('venusaur', MELEE))
  const [src, , dst] = s.fighters
  src.hp = 100
  s.useSkill(src, 1)
  wait(s, 1.1)
  const each = lost(s, dst.id)
  expect(each).toBeGreaterThan(0)
  // 방어를 0으로 둔 시험이라 쓸 때의 회복은 없다.
  expect(src.hp - 100).toBeCloseTo(each)
  s.defeat(src)
  wait(s, 4)
  expect(lost(s, dst.id)).toBeCloseTo(each * 4)
  expect(src.hp).toBe(0)
})

test('이어지는 기술의 대상이나 쓴 유닛이 먼저 쓰러져도 규칙을 지킨다', () => {
  for (const id of ['slowbro', 'venusaur', 'hydrapple', 'sylveon'])
    for (const dead of [0, 2]) {
      const s = new Sim(team(id, MELEE), team(MELEE, MELEE), 1)
      s.fighters[0].hp = 100
      s.useSkill(s.fighters[0], 1)
      s.defeat(s.fighters[dead])
      while (!s.winner) s.step()
      expect(violations(s.events), `${id} ${dead}`).toEqual([])
    }
})

test('시럽봄은 1초마다 10%씩 더 느려진다', () => {
  const s = duel(team('hydrapple'))
  s.useSkill(s.fighters[0], 1)
  const seen = [1, 2, 3, 4].map((_, i) => {
    wait(s, i ? 1 : 1.05)
    return s.fighters[1].statuses.slow?.power
  })
  seen.forEach((p, i) => expect(p).toBeCloseTo(0.1 * (i + 1)))
})

test('치근거리기는 다음 공격 한 번만 막고 화상은 막지 않는다', () => {
  const s = duel(team('mimikyu'))
  const [src, foe] = s.fighters
  s.useSkill(src, 1)
  s.hit(null, src, 10, 'true')
  expect(lost(s, 0)).toBeCloseTo(10)
  s.hit(foe, src, 50, 'physical')
  expect(lost(s, 0)).toBeCloseTo(10)
  s.hit(foe, src, 50, 'physical')
  expect(lost(s, 0)).toBeCloseTo(60)
})

test('트랩셸은 옆에서 때린 적만 다치게 하고 끝없이 되돌리지 않는다', () => {
  const s = duel(team('turtonator'), team('turtonator', MELEE))
  const [src, near, far] = s.fighters
  src.at = { r: 4, c: 3 }
  near.at = { r: 3, c: 3 }
  far.at = { r: 1, c: 3 }
  s.useSkill(src, 1)
  s.useSkill(near, 1)
  s.attack(far, src)
  expect(lost(s, far.id)).toBe(0)
  const shield = near.shield
  s.attack(near, src)
  expect(shield - near.shield).toBeCloseTo(SKILLS.turtonator.steps[0].thorns!.special)
  wait(s, 3.1)
  const after = near.shield
  s.attack(near, src)
  expect(near.shield).toBe(after)
})

test('번개펀치 동안 공격이 더 아프고 기력이 차지 않는다', () => {
  const s = duel(team('electivire'))
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp = 1e5
  s.cast(src)
  s.attack(src, dst)
  expect(damages(s, dst.id).some((d) => Math.abs(d - SKILLS.electivire.steps[0].onHit!.physical * RARE) < 0.01)).toBe(true)
  expect(src.mana).toBe(0)
  wait(s, 5.1)
  s.attack(src, dst)
  expect(src.mana).toBeGreaterThan(0)
})

test('섀도스틸은 보호막과 공격력을 옮긴다', () => {
  const s = duel(team('marshadow'))
  const [src, dst] = s.fighters
  s.addShield(dst, 100, { from: null, cause: 'skill' })
  const [mine, theirs] = [s.statOf(src, 'atk'), s.statOf(dst, 'atk')]
  s.useSkill(src, 1)
  expect([src.shield, dst.shield]).toEqual([100, 0])
  expect(s.statOf(dst, 'atk')).toBeCloseTo(theirs * 0.8)
  expect(s.statOf(src, 'atk')).toBeCloseTo(mine + theirs * 0.2)
})

const FULL = Array.from({ length: 28 }, () => MELEE)

test('자리를 옮기는 기술은 판이 가득 차도 겹치지 않고 피해는 들어간다', () => {
  for (const id of ['swellow', 'emolga', 'dhelmise', 'pangoro', 'lopunny', 'dragonite']) {
    const s = duel(team(...FULL), team(...FULL))
    use(s, skill(id))
    wait(s, 1.1)
    expect(violations([...s.events, { t: s.tick, k: 'end', winner: 'draw' }]), id).toEqual([])
    expect(s.foes('a').some((f) => f.hp < f.maxHp) || s.foes('a').length < 28, id).toBe(true)
  }
})

test('제비반환은 가장 약한 적 옆으로 날아간다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const [src, a, b, weak] = s.fighters
  src.at = { r: 7, c: 0 }
  ;[a, b, weak].forEach((f, i) => (f.at = { r: 3 - i, c: 6 - i }))
  weak.hp = 300
  use(s, skill('swellow'))
  expect(distance(src.at, weak.at)).toBe(1)
  expect(weak.hp).toBeLessThan(300)
  expect(s.targetOf(src)).toBe(weak)
})

test('앵커샷은 4칸 안의 가장 먼 적을 앞으로 끌어온다', () => {
  const s = duel(team(MELEE), team(MELEE, MELEE, MELEE))
  const [src, near, back, tooFar] = s.fighters
  src.at = { r: 5, c: 3 }
  near.at = { r: 4, c: 3 }
  back.at = { r: 1, c: 3 }
  tooFar.at = { r: 0, c: 6 }
  use(s, skill('dhelmise'))
  expect(distance(src.at, back.at)).toBe(1)
  expect(s.has(back, 'stun')).toBe(true)
  expect(tooFar.at).toEqual({ r: 0, c: 6 })
})

test('배대뒤치기는 상대 진영 뒤쪽으로 던지고 떨어진 곳을 기절시킨다', () => {
  for (const mine of [0, 1]) {
    const s = duel(team(MELEE), team(MELEE, MELEE))
    const src = s.fighters[mine]
    const [dst] = s.foes(src.side)
    src.at = { r: 4 - mine, c: 3 }
    dst.at = { r: 3 + mine, c: 3 }
    const from = dst.at.r
    use(s, skill('pangoro'), src.id)
    expect((dst.at.r - from) * (dst.side === 'b' ? -1 : 1)).toBe(3)
    expect(s.has(dst, 'stun')).toBe(true)
    expect(src.shield).toBeGreaterThan(0)
  }
})

test('면역인 적은 끌려가거나 던져지지 않는다', () => {
  const s = duel()
  const [src, dst] = s.fighters
  src.at = { r: 5, c: 3 }
  dst.at = { r: 2, c: 3 }
  s.addStatus(dst, 'immune', 1e9, 0)
  use(s, skill('dhelmise'))
  use(s, skill('pangoro'))
  expect(dst.at).toEqual({ r: 2, c: 3 })
})

test('애크러뱃 뒤에는 적과 더 멀다', () => {
  const s = duel()
  const [src, dst] = s.fighters
  src.at = { r: 4, c: 3 }
  dst.at = { r: 3, c: 3 }
  use(s, skill('emolga'))
  expect(distance(src.at, dst.at)).toBe(3)
})

test('날따름은 3초간 자신만 때리게 하고 쓰러지면 풀린다', () => {
  const s = duel(team('pachirisu', MELEE))
  const [src, other, dst] = s.fighters
  src.at = { r: 5, c: 3 }
  other.at = { r: 4, c: 3 }
  dst.at = { r: 3, c: 3 }
  expect(s.targetOf(dst)).toBe(other)
  s.useSkill(src, 1)
  expect(s.targetOf(dst)).toBe(src)
  s.defeat(src)
  expect(s.targetOf(dst)).toBe(other)
})

test('뿌리박기에 묶인 적은 걷지 못하지만 닿는 적은 때린다', () => {
  const s = duel(team('cradily', MELEE))
  const [src, near, dst] = s.fighters
  src.at = { r: 5, c: 3 }
  near.at = { r: 7, c: 0 }
  dst.at = { r: 3, c: 3 }
  src.hp = 100
  s.useSkill(src, 1)
  dst.nextAttack = 0
  near.nextAttack = 1e9
  for (let i = 0; i < seconds(1.1); i++) s.step()
  expect(dst.at).toEqual({ r: 3, c: 3 })
  expect(src.hp - 100).toBeCloseTo(src.maxHp * SKILLS.cradily.steps[1].healBy!.hp!)
  near.at = { r: 4, c: 3 }
  for (let i = 0; i < seconds(1); i++) s.step()
  expect(s.events.some((e) => e.k === 'attack' && e.id === dst.id)).toBe(true)
})

test('역린은 끝날 때까지 면역이고 끝나면 1초 기절한다', () => {
  const s = duel(team('dragonite'))
  const [src, dst] = s.fighters
  dst.hp = dst.maxHp = 1e5
  s.cast(src)
  s.addStatus(src, 'stun', 30, 0)
  expect(s.has(src, 'stun')).toBe(false)
  wait(s, 2.95)
  expect(s.has(src, 'stun')).toBe(false)
  wait(s, 0.1)
  expect(s.has(src, 'stun')).toBe(true)
  expect(damages(s, dst.id)).toHaveLength(6)
})

test('뛰어오르기 동안 피해를 받지 않고 내려오며 때린다', () => {
  const s = duel(team('lopunny'))
  const [src, dst] = s.fighters
  s.useSkill(src, 1)
  s.hit(dst, src, 100, 'physical')
  expect(lost(s, 0)).toBe(0)
  expect(lost(s, 1)).toBe(0)
  wait(s, 1.05)
  expect(lost(s, 1)).toBeCloseTo(340 * RARE)
  expect(s.has(dst, 'stun')).toBe(true)
})

test('탁쳐서떨구기는 기력을 0 아래로 깎지 않는다', () => {
  const s = duel()
  s.fighters[1].mana = 5
  s.fighters[1].hp = s.fighters[1].maxHp = 1e6
  use(s, skill('scrafty'))
  expect(s.fighters[1].mana).toBe(0)
})

test('63계열 모두 서로 다른 기술이 있고 임시 기술이 없다', () => {
  expect(new Set(UNITS.map((u) => u.skill.name)).size).toBe(63)
  expect(Object.keys(SKILLS).sort()).toEqual(UNITS.map((u) => u.id).sort())
  expect(UNITS.every((u) => u.skill === SKILLS[u.id])).toBe(true)
})

test('아군을 돕는 기술은 물과 페어리만 가진다', () => {
  const helps: Aim[] = ['allies', 'lowAllies', 'strongAllies', 'besideAllies']
  for (const u of UNITS)
    if (u.skill.steps.some((x) => helps.includes(x.aim)))
      expect(u.types.some((t) => t === 'water' || t === 'fairy'), u.id).toBe(true)
})

test('기술마다 모든 별, 재발동, 넓어진 범위에서 규칙을 지킨다', () => {
  for (const u of UNITS)
    for (const star of [1, 2, 3] as const) {
      const mine = team(u.id, MELEE, 'lapras', 'pelipper', 'swampert')
      mine.units.forEach((x) => (x.star = star))
      const s = new Sim(mine, team('infernape', 'charizard', u.id, 'golurk', 'kingdra'), star)
      for (let t = 0; t < 3; t++) {
        const f = s.fighters[0]
        if (f.alive) castSkill(s, f, 1, 1)
        if (f.alive) castSkill(s, f, 0.5, 1)
        for (let i = 0; i < 20 && !s.winner; i++) s.step()
      }
      while (!s.winner) s.step()
      expect(violations(s.events), `${u.id} ${star}`).toEqual([])
      expect(s.fighters.every((f) => [f.hp, f.shield, f.mana].every(Number.isFinite)), `${u.id} ${star}`).toBe(true)
    }
})

test('도발당한 적은 다른 적 곁을 맴돌지 않고 도발한 유닛에게 간다', () => {
  const s = duel(team('pachirisu', MELEE))
  const [src, other, dst] = s.fighters
  src.at = { r: 5, c: 3 }
  dst.at = { r: 3, c: 3 }
  other.at = { r: 3, c: 2 }
  other.nextAttack = src.nextAttack = 1e9
  s.useSkill(src, 1)
  for (let i = 0; i < seconds(2); i++) s.step()
  expect(s.events.some((e) => e.k === 'attack' && e.id === dst.id && e.target === src.id)).toBe(true)
})

test('효과를 막은 유닛은 도발의 상대도 바뀌지 않는다', () => {
  const s = duel(team('pachirisu', 'pachirisu'))
  const [a, b, dst] = s.fighters
  dst.at = { r: 4, c: 1 }
  s.useSkill(a, 1)
  dst.stacks.ward = 1
  s.useSkill(b, 1)
  expect(s.targetOf(dst)).toBe(a)
})

test('기술이 거는 독과 화상도 시너지 단계를 따른다', () => {
  const s = duel(team('salazzle'))
  const [src, dst] = s.fighters
  s.tiers.a.poison = 3
  s.useSkill(src, 1)
  expect(dst.statuses.poison!.power).toBe(SYNERGIES.poison.values[2])
  const f = duel(team('charizard'))
  f.tiers.a.fire = 3
  f.useSkill(f.fighters[0], 1)
  expect(f.fighters[1].statuses.burn!.power).toBe(SYNERGIES.fire.values[2])
})

test('공중에 뜬 이어롭에게는 기절, 던지기, 기력 깎기가 닿지 않는다', () => {
  const s = duel(team('lopunny'))
  const [src, foe] = s.fighters
  s.useSkill(src, 1)
  src.mana = 30
  const at = src.at
  for (const id of ['chatot', 'pangoro', 'scrafty', 'marshadow', 'scovillain']) use(s, skill(id), foe.id)
  expect([src.at, src.mana, Object.keys(src.statuses), src.mods]).toEqual([at, 30, ['invuln'], []])
})

test('뛰어오른 사이 대상이 쓰러지면 다른 적에게 내려온다', () => {
  const s = duel(team('lopunny'), team(MELEE, MELEE))
  const [src, near, far] = s.fighters
  far.at = { r: 0, c: 6 }
  s.useSkill(src, 1)
  s.defeat(near)
  wait(s, 1.1)
  expect(lost(s, far.id)).toBeGreaterThan(0)
})

test('치근거리기가 막은 기술은 기절도 걸지 않고, 바늘은 한 발만 막는다', () => {
  const s = duel(team('mimikyu'))
  const [src, foe] = s.fighters
  s.useSkill(src, 1)
  use(s, skill('sableye'), foe.id)
  expect([lost(s, 0), s.has(src, 'stun')]).toEqual([0, false])
  s.useSkill(src, 1)
  use(s, skill('cacturne'), foe.id)
  expect(damages(s, 0)).toHaveLength(4)
})

test('섀도스틸은 공격력을 빼앗기 전의 힘으로 때린다', () => {
  const s = duel(team('marshadow'))
  s.fighters[1].hp = s.fighters[1].maxHp = 1e5
  s.useSkill(s.fighters[0], 1)
  expect(lost(s, 1)).toBeCloseTo(SKILLS.marshadow.steps[0].physical!)
})

test('뿌리박기는 나중에 다가온 적도 묶고 때린다', () => {
  const s = duel(team('cradily'))
  const [src, dst] = s.fighters
  src.at = { r: 7, c: 0 }
  dst.at = { r: 0, c: 6 }
  s.useSkill(src, 1)
  dst.at = { r: 6, c: 0 }
  wait(s, 1.05)
  expect(lost(s, 1)).toBeCloseTo(50 * RARE)
  expect(s.has(dst, 'root')).toBe(true)
  wait(s, 3.3)
  expect(s.has(dst, 'root')).toBe(false)
})

test('각성하며 차는 기력은 이어지는 기술 중에도 찬다', () => {
  const s = duel(team('turtonator'))
  const [src] = s.fighters
  s.tick = seconds(EFFECT.dragonAwake) - 10
  s.useSkill(src, 1)
  s.tick += 10
  TYPE_EFFECTS.dragon.onTick!(s, 'a', 3, [src])
  expect(src.mana).toBe(src.stats.manaMax)
})

test('범위가 넓어진 역린은 한 번에 한 번만 뛴다', () => {
  const s = duel(team('dragonite'), team(MELEE, MELEE, MELEE))
  const [src, ...foes] = s.fighters
  src.at = { r: 7, c: 0 }
  foes.forEach((f, i) => (f.at = { r: 2, c: 2 + i }))
  castSkill(s, src, 1, 1)
  wait(s, 0.55)
  expect(s.events.filter((e) => e.k === 'move' && e.id === src.id)).toHaveLength(1)
})

test('늦게 일어나는 기술도 닿는 순간 화면에 알린다', () => {
  for (const [id, secs] of [['sylveon', 2.05], ['lopunny', 1.05]] as const) {
    const s = duel(team(id))
    s.useSkill(s.fighters[0], 1)
    const before = s.events.filter((e) => e.k === 'cast').length
    wait(s, secs)
    expect(s.events.filter((e) => e.k === 'cast').length, id).toBe(before + 1)
  }
})

test('뛰어오른 사이 대상이 쓰러지면 새로 고른 대상을 맨 앞에 적는다', () => {
  const s = duel(team('lopunny'), team(MELEE, MELEE, MELEE))
  const [src, ...foes] = s.fighters
  src.stats.range = 9
  src.target = foes[0].id
  use(s, skill('lopunny'))
  foes[0].alive = false
  src.target = foes[2].id
  wait(s, 1.1)
  const slam = s.events.filter((e) => e.k === 'cast').at(-1)!
  expect(slam).toMatchObject({ again: true })
  expect(slam.targets[0]).toBe(foes[2].id)
})

test('희망사항은 쓴 유닛이 쓰러져도 회복할 때 사건을 낸다', () => {
  const s = duel(team('sylveon', MELEE), team(MELEE))
  use(s, skill('sylveon'))
  s.fighters[0].alive = false
  s.fighters[1].hp = 1
  wait(s, 2.1)
  expect(s.events.filter((e) => e.k === 'cast' && e.again)).toHaveLength(1)
})

test('5코스트는 3성이 되면 강화된 기술로 적 전체를 때린다', () => {
  const fives = UNITS.filter((u) => u.cost === 5)
  expect(Object.keys(ULTIMATES).sort()).toEqual(fives.map((u) => u.id).sort())
  for (const { id } of fives) {
    const hurt = () => {
      const s = duel(team([id, 3]), team(MELEE, MELEE, MELEE, MELEE, MELEE, MELEE, MELEE, MELEE))
      const foes = s.fighters.slice(1)
      for (const f of foes) f.hp = f.maxHp = 1e6
      s.useSkill(s.fighters[0], 1)
      wait(s, 4.5)
      return foes.filter((f) => f.hp < f.maxHp).length
    }
    expect(hurt(), id).toBe(8)
    expect(skillOf({ defId: id, star: 2 }), id).toBe(SKILLS[id])
  }
})

test('강화된 치근거리기는 적 전체를 때리고, 다음 공격 한 번을 막는다', () => {
  const s = duel(team(['mimikyu', 3]), team(MELEE, MELEE, MELEE))
  for (const f of s.fighters.slice(1)) f.hp = f.maxHp = 1e6
  s.useSkill(s.fighters[0], 1)
  wait(s, 1.2)
  for (const f of s.fighters.slice(1)) expect(f.hp).toBeLessThan(1e6)
  expect(s.fighters[0].stacks.block).toBe(1)
})

test('강화된 배대뒤치기는 적을 모두 뒤로 던지고 자리가 겹치지 않는다', () => {
  const s = duel(team(['pangoro', 3]), team(MELEE, MELEE, MELEE, MELEE))
  const before = s.fighters.slice(1).map((f) => f.at.r)
  for (const f of s.fighters.slice(1)) f.hp = f.maxHp = 1e6
  s.useSkill(s.fighters[0], 1)
  wait(s, 1.5)
  s.fighters.slice(1).forEach((f, i) => expect(f.at.r).toBeLessThan(before[i]))
  expect(violations([...s.events, { t: s.tick, k: 'end', winner: 'draw' }])).toEqual([])
})

test('힘을 모으는 강화된 기술을 써도 물 시너지의 기력은 찬다', () => {
  const after = (star: 2 | 3) => {
    const s = new Sim(team(['palkia', star], 'blastoise'), team(MELEE), 1)
    s.cast(s.fighters[0])
    return s.fighters[0].mana
  }
  expect(after(2)).toBeGreaterThan(0)
  expect(after(3)).toBe(after(2))
})

test('방어나 특수방어를 따르는 기술은 그 능력치만큼, 별마다 정한 배율로 한 번만 세진다', () => {
  const ids = UNITS.filter((u) => u.skill.steps.some((x) => [x.physicalBy, x.healBy, x.shieldBy].some((by) => by?.def || by?.spDef))).map((u) => u.id)
  expect(ids).toHaveLength(16)
  /** 쓴 직후와 5초 안에 자신이 얻은 것과 적이 물리로 받은 것 */
  const power = (id: string, star: Star, armor: number) => {
    const s = duel(team([id, star]))
    const [src, dst] = s.fighters
    src.stats.def = src.stats.spDef = armor
    src.maxHp = dst.maxHp = dst.hp = 1e7
    src.hp = 1
    s.useSkill(src, 1)
    wait(s, 4.1)
    return s.events.reduce((n, e) => n + (e.k === 'hp' && e.by?.from === src.id && e.by.cause === 'skill' ? e.by.amount : 0), 0)
  }
  for (const id of ids)
    for (const star of [1, 2] as const) {
      const steps = unitDef(id).skill.steps
      const rate = steps.reduce((n, x) => n + [x.physicalBy, x.healBy, x.shieldBy].reduce((m, by) => m + (by?.def ?? 0) + (by?.spDef ?? 0), 0) * (x.repeat?.times ?? 1), 0)
      const gained = (power(id, star, 100) - power(id, star, 0)) / 100 / starScale(star, unitDef(id).cost)
      expect(gained, `${id} ${star}성`).toBeCloseTo(rate, 1)
    }
})
