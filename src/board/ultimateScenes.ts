import { unitDef } from '../data/units'
import type { BattleEvent } from '../game/types'
import type { UnitView } from './player'
import type { Palette } from './SkillFx'
import { type Fx, PI, SCENES, type Scene, cut, drain, floor, guard, impact, near, p, rise, rocks, round, times, weaken } from './skillScenes'

/** 판의 가운데와 너비. 강화된 기술은 판 전체를 쓴다. */
const MID = { x: 0, z: 0 }
const WIDE = 13
const middle = (foes: UnitView[]) =>
  foes.length ? { x: foes.reduce((n, f) => n + f.x, 0) / foes.length, z: foes.reduce((n, f) => n + f.z, 0) / foes.length } : MID

/** 여느 기술보다 크게 힘을 모은다: 넓은 고리, 하늘로 솟는 빛, 빨려드는 조각 */
const gather = (color: Palette) => (fx: Fx, me: UnitView, seconds: number) => {
  fx.add('charge', color, p(me, 0.8), { life: seconds, w: 2.8 })
  times(2, (i) => fx.add('ring', color, floor(me), { delay: i * 0.1, life: seconds, w: 5 - i * 1.6 }))
  fx.add('beam', color, p(me, 0.1), { life: seconds, w: 0.3, to: p(me, 7) })
  times(8, (i) => fx.add('orb', color, round(me, i, 8, 2.6, 0.2), { life: seconds, w: 0.4, to: p(me, 0.8), arc: 0.5 }))
}

