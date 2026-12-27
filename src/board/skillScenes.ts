import type { TypeId } from '../game/types'
import { HEX_WIDTH } from './coords'
import type { At } from './Particles'
import type { UnitView } from './player'
import type { Palette, Shape, SkillFxApi } from './SkillFx'

/** 기술이 터지기 전에 힘을 모으는 시간(초) */
export const WIND = 0.4

export type Fx = Pick<SkillFxApi, 'add'>
export interface Cast {
  fx: Fx
  me: UnitView
  /** 맞은 적. 첫째가 주 대상이다. */
  foes: UnitView[]
  /** 도움을 받은 아군. 자신도 들어 있을 수 있다. */
  allies: UnitView[]
  /** 전투 시계로 seconds 초 뒤에 부른다. */
  after: (seconds: number, run: () => void) => void
}
export interface Scene {
  /** 힘을 모을 때의 색 */
  color: Palette
  /** 힘을 모으는 모습. 없으면 색에 맞는 빛이 모인다. */
  wind?: (fx: Fx, me: UnitView, seconds: number) => void
  hit: (c: Cast) => void
  /** 한 기술의 뒤이은 타격. 없으면 hit 을 다시 그린다. */
  again?: (c: Cast) => void
  /** 화면을 흔드는 세기 */
  shake?: number
  /** hit 에서 맵이 어두워지고, again 에서 이 색으로 번쩍인다. */
  flash?: TypeId
  /** 맞지 않는 동안 공중에 떠 있는다. */
  jump?: boolean
}

export const PI = Math.PI
/** 땅에서 y 만큼 위 */
export const p = (v: { x: number; z: number }, y = 0.5, dx = 0, dz = 0): At => ({ x: v.x + dx, y, z: v.z + dz })
export const floor = (v: { x: number; z: number }) => p(v, 0.02)
export const near = (v: { x: number; z: number }, r: number, y = 0.5): At => p(v, y, (Math.random() * 2 - 1) * r, (Math.random() * 2 - 1) * r)
const gap = (a: UnitView, b: UnitView) => Math.hypot(a.x - b.x, a.z - b.z)
export const times = (n: number, run: (i: number) => void) => {
  for (let i = 0; i < n; i++) run(i)
}
/** 가운데에서 i번째 방향으로 r 만큼 */
export const round = (v: { x: number; z: number }, i: number, n: number, r: number, y = 0.5): At => p(v, y, Math.cos((i / n) * 2 * PI) * r, Math.sin((i / n) * 2 * PI) * r)
/** 주 대상 쪽으로, 가장 먼 적보다 beyond 만큼 더 뻗은 끝. 광선이 맞은 적 앞에서 끊기지 않게 한다. */
const through = (me: UnitView, foes: UnitView[], beyond: number): At | null => {
  const [main] = foes
  if (!main) return null
  const k = (Math.max(...foes.map((f) => gap(me, f))) + beyond) / (gap(me, main) || 1)
  return { x: me.x + (main.x - me.x) * k, y: 0.5, z: me.z + (main.z - me.z) * k }
}
const hexes = (n: number) => HEX_WIDTH * 2 * n + 1

// ── 여러 기술이 함께 쓰는 조각 ─────────────────────────

export const impact = (fx: Fx, v: UnitView, color: Palette, w: number, delay = 0) => {
  fx.add('burst', color, p(v), { delay, life: 0.32, w })
  fx.add('ring', color, floor(v), { delay, life: 0.4, w: w * 1.15 })
}
export const guard = (fx: Fx, v: UnitView, color: Palette, w = 1.8) => fx.add('dome', color, p(v, 0.6), { life: 0.7, w, h: w })
export const rise = (fx: Fx, v: UnitView, shape: Shape, color: Palette, n = 3) => {
  if (!v.alive) return
  times(n, (i) => {
    const x = (i - (n - 1) / 2) * 0.5
    fx.add(shape, color, p(v, 0.4, x, 0.2), { delay: i * 0.08, life: 0.7, w: 1, to: p(v, 1.5, x, 0.2) })
  })
}
export const weaken = (fx: Fx, v: UnitView, color: Palette) => {
  if (!v.alive) return
  times(2, (i) => {
    const x = i ? 0.45 : -0.45
    fx.add('arrow', color, p(v, 1.4, x, 0.2), { delay: i * 0.1, life: 0.6, w: 1, turn: PI, to: p(v, 0.5, x, 0.2) })
  })
}
/** 활 모양이 대상 한가운데를 지나게 벤다. */
export const cut = (fx: Fx, v: UnitView, color: Palette, o: { w: number; turn: number; delay?: number; life?: number }) =>
  fx.add('slash', color, p(v, 0.5 - Math.cos(o.turn) * o.w * 0.38, Math.sin(o.turn) * o.w * 0.38), { life: 0.28, ...o })
/** 위를 보는 그림을 from 에서 to 쪽으로 돌리는 각도 */
export const toward = (from: UnitView, to: UnitView) => Math.atan2(from.x - to.x, from.z - to.z)
export const drain = (fx: Fx, from: UnitView, to: UnitView, color: Palette, n = 5, delay = 0.1) =>
  times(n, (i) => fx.add('orb', color, near(from, 0.4), { delay: delay + i * 0.06, life: 0.45, w: 0.4, to: p(to, 0.6), arc: 0.6 + (i % 3) * 0.3 }))
export const rocks = (fx: Fx, v: UnitView, color: Palette, n: number, delay = 0) =>
  times(n, () => {
    const at = near(v, 0.6, 0.1)
    fx.add('rock', color, at, { delay, life: 0.45 + Math.random() * 0.25, w: 0.28 + Math.random() * 0.3, to: near(at, 0.9, 0.1), arc: 0.9 + Math.random() * 0.8 })
  })
const lob = (fx: Fx, from: UnitView, to: UnitView, shape: Shape, color: Palette, w: number, life = 0.2) =>
  fx.add(shape, color, p(from, 0.7), { life, w, to: p(to), arc: 0.8, spin: 2 * PI })

