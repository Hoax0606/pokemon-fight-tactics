import { EFFECT } from '../data/synergies'
import type { TypeId } from '../game/types'
import type { At } from './Particles'
import type { UnitView } from './player'
import type { Shape, SkillFxApi } from './SkillFx'
import { type Fx, PI, floor, guard, impact, near, p, round, times } from './skillScenes'

/** 전장 전체에 터지는 시너지. up 이면 위쪽이 적이다. */
type FieldScene = (fx: Fx, foes: UnitView[], up: boolean) => void

export const FIELD_SCENES: Record<'firestorm' | 'tidal' | 'tree' | 'freeze', FieldScene> = {
  /** 불비. 하늘에서 불덩이가 비스듬히 쏟아지고, 적마다 불기둥이 솟는다. */
  firestorm(fx, foes, up) {
    const drop = (at: At, delay: number, w: number) => {
      fx.add('lance', 'fire', p(at, 7, -2.2), { delay, life: 0.32, w: w * 0.32, h: 2.4, to: at })
      fx.add('orb', 'fire', p(at, 7, -2.2), { delay, life: 0.3, w: w * 0.7, to: at })
      fx.add('burst', 'fire', at, { delay: delay + 0.27, life: 0.3, w: w * 1.1 })
    }
    foes.forEach((foe, i) => {
      const delay = (i % 4) * 0.07
      drop(p(foe, 0.3), delay, 1.3)
      fx.add('flame', 'fire', p(foe, 0.02), { delay: delay + 0.28, life: 0.7, w: 1.2, h: 1.05, back: true })
      fx.add('ring', 'fire', floor(foe), { delay: delay + 0.28, life: 0.45, w: 2.4 })
    })
    times(14, (i) => {
      const at = { x: (Math.random() - 0.5) * 11, y: 0.1, z: (up ? -1 : 1) * (0.4 + Math.random() * 4.6) }
      drop(at, 0.05 + i * 0.05, 0.8)
      fx.add('flame', 'fire', { ...at, y: 0.02 }, { delay: 0.35 + i * 0.05, life: 0.6, w: 0.7, h: 1, back: true })
    })
  },
  /** 해일. 파도 두 줄이 자기 진영에서 적 진영 끝까지 쓸고 간다. */
  tidal(fx, _foes, up) {
    const end = up ? -5.6 : 5.6
    times(2, (row) =>
      times(8, (i) => {
        const x = (i - 3.5) * 1.75 + row * 0.8
        fx.add('splash', 'water', { x, y: 0, z: -end * 0.6 }, { delay: row * 0.16, life: 1.1, w: 2.6, h: row ? 1.5 : 2.4, to: { x, y: 0, z: end } })
      }),
    )
  },
  /** 거대한 나무. 판 가운데 뒤쪽에서 솟고, 적마다 발밑이 갈라진다. 적을 감은 덩굴은 풀릴 때까지 남는다(BINDS). */
  tree(fx, foes) {
    const root = { x: 0, z: 0.6 }
    fx.add('crack', 'ground', floor(root), { life: 1.5, w: 5 })
    fx.add('trunk', 'ground', p(root, 0), { life: 1.35, w: 2.6, h: 3.6, back: true })
    fx.add('crown', 'grass', p(root, 2.1, 0, -0.1), { delay: 0.22, life: 1.25, w: 5, h: 3.2, back: true })
    for (const foe of foes) fx.add('crack', 'ground', floor(foe), { delay: 0.1, life: 0.9, w: 1.9 })
    // 솟을 때와 오므라들 때 잎이 떨어진다.
    times(16, (i) => {
      const from = round(root, i, 16, 1 + (i % 3) * 0.8, 4.6)
      fx.add('leaf', 'grass', from, { delay: i < 6 ? 0.3 + i * 0.07 : 0.85 + (i - 6) * 0.05, life: 1, w: 0.55, to: { x: from.x * 1.5, y: 0.1, z: from.z + 0.4 }, spin: i % 2 ? 4 : -4 })
    })
  },
  /** 빙결. 눈보라가 판을 훑고 눈꽃이 떨어진다. 적을 가둔 얼음은 풀릴 때까지 남는다(BINDS). */
  freeze(fx, foes, up) {
    const z = up ? -2.6 : 2.6
    times(2, (i) => fx.add('gust', 'ice', { x: 0, y: 0.8, z: z + (i - 0.5) * 2.4 }, { delay: i * 0.1, life: 0.6, w: 13, h: 2, back: true }))
    times(16, (i) => {
      const at = { x: (Math.random() - 0.5) * 11, y: 3.6, z: z + (Math.random() - 0.5) * 5 }
      fx.add('flake', 'ice', at, { delay: i * 0.04, life: 0.9, w: 0.7, to: { x: at.x + 1, y: 0.1, z: at.z }, spin: 3 })
    })
    for (const foe of foes) {
      fx.add('ring', 'ice', floor(foe), { delay: 0.05, life: 0.5, w: 2.4 })
      fx.add('burst', 'ice', p(foe), { delay: 0.05, life: 0.3, w: 2 })
    }
  },
}