/** 5코스트 3성의 강화된 기술. hit 은 힘을 모으는 모습, again 은 적 전체에 터지는 모습이다. */
export const ULTIMATE_SCENES: Record<string, Scene> = {
  dragonite: {
    color: 'dragon',
    shake: 0.12,
    wind: gather('dragon'),
    hit({ fx, me }) {
      times(3, (i) => fx.add('ring', 'dragon', floor(me), { delay: i * 0.12, life: 0.8, w: 5 + i * 3 }))
      times(8, (i) => fx.add('flame', 'dragon', round(me, i, 8, 1.6, 0.02), { life: 0.7, w: 0.8, h: 2 }))
      fx.add('bang', 'dragon', p(me, 1.7), { life: 0.6, w: 1.8 })
    },
    again({ fx, me, foes }) {
      // 판을 가로지르는 거대한 발톱 자국
      const at = middle(foes)
      const turn = Math.random() * 2 * PI
      times(3, (i) => fx.add('slash', i === 1 ? 'fire' : 'dragon', p(at, 0.7, (i - 1) * 0.9), { delay: i * 0.05, life: 0.34, w: 7.5, turn, spin: 1.2 }))
      times(4, (i) => fx.add('flame', 'dragon', near(me, 0.7, 0.02), { delay: i * 0.03, life: 0.35, w: 0.6, h: 1.3 }))
      for (const foe of foes) impact(fx, foe, 'dragon', 1.8, 0.06)
    },
  },
  palkia: {
    color: 'dragon',
    shake: 0.2,
    flash: 'fairy',
    wind: gather('fairy'),
    hit({ fx, me }) {
      // 금이 먼저 가고, 조각이 떠오른다.
      times(5, (i) => fx.add('beam', 'fairy', { x: -6.8, y: 0.1, z: -4.6 + i * 2.1 }, { delay: i * 0.14, life: 1.05 - i * 0.14, w: 0.05, to: { x: 6.8, y: 0.1, z: -5.2 + i * 2.1 } }))
      times(14, (i) => fx.add('gem', i % 2 ? 'dragon' : 'fairy', near(MID, 5.5, 0.1), { delay: i * 0.05, life: 0.8, w: 0.9, to: near(MID, 5.5, 2.4), spin: 3 }))
      fx.add('ring', 'dragon', floor(me), { life: 1, w: 7 })
    },
    again({ fx, foes }) {
      times(5, (i) => {
        const [from, to] = [{ x: -6.8, y: 0.2, z: -4.6 + i * 2.1 }, { x: 6.8, y: 0.2, z: -5.2 + i * 2.1 }]
        fx.add('beam', 'dragon', from, { delay: i * 0.05, life: 0.6, w: 0.5, to })
        fx.add('beam', 'fairy', from, { delay: i * 0.05, life: 0.6, w: 0.22, to })
      })
      fx.add('slash', 'fairy', p(MID, 0.8), { life: 0.45, w: WIDE, turn: 0.5 })
      fx.add('slash', 'dragon', p(MID, 0.8), { delay: 0.08, life: 0.45, w: WIDE, turn: 0.5 + PI })
      for (const foe of foes) {
        cut(fx, foe, 'fairy', { delay: 0.1, w: 2.4, turn: 0.4 })
        times(4, (i) => fx.add('gem', 'dragon', p(foe), { delay: 0.18, life: 0.7, w: 0.9, to: round(foe, i, 4, 1.4, 1.4), spin: 4 }))
      }
    },
  },
  electivire: {
    color: 'electric',
    shake: 0.08,
    wind: gather('electric'),
    hit({ fx, me, after }) {
      times(3, (i) => fx.add('ring', 'electric', floor(me), { delay: i * 0.12, life: 0.6, w: 4 + i * 3 }))
      for (const s of [-1, 1]) fx.add('fist', 'electric', p(me, 0.8, s * 0.9), { life: 0.8, w: 1.7, to: p(me, 1.7, s * 1.1) })
      times(3, (i) => fx.add('bolt', 'electric', p(me, 7, (i - 1) * 1.2), { life: 0.4, w: 0.22, to: p(me, 0.5) }))
      after(0.4, () => rise(fx, me, 'arrow', 'electric', 4))
    },
    again({ fx, me, foes }) {
      // 하늘에서 적마다 벼락이 떨어지고, 이웃한 적끼리 전기가 튄다.
      foes.forEach((foe, i) => {
        const delay = (i % 3) * 0.05
        fx.add('bolt', 'electric', p(foe, 7, Math.random() - 0.5), { delay, life: 0.3, w: 0.18, to: p(foe, 0.2) })
        fx.add('burst', 'electric', p(foe, 0.3), { delay: delay + 0.05, life: 0.28, w: 1.7 })
        fx.add('ring', 'electric', floor(foe), { delay: delay + 0.05, life: 0.35, w: 1.9 })
        if (i) fx.add('bolt', 'electric', p(foes[i - 1], 0.4), { delay: 0.12, life: 0.22, w: 0.07, to: p(foe, 0.4) })
      })
      for (const s of [-1, 1]) fx.add('bolt', 'electric', p(me, 0.4, s * 0.3), { life: 0.3, w: 0.12, to: p(me, 1.8, s * 1.1) })
    },
  },
  cradily: {
    color: 'grass',
    shake: 0.1,
    wind: gather('grass'),
    hit({ fx, me, foes, after }) {
      // 뿌리가 판 전체로 뻗고, 곳곳에서 솟는다.
      fx.add('crack', 'grass', floor(MID), { life: 1.5, w: WIDE })
      fx.add('ice', 'grass', p(me, 0.02, 0, 0.4), { life: 1.4, w: 3.4, h: 1.8 })
      times(12, (i) => fx.add('ice', 'grass', round(MID, i, 12, 3 + (i % 3) * 1.4, 0.02), { delay: 0.1 + (i % 4) * 0.08, life: 1.1, w: 1.8, h: 1.1 }))
      for (const foe of foes) fx.add('whip', 'grass', p(me, 0.1), { delay: 0.05, life: 0.8, w: 0.16, to: p(foe, 0.2) })
      for (const n of [1, 2, 3, 4]) after(n, () => rise(fx, me, 'plus', 'grass', 4))
    },
    again({ fx, me, foes }) {
      for (const foe of foes) {
        fx.add('ice', 'grass', p(foe, 0.02, 0, 0.35), { life: 0.9, w: 2, h: 1.4 })
        fx.add('whip', 'grass', p(foe, 0.1, -0.7), { life: 0.45, w: 0.12, to: p(foe, 1.3, 0.5) })
        if (me.alive) drain(fx, foe, me, 'grass', 2)
      }
    },
  },
  lopunny: {
    color: 'normal',
    jump: true,
    shake: 0.25,
    flash: 'normal',
    wind: gather('normal'),
    hit({ fx, me, foes, after }) {
      times(3, (i) => fx.add('ring', 'normal', floor(me), { delay: i * 0.06, life: 0.5, w: 3 + i }))
      fx.add('cloud', 'normal', p(me, 0.2), { life: 0.6, w: 3, h: 1.2 })
      times(5, (i) => fx.add('lance', 'normal', p(me, 0.2, (i - 2) * 0.4), { life: 0.35, w: 0.14, h: 1.6, to: p(me, 4, (i - 2) * 0.4) }))
      // 내려찍을 자리가 점점 좁아진다.
      const at = middle(foes)
      times(3, (i) => after(0.2 + i * 0.25, () => fx.add('ring', 'fighting', floor(at), { life: 0.35, w: 9 - i * 3 })))
    },
    again({ fx, foes }) {
      const at = middle(foes)
      fx.add('lance', 'fighting', p(at, 8), { life: 0.16, w: 1.5, h: 5, to: p(at, 0.2) })
      fx.add('crack', 'ground', floor(at), { delay: 0.08, life: 1.4, w: WIDE })
      times(3, (i) => fx.add('ring', i === 1 ? 'ground' : 'fighting', floor(at), { delay: 0.08 + i * 0.12, life: 0.6, w: 6 + i * 3.5 }))
      fx.add('burst', 'fighting', p(at, 0.6), { delay: 0.08, life: 0.45, w: 6 })
      times(10, (i) => fx.add('cloud', 'ground', round(at, i, 10, 1.2, 0.2), { delay: 0.1, life: 0.7, w: 1.8, h: 0.8, to: round(at, i, 10, 5, 0.3) }))
      for (const foe of foes) {
        fx.add('burst', 'normal', p(foe), { delay: 0.18, life: 0.35, w: 2 })
        rocks(fx, foe, 'ground', 3, 0.15)
      }
    },
  },
  jynx: {
    color: 'fairy',
    shake: 0.1,
    flash: 'fairy',
    wind: gather('fairy'),
    hit({ fx, me, foes }) {
      // 커다란 하트가 떠올라 판 가운데로 간다.
      const at = middle(foes)
      times(3, (i) => fx.add('heart', i === 1 ? 'psychic' : 'fairy', p(me, 1.2), { delay: i * 0.08, life: 1 - i * 0.08, w: 5 - i * 1.3, to: p(at, 2.2), arc: 0.8 }))
      times(12, (i) => fx.add('heart', 'fairy', round(me, i, 12, 1, 0.5), { delay: i * 0.05, life: 0.5, w: 0.9, to: round(me, i, 12, 3, 1.6) }))
    },
    again({ fx, foes }) {
      const at = middle(foes)
      fx.add('burst', 'fairy', p(at, 1.6), { life: 0.4, w: 6 })
      times(2, (i) => fx.add('ring', i ? 'psychic' : 'fairy', floor(at), { delay: i * 0.12, life: 0.7, w: 8 + i * 4 }))
      for (const foe of foes) {
        times(2, (i) => fx.add('heart', 'fairy', p(at, 1.8), { delay: i * 0.05, life: 0.25, w: 1.6, to: p(foe, 0.6) }))
        fx.add('heart', 'psychic', p(foe, 0.7), { delay: 0.25, life: 0.6, w: 2.4 })
        fx.add('ring', 'dark', floor(foe), { delay: 0.25, life: 0.6, w: 2.6 })
        times(3, (i) => fx.add('sleep', 'psychic', p(foe, 0.9, 0.2), { delay: 0.5 + i * 0.15, life: 0.7, w: 1.1, to: p(foe, 2.2, 0.9) }))
      }
    },
  },
  incineroar: {
    color: 'fire',
    shake: 0.18,
    flash: 'fire',
    wind: gather('fire'),
    hit({ fx, me }) {
      // 돌수록 회오리가 커진다.
      times(9, (i) => fx.add('slash', i % 2 ? 'fire' : 'dark', p(me), { delay: i * 0.1, life: 0.3, w: 3 + i * 0.7, turn: i * 1.05, spin: 2.4 }))
      times(8, (i) => fx.add('flame', 'fire', round(me, i, 8, 1.4, 0.02), { delay: i * 0.06, life: 0.7, w: 0.8, h: 1.8, to: round(me, i + 3, 8, 2.4, 0.02) }))
      guard(fx, me, 'fire', 2.6)
    },
    again({ fx, me, foes, after }) {
      times(4, (i) => fx.add('slash', i % 2 ? 'dark' : 'fire', p(me), { delay: i * 0.06, life: 0.4, w: WIDE + 3 - i, turn: i * 1.5, spin: 2.6 }))
      times(2, (i) => fx.add('ring', 'fire', floor(me), { delay: i * 0.1, life: 0.6, w: 9 + i * 5 }))
      for (const foe of foes) {
        fx.add('flame', 'fire', p(foe, 0.02), { delay: 0.12, life: 0.8, w: 1.5, h: 2.6 })
        fx.add('burst', 'fire', p(foe), { delay: 0.12, life: 0.35, w: 2.2 })
        after(0.45, () => weaken(fx, foe, 'dark'))
      }
    },
  },
  pangoro: {
    color: 'fighting',
    shake: 0.22,
    flash: 'fighting',
    wind: gather('fighting'),
    hit({ fx, me, foes }) {
      guard(fx, me, 'fighting', 2.8)
      // 판 전체의 바람이 몸 쪽으로 빨려 온다.
      times(3, (i) => fx.add('gust', 'normal', p(me, 0.9), { delay: i * 0.25, life: 0.55, w: 9 - i * 1.5, h: 4.2 - i * 0.6 }))
      times(4, (i) => fx.add('ring', 'fighting', floor(me), { delay: i * 0.22, life: 0.4, w: 9 - i * 2 }))
      times(10, (i) => fx.add('rock', 'ground', round(me, i, 10, 5, 0.1), { delay: 0.1 + (i % 5) * 0.12, life: 0.5, w: 0.6, to: round(me, i, 10, 0.8, 0.8), arc: 1 }))
      for (const foe of foes) fx.add('lance', 'fighting', p(foe, 0.5), { delay: 0.35, life: 0.5, w: 0.14, h: 1.6, to: p(me, 0.7) })
    },
    again({ fx, me, foes, after }) {
      times(3, (i) => fx.add('slash', i === 1 ? 'dark' : 'fighting', p(me, 1), { delay: i * 0.06, life: 0.4, w: 10 - i * 2, turn: i * 0.6, spin: -2.4 }))
      fx.add('gust', 'normal', p(middle(foes), 1), { life: 0.5, w: 9, h: 3.4 })
      after(0.3, () => {
        for (const foe of foes) {
          impact(fx, foe, 'fighting', 2.6)
          fx.add('crack', 'ground', floor(foe), { life: 1, w: 3.4 })
          fx.add('cloud', 'ground', p(foe, 0.1), { life: 0.5, w: 2.2, h: 0.7 })
          rocks(fx, foe, 'ground', 3)
        }
      })
    },
  },
  salazzle: {
    color: 'poison',
    shake: 0.08,
    flash: 'poison',
    wind: gather('poison'),
    hit({ fx, me }) {
      fx.add('pool', 'poison', floor(MID), { life: 1.6, w: WIDE })
      times(3, (i) => fx.add('ring', 'poison', floor(me), { delay: i * 0.2, life: 0.8, w: 6 + i * 4 }))
      times(12, (i) => fx.add('bubble', 'poison', near(MID, 5, 0.05), { delay: i * 0.06, life: 0.8, w: 1, h: 1.3 }))
    },
    again({ fx, foes, after }) {
      for (const foe of foes) {
        fx.add('web', 'poison', floor(foe), { life: 1.1, w: 2.8 })
        fx.add('flame', 'poison', p(foe, 0.02), { life: 0.9, w: 1.6, h: 3 })
        times(2, (i) => fx.add('cloud', 'poison', near(foe, 0.5, 0.6), { delay: 0.05 + i * 0.12, life: 0.8, w: 2, h: 1.2 }))
        fx.add('bubble', 'poison', p(foe, 0.1), { delay: 0.2, life: 1, w: 1.6, h: 2 })
        after(0.4, () => weaken(fx, foe, 'poison'))
      }
    },
  },
  mimikyu: {
    color: 'fairy',
    shake: 0.14,
    flash: 'ghost',
    wind: gather('ghost'),
    hit({ fx, me, foes }) {
      // 탈 밑에서 그림자가 새어 나와 적마다 손을 뻗는다.
      fx.add('pool', 'ghost', floor(MID), { life: 1.5, w: WIDE })
      fx.add('pool', 'dark', floor(me), { life: 1.1, w: 3.4 })
      guard(fx, me, 'fairy', 2)
      for (const foe of foes) fx.add('whip', 'ghost', p(me, 0.2), { delay: 0.35, life: 0.65, w: 0.18, to: p(foe, 0.2) })
    },
    again({ fx, me, foes }) {
      // 적마다 뒤엉켜 구르며 별과 하트가 튄다.
      for (const foe of foes) {
        fx.add('palm', 'ghost', p(foe, 0.1), { life: 0.4, w: 2.2, to: p(foe, 1.6) })
        fx.add('cloud', 'fairy', p(foe, 0.6), { delay: 0.05, life: 0.6, w: 2.2, h: 1.6 })
        times(4, (i) => fx.add(i % 2 ? 'star' : 'heart', i % 2 ? 'electric' : 'fairy', p(foe, 0.6), { delay: 0.05 + i * 0.05, life: 0.5, w: 1, to: round(foe, i, 4, 1.5, 1), spin: 2 }))
        fx.add('burst', 'fairy', p(foe), { delay: 0.3, life: 0.3, w: 2.2 })
      }
      guard(fx, me, 'ghost', 2)
    },
  },
}

/** 이 유닛이 기술을 쓸 때의 장면 */
export const sceneOf = ({ defId, star }: Pick<UnitView, 'defId' | 'star'>): Scene | undefined =>
  (star === 3 && ULTIMATE_SCENES[defId]) || SCENES[defId]

/** 장면에 넘길 유닛. 강화된 기술은 터질 때 대상을 고르므로, 힘을 모을 때는 살아 있는 적을 모두 넘긴다. */
export const targetsOf = (e: Extract<BattleEvent, { k: 'cast' }>, me: UnitView, views: Map<number, UnitView>): UnitView[] =>
  me.star === 3 && unitDef(me.defId).ultimate && !e.again
    ? [me, ...[...views.values()].filter((v) => v.alive && v.side !== me.side)]
    : e.targets.flatMap((id) => views.get(id) ?? [])