/** 기술마다 다른 장면. 여기에 없는 유닛은 타입 색 입자로 그린다. */
export const SCENES: Record<string, Scene> = {
  // ── 1코스트 ──
  infernape: {
    color: 'fire',
    wind(fx, me, seconds) {
      times(3, (i) => fx.add('flame', 'fire', p(me, 0.02, (i - 1) * 0.5, 0.15), { life: seconds, w: 0.7, h: 1.3 }))
    },
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      times(5, (i) => fx.add('flame', 'fire', p(me, 0.02), { delay: i * 0.03, life: 0.24, w: 1, h: 1.1, to: p(foe, 0.02) }))
      fx.add('lance', 'fire', p(me), { life: 0.2, w: 0.5, h: 2.4, to: p(foe) })
      impact(fx, foe, 'fire', 2.4, 0.12)
      times(5, (i) => fx.add('flame', 'fire', p(foe, 0.05), { delay: 0.14, life: 0.45, w: 0.5, h: 0.8, to: round(foe, i, 5, 1.2, 0.05), arc: 0.4 }))
    },
  },
  swellow: {
    color: 'flying',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('lance', 'flying', p(me, 0.8), { life: 0.18, w: 0.28, h: 3, to: p(foe) })
      cut(fx, foe, 'flying', { delay: 0.1, w: 2.3, turn: PI / 4 })
      cut(fx, foe, 'flying', { delay: 0.2, w: 2.3, turn: -PI / 4 })
      times(4, (i) => fx.add('leaf', 'flying', p(foe, 0.8), { delay: 0.18, life: 0.7, w: 1, to: round(foe, i, 4, 0.9, 0.1), arc: 0.4, spin: PI }))
    },
  },
  blastoise: {
    color: 'water',
    hit({ fx, me, after }) {
      guard(fx, me, 'water', 2.2)
      fx.add('ring', 'water', floor(me), { life: 0.6, w: 2.8 })
      times(6, (i) => fx.add('gem', 'water', round(me, i, 6, 1.1), { life: 0.45, w: 0.8, to: round(me, i, 6, 0.6) }))
      after(0.25, () => rise(fx, me, 'arrow', 'water', 2))
    },
  },
  lapras: {
    color: 'ice',
    hit({ fx, me, foes }) {
      const to = through(me, foes, 1.5)
      if (!to) return
      fx.add('beam', 'ice', p(me, 0.8), { life: 0.6, w: 0.2, to })
      foes.forEach((foe, i) => {
        const delay = 0.06 + i * 0.05
        fx.add('ice', 'ice', p(foe, 0.02, 0, 0.3), { delay, life: 0.9, w: 1.5, h: 0.9 })
        times(3, (n) => fx.add('flake', 'ice', p(foe, 0.7), { delay, life: 0.7, w: 0.9, to: round(foe, n, 3, 0.9, 1.1), spin: 1 }))
      })
    },
  },
  pelipper: {
    color: 'flying',
    hit({ fx, me, allies, after }) {
      fx.add('gust', 'flying', p(me, 0.8), { life: 0.9, w: 6, h: 3 })
      for (const ally of allies) {
        fx.add('gust', 'flying', p(ally, 0.6), { delay: 0.1, life: 0.7, w: 2.2, h: 1.4 })
        after(0.2, () => rise(fx, ally, 'arrow', 'flying', 1))
      }
    },
  },
  weavile: {
    color: 'ice',
    hit({ fx, foes: [foe] }) {
      if (!foe) return
      times(3, (i) => {
        fx.add('slash', 'ice', p(foe), { delay: i * 0.13, life: 0.24, w: 1.7 + i * 0.4, turn: i * 2.1, spin: 1.5 })
        times(2, (n) => fx.add('flake', 'ice', p(foe), { delay: i * 0.13, life: 0.5, w: 0.8, to: round(foe, i * 2 + n, 6, 1.2, 0.8), spin: 2 }))
      })
      fx.add('burst', 'ice', p(foe), { delay: 0.28, life: 0.3, w: 2 })
    },
  },
  excadrill: {
    color: 'ground',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('drill', 'steel', p(me, 0.6), { life: 0.32, w: 1.6, turn: toward(me, foe), to: p(foe) })
      times(4, (i) => fx.add('slash', 'steel', p(foe), { delay: 0.1 + i * 0.06, life: 0.16, w: 1.2, turn: i * 1.6 }))
      impact(fx, foe, 'ground', 1.7, 0.2)
      rocks(fx, foe, 'ground', 5, 0.15)
    },
  },
  swampert: {
    color: 'ground',
    hit({ fx, me, foes }) {
      fx.add('pool', 'ground', floor(me), { life: 0.7, w: 3 })
      fx.add('ring', 'water', p(me, 0.03), { life: 0.6, w: hexes(1) })
      times(3, (i) => fx.add('splash', 'ground', round(me, i, 3, 0.8, 0.02), { life: 0.35, w: 1.2, h: 0.5, to: round(me, i, 3, 1.6, 0.02) }))
      for (const foe of foes) fx.add('splash', 'water', p(foe, 0.05), { delay: 0.15, life: 0.35, w: 1.3, h: 0.7 })
      guard(fx, me, 'water')
    },
  },
  centiskorch: {
    color: 'fire',
    hit({ fx, me, foes, after }) {
      const [main] = foes
      if (!main) return
      times(2, (i) => fx.add('whip', 'fire', p(me, 0.7), { delay: i * 0.12, life: 0.45, w: 0.22, to: p(main) }))
      for (const foe of foes) {
        fx.add('burst', 'fire', p(foe), { delay: 0.14, life: 0.25, w: 1.2 })
        fx.add('flame', 'fire', p(foe, 0.02, 0.45, 0.2), { delay: 0.16, life: 0.5, w: 0.5, h: 0.9 })
        after(0.25, () => weaken(fx, foe, 'fire'))
      }
    },
  },
  chatot: {
    color: 'normal',
    hit({ fx, me, foes }) {
      times(3, (i) => fx.add('ring', 'normal', floor(me), { delay: i * 0.1, life: 0.4, w: 2 }))
      for (const foe of foes) {
        times(2, (i) => fx.add('note', i ? 'flying' : 'fairy', p(me, 0.9), { delay: i * 0.12, life: 0.4, w: 1, to: p(foe, 1.2, i ? 0.4 : -0.4), arc: 0.5 }))
        fx.add('burst', 'normal', p(foe, 0.7), { delay: 0.25, life: 0.3, w: 1.6 })
        times(2, (i) => fx.add('star', 'electric', p(foe, 1.2, i ? 0.4 : -0.4), { delay: 0.3, life: 0.7, w: 0.7, to: p(foe, 1.2, i ? -0.4 : 0.4), spin: 3 }))
      }
    },
  },
  armarouge: {
    color: 'psychic',
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      fx.add('burst', 'psychic', p(me, 0.7), { life: 0.2, w: 1.3 })
      times(4, (i) => fx.add('orb', i ? 'fire' : 'psychic', p(me, 0.7), { delay: i * 0.025, life: 0.2, w: 1 - i * 0.18, to: p(foe) }))
      impact(fx, foe, 'psychic', 2.2, 0.16)
      fx.add('flame', 'fire', p(foe, 0.02), { delay: 0.2, life: 0.4, w: 1.2, h: 1.7 })
      after(0.3, () => weaken(fx, me, 'steel'))
    },
  },
  slowbro: {
    color: 'psychic',
    wind(fx, me, seconds) {
      fx.add('sleep', 'psychic', p(me, 1, 0.4), { life: seconds, w: 1, to: p(me, 1.5, 0.7) })
    },
    hit({ fx, me, after }) {
      times(3, (i) => fx.add('sleep', 'psychic', p(me, 0.9, 0.3), { delay: i * 0.25, life: 0.8, w: 0.8 + i * 0.1, to: p(me, 1.9, 0.9) }))
      for (const n of [1, 2, 3])
        after(n, () => {
          if (!me.alive) return
          rise(fx, me, 'plus', 'grass', 2)
          fx.add('ring', 'grass', floor(me), { life: 0.5, w: 1.9 })
        })
    },
  },
  arctozolt: {
    color: 'electric',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('lance', 'electric', p(me, 0.9), { life: 0.2, w: 0.4, h: 1.5, to: p(foe) })
      times(4, (i) => fx.add('bolt', 'electric', p(foe), { delay: 0.12 + i * 0.03, life: 0.25, w: 0.1, to: round(foe, i, 4, 1.3, 0.6) }))
      impact(fx, foe, 'electric', 1.8, 0.12)
      times(3, (i) => fx.add('flake', 'ice', p(foe), { delay: 0.15, life: 0.6, w: 0.8, to: round(foe, i, 3, 1, 0.9), spin: 1 }))
    },
  },
  'porygon-z': {
    color: 'normal',
    wind(fx, me, seconds) {
      ;(['fire', 'ice', 'electric'] as const).forEach((c, i) => fx.add('orb', c, round(me, i, 3, 0.9, 0.8), { life: seconds, w: 0.45, to: round(me, i + 1, 3, 0.6, 0.8) }))
    },
    hit({ fx, me, foes }) {
      foes.forEach((foe, i) => {
        const c = (['fire', 'ice', 'electric'] as const)[i % 3]
        times(3, (n) => fx.add('orb', c, p(me, 0.8), { delay: n * 0.03, life: 0.2, w: 0.6 - n * 0.14, to: p(foe) }))
        if (c === 'fire') fx.add('flame', c, p(foe, 0.02), { delay: 0.18, life: 0.5, w: 1, h: 1.5 })
        else if (c === 'ice') fx.add('ice', c, p(foe, 0.02, 0, 0.3), { delay: 0.18, life: 0.7, w: 1.4, h: 1 })
        else times(3, (n) => fx.add('bolt', c, p(foe), { delay: 0.18, life: 0.3, w: 0.1, to: round(foe, n, 3, 1.1, 0.7) }))
        impact(fx, foe, c, 1.4, 0.16)
      })
    },
  },

  // ── 2코스트 ──
  venusaur: {
    color: 'grass',
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      times(4, (i) => fx.add('seed', 'grass', p(me, 0.9), { delay: i * 0.07, life: 0.25, w: 1, to: round(foe, i, 4, 0.5, 0.1), arc: 0.6 + (i % 2) * 0.7 }))
      fx.add('ice', 'grass', p(foe, 0.02, 0, 0.3), { delay: 0.25, life: 0.9, w: 1.5, h: 0.7 })
      for (const n of [1, 2, 3, 4])
        after(n, () => {
          if (!foe.alive) return
          // 쓴 유닛이 쓰러져도 씨앗은 계속 체력을 빤다.
          if (!me.alive) return fx.add('burst', 'grass', p(foe, 0.3), { life: 0.3, w: 1 })
          fx.add('whip', 'grass', p(foe, 0.3), { life: 0.5, w: 0.09, to: p(me, 0.5) })
          drain(fx, foe, me, 'grass', 4, 0)
        })
    },
  },
  raichu: {
    // 10만볼트: 하늘에서 벼락이 떨어지고 옆의 적에게 튄다.
    color: 'electric',
    wind(fx, me, seconds) {
      fx.add('charge', 'electric', p(me), { life: seconds, w: 1.6 })
      times(4, (i) => fx.add('burst', 'electric', near(me, 0.5, 0.3 + Math.random() * 0.7), { delay: (seconds * i) / 4, life: 0.14, w: 0.55 }))
    },
    hit({ fx, me, foes }) {
      const [main] = foes
      if (!main) return
      fx.add('bolt', 'electric', p(me, 0.7), { life: 0.22, w: 0.13, to: p(main) })
      fx.add('bolt', 'electric', p(main, 11, 1), { life: 0.5, w: 0.3, to: p(main, 0.1) })
      impact(fx, main, 'electric', 2.5, 0.04)
      foes.slice(1).forEach((foe, i) => {
        const delay = 0.12 + i * 0.1
        fx.add('bolt', 'electric', p(foes[i]), { delay, life: 0.4, w: 0.19, to: p(foe) })
        fx.add('burst', 'electric', p(foe), { delay: delay + 0.04, life: 0.32, w: 1.6 })
      })
    },
  },
  cacturne: {
    color: 'grass',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      times(5, (i) => {
        const at = near(foe, 0.35)
        fx.add('needle', 'grass', p(me, 0.6, (i - 2) * 0.25), { delay: i * 0.08, life: 0.22, w: 1, turn: toward(me, foe), to: at })
        fx.add('burst', 'grass', at, { delay: i * 0.08 + 0.15, life: 0.2, w: 0.9 })
      })
    },
  },
  bellossom: {
    color: 'grass',
    hit({ fx, me, foes }) {
      for (const foe of foes) {
        fx.add('ring', 'grass', floor(foe), { life: 0.5, w: 2.2 })
        times(4, (i) => fx.add('leaf', 'grass', round(foe, i, 4, 1, 0.3), { life: 0.5, w: 1, to: round(foe, i + 1, 4, 0.4, 0.9), spin: 3 }))
        drain(fx, foe, me, 'grass', 6)
      }
      fx.add('burst', 'grass', p(me, 0.6), { delay: 0.55, life: 0.35, w: 1.5 })
    },
  },
  sableye: {
    color: 'dark',
    hit({ fx, foes: [foe] }) {
      if (!foe) return
      // 눈앞에서 손뼉을 쳐 놀라게 한다.
      for (const s of [-1, 1]) fx.add('palm', 'dark', p(foe, 0.7, s * 1.2), { life: 0.22, w: 1, to: p(foe, 0.7, s * 0.3) })
      impact(fx, foe, 'normal', 2, 0.16)
      fx.add('bang', 'electric', p(foe, 1.3), { delay: 0.18, life: 0.7, w: 1.2, to: p(foe, 1.7) })
      times(3, (i) => fx.add('star', 'electric', round(foe, i, 3, 0.6, 1.1), { delay: 0.35, life: 0.8, w: 0.7, to: round(foe, i + 1, 3, 0.6, 1.1), spin: 3 }))
    },
  },
  wyrdeer: {
    // 이판사판태클: 온몸으로 들이받고 자신도 튕긴다.
    color: 'normal',
    shake: 0.06,
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      times(3, (i) => fx.add('gust', 'normal', p(me, 0.3), { delay: i * 0.04, life: 0.24, w: 1.4 - i * 0.2, h: 0.9, to: p(foe, 0.3) }))
      fx.add('lance', 'normal', p(me), { life: 0.18, w: 0.7, h: 2.2, to: p(foe) })
      impact(fx, foe, 'normal', 2.5, 0.14)
      times(5, (i) => fx.add('star', 'electric', p(foe, 0.7), { delay: 0.16, life: 0.45, w: 0.6, to: round(foe, i, 5, 1.3, 0.8), spin: 3 }))
      fx.add('burst', 'fighting', p(me), { delay: 0.24, life: 0.28, w: 1.2 })
    },
  },
  emolga: {
    // 애크러뱃: 날렵하게 스치며 두 번 베고 바람을 타고 물러난다.
    color: 'flying',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('gust', 'flying', p(me), { life: 0.22, w: 1.6, h: 1, to: p(foe) })
      cut(fx, foe, 'flying', { delay: 0.1, w: 2.1, turn: 0.9 })
      cut(fx, foe, 'flying', { delay: 0.2, w: 2.1, turn: -0.9 })
      fx.add('burst', 'flying', p(foe), { delay: 0.2, life: 0.3, w: 1.8 })
      fx.add('gust', 'flying', p(me), { delay: 0.24, life: 0.5, w: 2.2, h: 1.2 })
    },
  },
  nihilego: {
    color: 'poison',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      times(3, (i) => fx.add('orb', 'poison', p(me, 0.8), { delay: i * 0.05, life: 0.2, w: 0.8 - i * 0.15, to: near(foe, 0.3), arc: 0.5 }))
      fx.add('splash', 'poison', p(foe, 0.05), { delay: 0.18, life: 0.5, w: 2, h: 1.5 })
      times(4, (i) => fx.add('bolt', 'poison', p(foe), { delay: 0.2 + i * 0.05, life: 0.25, w: 0.1, to: round(foe, i, 4, 1.2, 0.6) }))
      fx.add('bubble', 'poison', p(foe, 0.1), { delay: 0.25, life: 0.9, w: 1.4, h: 1.6 })
    },
  },
  aurorus: {
    color: 'ice',
    hit({ fx, me, foes }) {
      times(3, (i) => fx.add('gust', 'ice', round(me, i, 3, 0.7), { life: 0.5, w: 1.8, h: 0.8, to: round(me, i, 3, 2) }))
      fx.add('ring', 'ice', floor(me), { life: 0.6, w: hexes(1) })
      for (const foe of foes) times(3, (i) => fx.add('flake', 'ice', round(foe, i, 3, 0.6, 1.2), { delay: 0.15, life: 0.8, w: 0.9, to: round(foe, i + 1, 3, 0.4, 0.2), spin: 2 }))
      guard(fx, me, 'ice', 2.2)
    },
  },
  venomoth: {
    color: 'bug',
    hit({ fx, foes }) {
      for (const foe of foes) {
        times(9, () => fx.add('seed', 'bug', near(foe, 0.7, 1.6), { delay: Math.random() * 0.3, life: 0.7, w: 0.6, to: near(foe, 0.7, 0.1) }))
        times(2, (i) => fx.add('sleep', 'flying', p(foe, 0.9, 0.2), { delay: 0.45 + i * 0.25, life: 0.75, w: 0.8, to: p(foe, 1.8, 0.7) }))
      }
    },
  },
  sawsbuck: {
    color: 'grass',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      // 두 뿔로 들이받는다.
      for (const s of [-1, 1]) {
        fx.add('lance', 'grass', p(me, 0.8, s * 0.35), { life: 0.18, w: 0.28, h: 1.4, to: p(foe, 0.5, s * 0.35) })
        cut(fx, foe, 'grass', { delay: 0.12, w: 1.8, turn: s * 1.2 })
      }
      impact(fx, foe, 'grass', 1.7, 0.14)
      times(5, (i) => fx.add('leaf', 'grass', p(foe), { delay: 0.16, life: 0.6, w: 1, to: round(foe, i, 5, 1.2, 0.3), arc: 0.5, spin: 3 }))
      drain(fx, foe, me, 'grass', 4, 0.3)
    },
  },
  scrafty: {
    color: 'dark',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('palm', 'dark', p(foe, 1.8, -0.7), { life: 0.2, w: 1, to: p(foe, 0.6) })
      cut(fx, foe, 'dark', { delay: 0.12, w: 2, turn: -0.8 })
      fx.add('burst', 'dark', p(foe), { delay: 0.14, life: 0.3, w: 1.5 })
      // 들고 있던 기력을 떨어뜨린다.
      times(4, (i) => fx.add('gem', 'water', p(foe, 0.8), { delay: 0.18, life: 0.65, w: 0.7, to: round(foe, i, 4, 1, 0.05), arc: 0.7, spin: 4 }))
      guard(fx, me, 'dark')
    },
  },
  abomasnow: {
    // 우드해머: 통나무 같은 팔을 위에서 내리친다.
    color: 'grass',
    shake: 0.12,
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      const s = me.x < foe.x ? -1 : 1
      fx.add('hammer', 'grass', p(foe, 2.4, s * 1.1), { life: 0.17, w: 2.3, spin: (s * PI) / 2, to: p(foe, 0.8, s * 0.6) })
      fx.add('hammer', 'grass', p(foe, 0.8, s * 0.6), { delay: 0.17, life: 0.12, w: 2.3, turn: (s * PI) / 2 })
      impact(fx, foe, 'grass', 2.8, 0.15)
      fx.add('crack', 'ground', floor(foe), { delay: 0.15, life: 1, w: 2.6 })
      times(6, (i) => fx.add('leaf', 'grass', p(foe), { delay: 0.17, life: 0.6, w: 1, to: round(foe, i, 6, 1.4, 0.3), arc: 0.7, spin: 3 }))
      rocks(fx, foe, 'ground', 4, 0.16)
      fx.add('burst', 'fighting', p(me), { delay: 0.24, life: 0.28, w: 1.2 })
    },
  },
  pachirisu: {
    color: 'electric',
    hit({ fx, me, foes, after }) {
      times(2, (i) => fx.add('ring', 'fairy', floor(me), { delay: i * 0.15, life: 0.6, w: hexes(2) }))
      times(3, (i) => fx.add('heart', 'fairy', p(me, 0.8), { delay: i * 0.1, life: 0.6, w: 1, to: p(me, 1.7, (i - 1) * 0.7) }))
      for (const foe of foes) fx.add('bang', 'fire', p(foe, 1.2), { delay: 0.15, life: 0.9, w: 1.2, to: p(foe, 1.5) })
      after(0.3, () => rise(fx, me, 'plus', 'grass', 3))
    },
  },

  // ── 3코스트 ──
  kingdra: {
    // 하이드로펌프: 굵은 물줄기를 곧게 쏘고 맞은 곳에서 물기둥이 튄다.
    color: 'water',
    hit({ fx, me, foes }) {
      for (const foe of foes) {
        fx.add('beam', 'water', p(me, 0.7), { life: 0.75, w: 0.42, to: p(foe) })
        fx.add('splash', 'water', p(foe, 0.05), { delay: 0.1, life: 0.5, w: 2, h: 1.6 })
        fx.add('splash', 'water', p(foe, 0.05), { delay: 0.32, life: 0.6, w: 2.6, h: 2 })
        for (const delay of [0.1, 0.35]) fx.add('ring', 'water', floor(foe), { delay, life: 0.6, w: 3 })
      }
    },
  },
  charizard: {
    // 열풍: 불길이 밀려가 맞은 적마다 불기둥이 솟는다.
    color: 'fire',
    hit({ fx, me, foes }) {
      const [main] = foes
      if (!main) return
      times(7, (i) => fx.add('flame', 'fire', near(me, 0.25, 0.05), { delay: i * 0.025, life: 0.32, w: 0.9, h: 1.1, to: near(main, 1.1, 0.05) }))
      for (const foe of foes) {
        const delay = 0.12 + gap(main, foe) * 0.05
        fx.add('ring', 'fire', floor(foe), { delay, life: 0.5, w: 2.3 })
        // 포켓몬이 보이게 가운데 불기둥은 잠깐만 솟고, 양옆의 불이 오래 남는다.
        fx.add('flame', 'fire', p(foe, 0.02), { delay, life: 0.4, w: 1.1, h: 2.2 })
        for (const side of [-0.55, 0.55]) fx.add('flame', 'fire', p(foe, 0.02, side, 0.1), { delay: delay + 0.08, life: 0.7, w: 0.6, h: 1 })
      }
    },
  },
  chandelure: {
    color: 'ghost',
    hit({ fx, foes: [foe] }) {
      if (!foe) return
      times(6, (i) => fx.add('flame', 'ghost', round(foe, i, 6, 1.4, 0.3), { delay: i * 0.02, life: 0.4, w: 0.55, h: 0.9, to: round(foe, i + 1, 6, 0.2, 0.3) }))
      fx.add('ring', 'ghost', floor(foe), { life: 0.4, w: 3 })
      fx.add('ring', 'ghost', floor(foe), { delay: 0.3, life: 0.4, w: 2.2 })
      fx.add('flame', 'ghost', p(foe, 0.02), { delay: 0.3, life: 0.5, w: 1.2, h: 2 })
    },
  },
  victreebel: {
    color: 'poison',
    hit({ fx, me, foes, after }) {
      const [main] = foes
      if (!main) return
      times(4, (i) => fx.add('orb', 'poison', p(me, 1), { delay: i * 0.04, life: 0.24, w: 0.55, to: near(main, 0.4), arc: 1 }))
      for (const foe of foes) {
        fx.add('splash', 'poison', p(foe, 0.05), { delay: 0.2, life: 0.5, w: 1.6, h: 1.1 })
        fx.add('pool', 'poison', floor(foe), { delay: 0.2, life: 1, w: 1.6 })
        after(0.35, () => weaken(fx, foe, 'poison'))
      }
    },
  },
  rhyperior: {
    color: 'rock',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('cloud', 'rock', p(me, 0.6), { life: 0.4, w: 1.3, h: 0.9 })
      fx.add('rock', 'rock', p(me, 0.8), { life: 0.18, w: 1.4, to: p(foe), arc: 0.3 })
      impact(fx, foe, 'rock', 2.3, 0.15)
      rocks(fx, foe, 'rock', 7, 0.15)
      guard(fx, me, 'rock', 2.3)
    },
  },
  seismitoad: {
    // 지진: 발밑에서 땅이 갈라지고 돌이 튀어 오른다.
    color: 'ground',
    shake: 0.13,
    wind(fx, me, seconds) {
      times(4, (i) => {
        const at = near(me, 0.6, 0.1)
        fx.add('rock', 'ground', at, { delay: (seconds * i) / 6, life: seconds * 0.7, w: 0.28, to: near(at, 0.3, 0.1), arc: 0.5 })
      })
    },
    hit({ fx, me, foes }) {
      fx.add('crack', 'ground', floor(me), { life: 1.3, w: hexes(2) })
      fx.add('ring', 'ground', p(me, 0.022), { life: 0.55, w: hexes(2) })
      fx.add('ring', 'ground', p(me, 0.022), { delay: 0.16, life: 0.6, w: hexes(2) * 0.8 })
      for (const foe of foes) rocks(fx, foe, 'ground', 3, gap(me, foe) * 0.04)
    },
  },
  golisopod: {
    color: 'bug',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('lance', 'bug', p(me), { life: 0.13, w: 0.35, h: 3, to: p(foe) })
      cut(fx, foe, 'water', { delay: 0.06, w: 2.8, turn: 0.8 })
      cut(fx, foe, 'bug', { delay: 0.14, w: 2.8, turn: -0.8 })
      impact(fx, foe, 'bug', 1.6, 0.1)
      fx.add('bang', 'bug', p(me, 1.4), { life: 0.4, w: 1 })
    },
  },
  galvantula: {
    color: 'electric',
    hit({ fx, me, foes }) {
      const [main] = foes
      if (!main) return
      lob(fx, me, main, 'orb', 'electric', 0.6, 0.18)
      fx.add('web', 'electric', p(main, 0.025), { delay: 0.16, life: 1.1, w: hexes(1) })
      for (const foe of foes) {
        times(2, (i) => fx.add('bolt', 'electric', p(main, 0.2), { delay: 0.2 + i * 0.14, life: 0.25, w: 0.09, to: near(foe, 0.6, 0.4) }))
        fx.add('burst', 'electric', p(foe), { delay: 0.22, life: 0.28, w: 1.1 })
      }
    },
  },
  dhelmise: {
    color: 'steel',
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      fx.add('whip', 'steel', p(me, 0.7), { life: 0.4, w: 0.1, to: p(foe) })
      fx.add('anchor', 'steel', p(me, 1.2), { life: 0.18, w: 1.7, to: p(foe, 0.6), arc: 0.4 })
      // 끌려온 자리에서 닻이 박힌다.
      after(0.3, () => {
        fx.add('anchor', 'steel', p(foe, 0.8), { life: 0.45, w: 1.7 })
        fx.add('whip', 'steel', p(me, 0.7), { life: 0.35, w: 0.1, to: p(foe) })
        impact(fx, foe, 'steel', 1.9)
        times(4, (i) => fx.add('leaf', 'grass', p(foe), { life: 0.6, w: 0.9, to: round(foe, i, 4, 1.1, 0.1), arc: 0.5, spin: 2 }))
      })
    },
  },
  golurk: {
    color: 'steel',
    shake: 0.08,
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      // 무거운 몸으로 위에서 내리찍는다.
      fx.add('lance', 'steel', p(foe, 7), { life: 0.16, w: 0.9, h: 3, to: p(foe, 0.2) })
      fx.add('pool', 'dark', floor(foe), { life: 0.3, w: 2 })
      fx.add('crack', 'ground', floor(foe), { delay: 0.12, life: 0.9, w: 3.2 })
      impact(fx, foe, 'steel', 2.5, 0.13)
      fx.add('cloud', 'ground', p(foe, 0.3), { delay: 0.14, life: 0.6, w: 2.4, h: 0.9 })
      guard(fx, me, 'ghost', 2.2)
    },
  },
  lucario: {
    color: 'aura',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      times(4, (i) => fx.add('orb', 'aura', p(me, 0.7), { delay: i * 0.02, life: 0.2, w: 1.2 - i * 0.24, to: p(foe) }))
      fx.add('orb', 'aura', p(foe), { delay: 0.17, life: 0.22, w: 1.9 })
      fx.add('burst', 'aura', p(foe), { delay: 0.24, life: 0.36, w: 2.6 })
      times(2, (i) => fx.add('ring', 'aura', floor(foe), { delay: 0.2 + i * 0.12, life: 0.45, w: 3 }))
    },
  },
  magearna: {
    color: 'fairy',
    hit({ fx, me, allies, after }) {
      fx.add('ring', 'fairy', floor(me), { life: 0.5, w: 2.4 })
      for (const ally of allies) {
        if (ally !== me) times(3, (i) => fx.add('gem', 'fairy', p(me, 0.8), { delay: i * 0.06, life: 0.35, w: 0.9, to: p(ally, 0.7), arc: 0.8, spin: 3 }))
        fx.add('burst', 'fairy', p(ally, 0.6), { delay: 0.32, life: 0.35, w: 1.7 })
        after(0.4, () => rise(fx, ally, 'arrow', 'fire', 3))
      }
    },
  },

  // ── 4코스트 ──
  mimikyu: {
    color: 'fairy',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      // 뒤엉켜 구르며 때린다.
      fx.add('cloud', 'fairy', p(foe, 0.6), { life: 0.55, w: 1.9, h: 1.4 })
      times(6, (i) => fx.add(i % 2 ? 'star' : 'heart', i % 2 ? 'electric' : 'fairy', p(foe, 0.6), { delay: i * 0.06, life: 0.4, w: 1, to: round(foe, i * 5, 12, 1.4, 0.9), spin: 2 }))
      times(3, (i) => fx.add('slash', 'ghost', near(foe, 0.3), { delay: 0.05 + i * 0.12, life: 0.2, w: 1.6, turn: i * 2.4 }))
      fx.add('burst', 'fairy', p(foe), { delay: 0.42, life: 0.3, w: 2.2 })
      guard(fx, me, 'ghost', 1.6)
    },
  },
  hydrapple: {
    color: 'syrup',
    hit({ fx, me, foes, after }) {
      const [main] = foes
      if (!main) return
      lob(fx, me, main, 'orb', 'syrup', 1.3, 0.22)
      for (const foe of foes) {
        fx.add('splash', 'syrup', p(foe, 0.05), { delay: 0.2, life: 0.55, w: 1.9, h: 1.3 })
        fx.add('pool', 'syrup', floor(foe), { delay: 0.2, life: 1.2, w: 1.7 })
        for (const n of [1, 2, 3, 4])
          after(n, () => foe.alive && times(2, (i) => fx.add('orb', 'syrup', p(foe, 1.1, i ? 0.35 : -0.35, 0.1), { delay: i * 0.15, life: 0.6, w: 0.28, to: p(foe, 0.1, i ? 0.4 : -0.4, 0.1) })))
      }
    },
  },
  turtonator: {
    color: 'fire',
    hit({ fx, me, after }) {
      guard(fx, me, 'fire', 2.4)
      times(8, (i) => fx.add('spike', 'fire', round(me, i, 8, 0.4), { life: 0.45, w: 0.8, to: round(me, i, 8, 1.2), turn: (-i / 8) * 2 * PI - PI / 2 }))
      fx.add('ring', 'fire', floor(me), { life: 0.6, w: 3 })
      for (const n of [1, 2]) after(n, () => me.alive && fx.add('dome', 'fire', p(me, 0.6), { life: 0.7, w: 2.2 }))
    },
  },
  volcarona: {
    color: 'fire',
    hit({ fx, me, foes, after }) {
      // 불꽃을 두르고 춤춘다.
      times(8, (i) => fx.add('flame', 'fire', round(me, i, 8, 1.1, 0.1), { delay: i * 0.03, life: 0.5, w: 0.55, h: 0.9, to: round(me, i + 2, 8, 1.1, 0.5) }))
      for (const foe of foes) {
        times(4, (i) => fx.add('leaf', 'fire', p(me, 0.8), { delay: i * 0.04, life: 0.3, w: 1, to: near(foe, 0.6), arc: 0.6, spin: 5 }))
        fx.add('burst', 'fire', p(foe), { delay: 0.28, life: 0.32, w: 1.7 })
      }
      after(0.4, () => rise(fx, me, 'arrow', 'fire', 2))
    },
  },
  aggron: {
    color: 'steel',
    shake: 0.06,
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      fx.add('lance', 'steel', p(me, 1.2), { life: 0.2, w: 0.9, h: 1.6, to: p(foe, 0.3) })
      fx.add('ring', 'steel', floor(foe), { delay: 0.16, life: 0.5, w: 3.4 })
      fx.add('burst', 'fighting', p(foe), { delay: 0.16, life: 0.32, w: 2.2 })
      fx.add('crack', 'rock', floor(foe), { delay: 0.16, life: 0.8, w: 2.4 })
      rocks(fx, foe, 'steel', 4, 0.16)
      after(0.35, () => rise(fx, me, 'arrow', 'steel', 2))
    },
  },
  starmie: {
    color: 'electric',
    hit({ fx, me, foes }) {
      foes.forEach((foe, n) =>
        times(3, (i) => {
          fx.add('star', 'electric', p(me, 0.7), { delay: n * 0.04 + i * 0.06, life: 0.28, w: 1.1, to: near(foe, 0.3), arc: 0.4 + i * 0.4, spin: 5 })
          fx.add('burst', 'electric', near(foe, 0.3), { delay: n * 0.04 + i * 0.06 + 0.26, life: 0.2, w: 0.7 })
        }),
      )
      fx.add('burst', 'water', p(me, 0.6), { life: 0.3, w: 1.6 })
    },
  },
  medicham: {
    color: 'fighting',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('lance', 'fighting', p(me, 1.6), { life: 0.16, w: 0.45, h: 2.2, to: p(foe) })
      cut(fx, foe, 'fighting', { delay: 0.08, w: 2.6, turn: PI / 2 })
      impact(fx, foe, 'fighting', 1.9, 0.12)
      times(3, (i) => fx.add('star', 'electric', p(foe, 0.8), { delay: 0.16, life: 0.4, w: 0.8, to: round(foe, i, 3, 1.1, 1.2), spin: 3 }))
    },
  },
  scovillain: {
    color: 'fire',
    hit({ fx, me, foes, after }) {
      const [main] = foes
      if (!main) return
      times(5, (i) => fx.add('orb', i % 2 ? 'grass' : 'fire', p(me, 0.8), { delay: i * 0.03, life: 0.24, w: 0.5, to: near(main, 0.6), arc: 0.9 }))
      for (const foe of foes) {
        fx.add('burst', 'fire', p(foe), { delay: 0.2, life: 0.25, w: 1.3 })
        fx.add('pool', 'fire', floor(foe), { delay: 0.2, life: 0.9, w: 1.6 })
        fx.add('flame', 'fire', p(foe, 0.02, -0.5, 0.2), { delay: 0.35, life: 0.7, w: 0.5, h: 0.9 })
        after(0.45, () => weaken(fx, foe, 'fire'))
      }
    },
  },
  clodsire: {
    color: 'poison',
    hit({ fx, me, foes }) {
      times(10, (i) => {
        const at = round(me, i, 10, i % 2 ? 3 : 1.8, 0.2)
        fx.add('spike', 'poison', p(me, 0.5), { life: 0.35, w: 1, to: at, arc: 1.2 })
        fx.add('spike', 'poison', at, { delay: 0.35, life: 0.9, w: 1 })
      })
      for (const foe of foes) fx.add('bubble', 'poison', p(foe, 0.1), { delay: 0.3, life: 0.9, w: 1.2, h: 1.4 })
      guard(fx, me, 'poison', 2.2)
    },
  },
  sylveon: {
    color: 'fairy',
    hit({ fx, me }) {
      // 별에 소원을 빈다. 2초 뒤에 별이 내려온다.
      times(5, (i) => fx.add('star', i % 2 ? 'fairy' : 'electric', p(me, 0.8), { delay: i * 0.08, life: 0.7, w: 1, to: p(me, 4, (i - 2) * 0.5), spin: 4 }))
      fx.add('ring', 'fairy', floor(me), { life: 0.6, w: 2.4 })
    },
    again({ fx, allies, after }) {
      for (const ally of allies) {
        fx.add('star', 'electric', p(ally, 4), { life: 0.3, w: 1.2, to: p(ally, 0.6), spin: 4 })
        fx.add('burst', 'fairy', p(ally, 0.6), { delay: 0.28, life: 0.4, w: 2 })
        fx.add('ring', 'fairy', floor(ally), { delay: 0.28, life: 0.5, w: 2.2 })
        after(0.35, () => rise(fx, ally, 'plus', 'grass', 3))
      }
    },
  },
  diancie: {
    color: 'fairy',
    hit({ fx, me, foes, allies }) {
      times(14, (i) => fx.add('gem', i % 3 ? 'fairy' : 'ice', p(me, 0.6), { delay: (i % 3) * 0.05, life: 0.45, w: 1 + (i % 2) * 0.4, to: round(me, i, 14, 3.2, 0.5), arc: 0.9, spin: 3 }))
      fx.add('ring', 'fairy', floor(me), { life: 0.6, w: hexes(2) })
      for (const foe of foes) fx.add('burst', 'fairy', p(foe), { delay: gap(me, foe) * 0.07, life: 0.35, w: 1.7 })
      for (const ally of allies) guard(fx, ally, 'fairy')
    },
  },
  tinkaton: {
    color: 'steel',
    shake: 0.12,
    wind(fx, me, seconds) {
      fx.add('hammer', 'fairy', p(me, 1.4, -0.3), { life: seconds, w: 2 })
    },
    hit({ fx, me, foes: [foe, ...rest] }) {
      if (!foe) return
      // 자루가 쓴 쪽을 향한 채 위에서 넘어온다.
      const s = me.x < foe.x ? -1 : 1
      fx.add('hammer', 'fairy', p(foe, 2.2, s * 1.1), { life: 0.17, w: 2, spin: (s * PI) / 2, to: p(foe, 0.8, s * 0.6) })
      fx.add('hammer', 'fairy', p(foe, 0.8, s * 0.6), { delay: 0.17, life: 0.12, w: 2, turn: (s * PI) / 2 })
      impact(fx, foe, 'fairy', 2.6, 0.15)
      fx.add('crack', 'rock', floor(foe), { delay: 0.15, life: 1, w: hexes(1) })
      for (const v of rest) fx.add('burst', 'steel', p(v), { delay: 0.22, life: 0.3, w: 1.6 })
      rocks(fx, foe, 'steel', 5, 0.16)
    },
  },
  genesect: {
    // 마그넷봄: 폭탄 다섯이 제각기 휘어 날아가 붙은 뒤 터진다.
    color: 'steel',
    hit({ fx, me, foes: [foe] }) {
      if (!foe) return
      fx.add('burst', 'steel', p(me, 0.9), { life: 0.25, w: 1.4 })
      times(5, (i) => {
        const at = near(foe, 0.45)
        const delay = i * 0.07
        fx.add('orb', 'steel', p(me, 0.9, (i - 2) * 0.25), { delay, life: 0.26, w: 0.55, to: at, arc: 0.4 + (i % 3) * 0.5 })
        fx.add('bolt', 'electric', at, { delay: delay + 0.22, life: 0.12, w: 0.06, to: p(foe, 0.6) })
        fx.add('burst', 'fire', at, { delay: delay + 0.26, life: 0.28, w: 1.2 })
      })
      fx.add('ring', 'steel', floor(foe), { delay: 0.5, life: 0.4, w: 2.4 })
    },
  },

  // ── 5코스트 ──
  dragonite: {
    color: 'dragon',
    hit({ fx, me }) {
      times(4, (i) => fx.add('flame', 'dragon', round(me, i, 4, 1, 0.02), { life: 0.4, w: 0.5, h: 1.2 }))
      times(2, (i) => fx.add('ring', 'dragon', floor(me), { delay: i * 0.15, life: 0.6, w: 3.6 }))
      fx.add('bang', 'dragon', p(me, 1.5), { life: 0.6, w: 1.3 })
    },
    again({ fx, me, foes: [foe] }) {
      for (const x of [-0.6, 0.6]) fx.add('flame', 'dragon', p(me, 0.02, x), { life: 0.3, w: 0.4, h: 0.8 })
      if (!foe) return
      const turn = Math.random() * 2 * PI
      fx.add('slash', 'dragon', p(foe), { life: 0.26, w: 2.5, turn, spin: 1.5 })
      fx.add('slash', 'fire', p(foe), { delay: 0.07, life: 0.24, w: 2, turn: turn + PI, spin: 1.5 })
      impact(fx, foe, 'dragon', 1.9, 0.05)
    },
  },
  palkia: {
    color: 'dragon',
    shake: 0.1,
    hit({ fx, me, foes }) {
      if (!foes.length) return
      // 적이 선 줄을 따라 공간이 갈라진다.
      const zs = foes.map((f) => f.z)
      const rows = Math.max(...zs) - Math.min(...zs) > 1 ? [Math.min(...zs), Math.max(...zs)] : [zs[0]]
      fx.add('slash', 'fairy', p(me, 0.8), { life: 0.3, w: 2.6, turn: 0.5 })
      rows.forEach((z, i) => {
        const [from, to] = [{ x: -6.8, y: 0.1, z: z + 0.3 }, { x: 6.8, y: 0.1, z: z - 0.3 }]
        fx.add('beam', 'dragon', from, { delay: i * 0.08, life: 0.32, w: 0.14, to })
        fx.add('beam', 'fairy', from, { delay: i * 0.08, life: 0.32, w: 0.07, to })
      })
      for (const foe of foes) {
        cut(fx, foe, 'fairy', { delay: 0.14, w: 2, turn: 0.4 })
        times(3, (i) => fx.add('gem', 'dragon', p(foe), { delay: 0.2, life: 0.5, w: 0.7, to: round(foe, i, 3, 1, 1.1), spin: 3 }))
      }
    },
  },
  electivire: {
    color: 'electric',
    hit({ fx, me, after }) {
      const spark = () => {
        for (const s of [-1, 1]) fx.add('bolt', 'electric', p(me, 0.4, s * 0.3), { life: 0.3, w: 0.09, to: p(me, 1.3, s * 0.8) })
      }
      times(2, (i) => fx.add('ring', 'electric', floor(me), { delay: i * 0.15, life: 0.45, w: 2.4 }))
      for (const s of [-1, 1]) fx.add('fist', 'electric', p(me, 0.6, s * 0.7), { life: 0.7, w: 1, to: p(me, 1.3, s * 0.9) })
      spark()
      after(0.35, () => rise(fx, me, 'arrow', 'electric', 2))
      for (const n of [1, 2, 3, 4]) after(n, () => me.alive && spark())
    },
  },
  cradily: {
    color: 'grass',
    hit({ fx, me, foes, after }) {
      fx.add('crack', 'grass', floor(me), { life: 1.4, w: hexes(2) })
      fx.add('ice', 'grass', p(me, 0.02, 0, 0.4), { life: 1.1, w: 2, h: 0.8 })
      for (const foe of foes) {
        fx.add('ice', 'grass', p(foe, 0.02, 0, 0.35), { delay: 0.15, life: 1, w: 1.5, h: 0.8 })
        fx.add('whip', 'grass', p(me, 0.1), { delay: 0.05, life: 0.6, w: 0.1, to: p(foe, 0.2) })
      }
      for (const n of [1, 2, 3, 4]) after(n, () => rise(fx, me, 'plus', 'grass', 2))
    },
    again({ fx, foes }) {
      for (const foe of foes) fx.add('ice', 'grass', p(foe, 0.02, 0, 0.35), { life: 0.8, w: 1.4, h: 0.7 })
    },
  },
  lopunny: {
    color: 'normal',
    jump: true,
    hit({ fx, me, foes: [foe], after }) {
      fx.add('ring', 'normal', floor(me), { life: 0.4, w: 2.2 })
      fx.add('cloud', 'normal', p(me, 0.2), { life: 0.5, w: 1.6, h: 0.7 })
      times(3, (i) => fx.add('lance', 'normal', p(me, 0.2, (i - 1) * 0.4), { life: 0.3, w: 0.1, h: 1, to: p(me, 2.6, (i - 1) * 0.4) }))
      // 내려찍을 자리를 알린다.
      if (foe) times(3, (i) => after(0.2 + i * 0.25, () => fx.add('ring', 'fighting', floor(foe), { life: 0.3, w: 2 })))
    },
    again({ fx, foes }) {
      const [main] = foes
      if (!main) return
      fx.add('lance', 'fighting', p(main, 6), { life: 0.14, w: 0.7, h: 3, to: p(main, 0.2) })
      impact(fx, main, 'fighting', 3, 0.08)
      fx.add('crack', 'ground', floor(main), { delay: 0.08, life: 0.9, w: hexes(1) })
      for (const foe of foes.slice(1)) fx.add('burst', 'normal', p(foe), { delay: 0.14, life: 0.3, w: 1.5 })
      rocks(fx, main, 'ground', 5, 0.1)
    },
  },
  jynx: {
    color: 'fairy',
    hit({ fx, me, foes }) {
      for (const foe of foes) {
        times(3, (i) => fx.add('heart', 'fairy', p(me, 0.9), { delay: i * 0.05, life: 0.35, w: 1.5 - i * 0.3, to: p(foe, 0.6), arc: 0.8 }))
        fx.add('heart', 'fairy', p(foe, 0.7), { delay: 0.35, life: 0.45, w: 1.9 })
        fx.add('ring', 'dark', floor(foe), { delay: 0.35, life: 0.5, w: 2.4 })
        times(3, (i) => fx.add('sleep', 'psychic', p(foe, 0.9, 0.2), { delay: 0.6 + i * 0.15, life: 0.65, w: 0.9, to: p(foe, 1.9, 0.8) }))
      }
    },
  },
  incineroar: {
    color: 'dark',
    hit({ fx, me, foes, after }) {
      // 두 팔을 벌리고 빙글빙글 돈다.
      times(6, (i) => fx.add('slash', i % 2 ? 'fire' : 'dark', p(me), { delay: i * 0.07, life: 0.28, w: 3.6, turn: i * 1.05, spin: 2 }))
      fx.add('ring', 'fire', floor(me), { delay: 0.1, life: 0.6, w: hexes(1) })
      for (const foe of foes) {
        fx.add('burst', 'fire', p(foe), { delay: 0.15, life: 0.3, w: 1.6 })
        after(0.35, () => weaken(fx, foe, 'dark'))
      }
      guard(fx, me, 'fire', 2.2)
    },
  },
  marshadow: {
    color: 'ghost',
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      fx.add('pool', 'ghost', floor(foe), { life: 1, w: 2.2 })
      fx.add('lance', 'ghost', p(me, 0.2), { life: 0.16, w: 0.5, h: 2.4, to: p(foe, 0.4) })
      fx.add('palm', 'ghost', p(foe, 0.1), { delay: 0.1, life: 0.35, w: 1.4, to: p(foe, 1.4) })
      impact(fx, foe, 'ghost', 2.5, 0.14)
      drain(fx, foe, me, 'ghost', 7, 0.3)
      after(0.4, () => weaken(fx, foe, 'ghost'))
      after(0.7, () => rise(fx, me, 'arrow', 'ghost', 2))
    },
  },
  salazzle: {
    color: 'poison',
    hit({ fx, me, foes }) {
      fx.add('ring', 'poison', floor(me), { life: 0.7, w: 9 })
      for (const foe of foes) {
        const delay = gap(me, foe) * 0.035
        fx.add('web', 'poison', floor(foe), { delay, life: 0.9, w: 2 })
        fx.add('cloud', 'poison', p(foe), { delay: delay + 0.05, life: 0.6, w: 1.3, h: 0.8 })
        fx.add('bubble', 'poison', p(foe, 0.1), { delay: delay + 0.15, life: 0.8, w: 1.2, h: 1.5 })
      }
    },
  },
  pangoro: {
    color: 'fighting',
    hit({ fx, me, foes: [foe], after }) {
      if (!foe) return
      // 뒤로 크게 넘겨 던지고, 떨어진 자리에 먼지가 인다.
      times(2, (i) => fx.add('slash', i ? 'dark' : 'fighting', p(me, 0.9), { delay: i * 0.08, life: 0.35, w: 3, turn: i * 0.5, spin: -2 }))
      fx.add('gust', 'normal', p(foe, 0.8), { life: 0.4, w: 2.4, h: 1.4 })
      guard(fx, me, 'fighting', 2.2)
      after(0.35, () => {
        impact(fx, foe, 'fighting', 2.6)
        fx.add('crack', 'ground', floor(foe), { life: 0.9, w: 3 })
        fx.add('cloud', 'ground', p(foe, 0.1), { life: 0.4, w: 1.8, h: 0.5 })
        rocks(fx, foe, 'ground', 4)
      })
    },
  },
}

/** 기술을 쓰기 seconds 초 전에 힘을 모은다. */
export function windUp(fx: Fx, scene: Scene | undefined, me: UnitView, seconds: number): void {
  if (!scene) return
  if (scene.wind) return scene.wind(fx, me, seconds)
  fx.add('charge', scene.color, p(me, 0.7), { life: seconds, w: 1.4 })
  fx.add('ring', scene.color, floor(me), { life: seconds, w: 1.9 })
}