/** 기절이 풀릴 때까지 적을 감싸는 그림 */
export const BINDS: Partial<Record<keyof typeof FIELD_SCENES, { shape: Shape; color: 'grass' | 'ice'; w: number; h: number; /** 풀리는 순간 */ free: (fx: Fx, v: UnitView) => void }>> = {
  tree: { shape: 'vines', color: 'grass', w: 1.35, h: 1.15, free: (fx, v) => times(4, (i) => fx.add('leaf', 'grass', p(v, 0.6), { life: 0.5, w: 0.5, to: round(v, i, 4, 1, 0.2), arc: 0.5, spin: 3 })) },
  freeze: {
    shape: 'frost', color: 'ice', w: 1.5, h: 1.45,
    free: (fx, v) => times(6, (i) => fx.add('rock', 'ice', p(v, 0.7), { life: 0.45, w: 0.34, to: round(v, i, 6, 1.2, 0.1), arc: 0.6 })),
  },
}

/** 묶인 유닛과 그것을 감싼 그림, 그림이 놓인 자리 */
export interface Bound {
  v: UnitView
  fx: number
  /** 전투 중에 풀리는 순간 부른다. */
  free?: () => void
  x: number
  z: number
}
/** 묶는 그림을 유닛에 붙여 둔다. 기절이 풀리거나 쓰러지거나 전투가 끝나면 거둔다. 끝난 뒤에는 풀리는 사건이 오지 않는다. */
export const keepBound = (fx: Pick<SkillFxApi, 'release' | 'follow'>, bound: Bound[], over: boolean): Bound[] =>
  bound.filter((b) => {
    const { v } = b
    if (over || !v.alive || !v.statuses.has('stun')) {
      fx.release(b.fx)
      if (!over) b.free?.()
      return false
    }
    // 걷던 걸음을 마저 걷거나 기술에 끌려가면 따라간다.
    if (Math.abs(v.x - b.x) + Math.abs(v.z - b.z) > 0.02) {
      ;[b.x, b.z] = [v.x, v.z]
      fx.follow(b.fx, bindAt(v))
    }
    return true
  })
export const bindAt = (v: UnitView): At => p(v, 0, 0, 0.05)

/** 유닛 하나에게서 터지는 시너지 */
export const UNIT_SCENES: Record<'dragon' | 'rock' | 'flying', (fx: Fx, me: UnitView, to?: At) => void> = {
  /** 각성. 등 뒤로 용의 날개가 펼쳐지고 기운이 가늘게 솟구친다. */
  dragon(fx, me) {
    fx.add('wings', 'dragon', p(me, 0.25), { life: 1.1, w: 2.4, h: 1.65, back: true })
    fx.add('ring', 'dragon', floor(me), { life: 0.4, w: 1.9 })
    times(6, (i) => {
      const x = (i - 2.5) * 0.3
      fx.add('lance', 'dragon', p(me, 0.1, x, 0.1), { delay: 0.05 + ((i * 5) % 6) * 0.07, life: 0.45, w: 0.09, h: 1.3, to: p(me, 3.2, x * 1.3, 0.1) })
    })
  },
  /** 보호막이 깨지며 바위 조각이 사방으로 튄다. */
  rock(fx, me) {
    guard(fx, me, 'rock', 2)
    fx.add('ring', 'rock', floor(me), { life: 0.4, w: 2.4 })
    fx.add('crack', 'rock', floor(me), { life: 1, w: 4 })
    times(8, (i) => fx.add('rock', 'rock', p(me, 0.6), { life: 0.55, w: 0.5, to: round(me, i, 8, 1.9, 0.1), arc: 0.7 }))
  },
  /** 구름을 차고 날아올라 바람을 끌며 적 뒤에 내려앉는다. */
  flying(fx, me, to = p(me)) {
    const secs = EFFECT.flyingTime
    fx.add('cloud', 'flying', p(me, 0.15), { life: 0.4, w: 1.1, h: 0.6, back: true })
    times(2, (i) => fx.add('lance', 'flying', p(me, 0.9, i * 0.4 - 0.2), { delay: i * 0.06, life: secs, w: 0.1, h: 1.6, to: { ...to, y: 0.9 }, arc: 0.8 }))
    fx.add('gust', 'flying', { ...to, y: 0.6 }, { delay: secs - 0.05, life: 0.45, w: 2.2, h: 1.3 })
    fx.add('ring', 'flying', { ...to, y: 0.05 }, { delay: secs, life: 0.4, w: 2.2 })
  },
}

