import { expect, test } from 'vitest'
import { UNITS, unitDef } from '../../data/units'
import { skillText } from '../skillText'
import type { SkillStep, Unit } from '../types'
import { Sim } from './sim'
import { runSkill } from './skills'
import { team } from './testkit'

const MELEE = UNITS[0].id

/** 방어가 없는 두 편. 치명타와 시너지 없이 기술만 본다. */
function duel(a = team(MELEE), b = team(MELEE)): Sim {
  const s = new Sim(a, b, 1)
  for (const f of s.fighters) f.stats.def = f.stats.spDef = 0
  return s
}
const lost = (s: Sim, id: number) => s.fighters[id].maxHp - s.fighters[id].hp
const use = (s: Sim, steps: SkillStep[], id = 0) => runSkill(s, s.fighters[id], steps, 1, 0)

test('설명에 적힌 수치는 실제 단계의 수치와 같다', () => {
  const numbers = (list: number[]) => [...new Set(list)].sort((a, b) => a - b)
  for (const u of UNITS) {
    const shown = [...u.skill.text.matchAll(/\{[ps](\d+)\}/g)].map((m) => Number(m[1]))
    const real = u.skill.steps.flatMap((x) => [x.physical, x.special, x.heal, x.shield]).filter((n) => n !== undefined)
    expect(numbers(shown), u.id).toEqual(numbers(real))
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

test('노릴 적이 없으면 아무 일도 하지 않는다', () => {
  const s = duel(team(MELEE), team())
  use(s, [{ aim: 'target', special: 10 }, { aim: 'self', shield: 30 }])
  expect(s.events.some((e) => e.k === 'cast')).toBe(false)
  expect(s.fighters[0].shield).toBe(0)
})

test('설명은 별과 아이템을 반영한 값을 보여 준다', () => {
  const unit: Unit = { uid: 1, defId: MELEE, star: 2, items: ['spAtk'], pos: { zone: 'bench', slot: 0 } }
  const plain = skillText({ ...unit, star: 1, items: [] })
  expect(plain).not.toMatch(/[{}]/)
  expect(plain).toContain(unitDef(MELEE).skill.text.match(/\d+/)![0])
  expect(skillText(unit)).not.toBe(plain)
})