/** 되살아나는 모습. 고스트는 도깨비불, 풀은 새싹이다. */
export function reviveScene(fx: Fx, me: UnitView, by: TypeId): void {
  if (by === 'ghost') {
    fx.add('pool', 'ghost', floor(me), { life: 0.9, w: 1.4 })
    // 몸은 가리지 않는다. 도깨비불은 양옆에만 서고, 혼 하나가 위에서 몸으로 내려온다.
    for (const side of [-1, 1]) fx.add('flame', 'ghost', p(me, 0.05, side * 0.62, -0.1), { life: 0.9, w: 0.4, h: 0.95, back: true })
    fx.add('orb', 'ghost', p(me, 2.4), { life: 0.45, w: 0.45, to: p(me, 0.6) })
    fx.add('ring', 'ghost', floor(me), { delay: 0.42, life: 0.4, w: 1.9 })
    return
  }
  fx.add('ice', 'grass', p(me, 0.02), { life: 0.9, w: 1.8, h: 1.5, back: true })
  times(3, (i) => fx.add('lance', 'grass', p(me, 0.1, (i - 1) * 0.35), { delay: i * 0.08, life: 0.5, w: 0.09, h: 1.2, to: p(me, 2.8, (i - 1) * 0.35) }))
  fx.add('ring', 'grass', floor(me), { life: 0.6, w: 2.8 })
  times(8, (i) => fx.add('leaf', 'grass', near(me, 0.5, 0.2), { delay: i * 0.05, life: 0.8, w: 0.6, to: round(me, i, 8, 1.3, 1.8), spin: 3 }))
}

/** 시너지가 준 피해. from 은 그 시너지를 지닌 유닛, last 는 from 이 방금 때린 적이다. */
export const HIT_SCENES: Partial<Record<TypeId, (fx: Fx, foe: UnitView, from: UnitView, last: UnitView) => void>> = {
  /** 때린 적에게서 다음 적에게로 번개가 튄다. 6단계면 모두가 매번 튀기므로 적이 묻히지 않게 가늘고 짧다. */
  electric(fx, foe, _from, last) {
    fx.add('bolt', 'electric', p(last, 0.6), { life: 0.24, w: 0.08, to: p(foe, 0.6) })
    fx.add('burst', 'electric', p(foe, 0.6), { delay: 0.04, life: 0.2, w: 0.8 })
  },
  /** 두 번째 주먹. 첫 주먹과 반대쪽에서 들어온다. */
  fighting(fx, foe, from) {
    fx.add('fist', 'fighting', p(foe, 0.9, foe.x < from.x ? -1.1 : 1.1), { delay: 0.1, life: 0.2, w: 0.95, to: p(foe, 0.55) })
    impact(fx, foe, 'fighting', 1.5, 0.27)
  },
  /** 즉시 쓰러뜨림. 위에서 검은 줄기가 꽂히고 엇갈린 두 줄기로 벤다. */
  dark(fx, foe) {
    fx.add('lance', 'dark', p(foe, 4.5), { life: 0.2, w: 0.22, h: 3.4, to: p(foe, 0.2) })
    times(2, (i) => fx.add('slash', 'dark', p(foe, 0.6), { delay: 0.12 + i * 0.08, life: 0.3, w: 1.7, turn: PI / 4 + (i * PI) / 2 }))
    // 벤 자리에서 몸이 연기로 흩어져 올라간다.
    times(4, (i) => fx.add('cloud', 'dark', p(foe, 0.4, (i - 1.5) * 0.22), { delay: 0.3 + i * 0.04, life: 0.5, w: 0.5, h: 0.4, to: p(foe, 1.7 + (i % 2) * 0.4, (i - 1.5) * 0.4) }))
  },
  /** 몸이 쇠빛으로 번쩍이고 쇠침이 되돌아간다. foe 가 때린 쪽이다. */
  steel(fx, foe, from) {
    fx.add('dome', 'steel', p(from, 0.6), { life: 0.3, w: 1.5, h: 1.5 })
    fx.add('lance', 'steel', p(from, 0.6), { delay: 0.12, life: 0.28, w: 0.32, h: 1.2, to: p(foe, 0.6) })
    fx.add('burst', 'steel', p(foe, 0.6), { delay: 0.36, life: 0.28, w: 1.4 })
  },
}
