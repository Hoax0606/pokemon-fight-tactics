import { SYNERGIES } from '../data/synergies'
import type { TypeId } from '../game/types'
import type { UnitView } from './player'
import type { SkillFxApi } from './SkillFx'
import { TOPS } from './topScenes'
import { PI, floor, p, round, times } from './skillScenes'

type Pen = Pick<SkillFxApi, 'add'>
/** 한 마리에게서 나오는 작은 효과. n 은 조각 수로, 단계가 오를 때마다 하나씩 는다. 몸을 가리지 않게 발밑과 둘레만 쓴다. */
type Sign = (fx: Pen, v: UnitView, n: number) => void

const SIGNS: Record<TypeId, Sign> = {
  // 발밑에서 불길이 차례로 솟는다
  fire: (fx, v, n) => times(n, (i) => fx.add('flame', 'fire', round(v, i, n, 0.5, 0.02), { delay: i * 0.05, life: 0.6, w: 0.5, h: 0.75 })),
  // 물이 튀고 방울이 흩어진다
  water: (fx, v, n) => {
    fx.add('pool', 'water', floor(v), { life: 0.7, w: 1.5 })
    times(n, (i) => fx.add('orb', 'water', p(v, 0.1), { delay: 0.05, life: 0.55, w: 0.28, to: round(v, i, n, 0.85, 0.1), arc: 0.8 }))
  },
  // 잎이 돌며 떠오른다
  grass: (fx, v, n) => times(n, (i) => fx.add('leaf', 'grass', round(v, i, n, 0.8, 0.1), { delay: i * 0.05, life: 0.9, w: 0.62, to: round(v, i + 1, n, 0.9, 1.3), spin: i % 2 ? 4 : -4 })),
  // 짧은 번개가 발밑으로 떨어진다
  electric: (fx, v, n) => {
    times(n, (i) => {
      const at = round(v, i, n, 0.55, 0.05)
      fx.add('bolt', 'electric', { ...at, y: 1.3 }, { delay: i * 0.07, life: 0.25, w: 0.16, to: at })
    })
    fx.add('ring', 'electric', floor(v), { delay: 0.1, life: 0.4, w: 1.7 })
  },
  // 눈꽃이 내려앉는다
  ice: (fx, v, n) => times(n, (i) => fx.add('flake', 'ice', round(v, i, n, 0.7, 1.5), { delay: i * 0.05, life: 0.9, w: 0.8, to: round(v, i, n, 0.8, 0.15), spin: 2 })),
  // 주먹 도장이 위로 찍힌다
  fighting: (fx, v, n) => {
    times(n, (i) => fx.add('fist', 'fighting', round(v, i, n, 0.75, 0.2), { delay: i * 0.06, life: 0.6, w: 0.55, to: round(v, i, n, 0.85, 1.2) }))
    fx.add('ring', 'fighting', floor(v), { life: 0.35, w: 1.8 })
  },
  // 독 방울이 보글거린다
  poison: (fx, v, n) => times(n, (i) => fx.add('bubble', 'poison', round(v, i, n, 0.5, 0.05), { delay: i * 0.08, life: 0.7, w: 0.42, to: round(v, i, n, 0.55, 0.9) })),
  // 바닥이 갈라지고 흙이 튄다
  ground: (fx, v, n) => {
    fx.add('crack', 'ground', floor(v), { life: 0.8, w: 1.7 })
    times(n, (i) => fx.add('rock', 'ground', p(v, 0.05), { life: 0.45, w: 0.22, to: round(v, i, n, 0.8, 0.05), arc: 0.5 }))
  },
  // 바람이 스치며 작은 구름을 몰고 간다
  flying: (fx, v, n) => {
    times(n, (i) => fx.add('gust', 'flying', p(v, 0.15 + i * 0.3, -0.7), { delay: i * 0.07, life: 0.6, w: 2, h: 0.9, to: p(v, 0.3 + i * 0.3, 0.9), back: true }))
    times(n, (i) => fx.add('cloud', 'flying', round(v, i, n, 0.65, 0.1), { delay: i * 0.05, life: 0.75, w: 0.6, to: round(v, i + 0.6, n, 0.95, 0.5), back: true }))
  },
  // 빛 조각이 둘레를 돈다
  psychic: (fx, v, n) => {
    times(n, (i) => fx.add('orb', 'psychic', round(v, i, n, 0.8, 0.4), { delay: i * 0.04, life: 0.7, w: 0.3, to: round(v, i + 1, n, 0.8, 0.9) }))
    fx.add('charge', 'psychic', p(v, 0.5), { life: 0.5, w: 1.5 })
  },
  // 거미줄이 펼쳐지고 알갱이가 튄다
  bug: (fx, v, n) => {
    fx.add('web', 'bug', floor(v), { life: 0.75, w: 1.7 })
    times(n, (i) => fx.add('seed', 'bug', p(v, 0.2), { life: 0.55, w: 0.5, to: round(v, i, n, 0.85, 0.1), arc: 0.6 }))
  },
  // 돌이 떠올랐다 떨어진다
  rock: (fx, v, n) => times(n, (i) => fx.add('rock', 'rock', round(v, i, n, 0.6, 0.05), { delay: i * 0.04, life: 0.75, w: 0.6, to: round(v, i, n, 0.8, 0.05), arc: 1.1, spin: 2 })),
  // 연기가 발밑에서 새어 나온다
  ghost: (fx, v, n) => times(n, (i) => fx.add('cloud', 'ghost', round(v, i, n, 0.5, 0.1), { delay: i * 0.06, life: 0.85, w: 0.55, to: round(v, i, n, 0.75, 1.1), back: true })),
  // 비늘 같은 보석이 휘감아 오른다
  dragon: (fx, v, n) => {
    times(n, (i) => fx.add('gem', 'dragon', round(v, i, n, 0.7, 0.1), { delay: i * 0.08, life: 0.7, w: 0.7, to: round(v, i + 1, n, 0.6, 1.4), spin: 2 }))
    fx.add('flame', 'dragon', p(v, 0.02), { life: 0.6, w: 1.3, h: 1, back: true })
  },
  // 짧은 손톱자국이 엇갈린다
  dark: (fx, v, n) => {
    fx.add('pool', 'dark', floor(v), { life: 0.7, w: 1.5 })
    times(n, (i) => fx.add('slash', 'dark', round(v, i, n, 0.5, 0.5), { delay: i * 0.08, life: 0.28, w: 0.9, turn: (i / n) * PI, back: true }))
  },
  // 몸 앞이 번쩍이고 쇳조각이 빛난다
  steel: (fx, v, n) => {
    fx.add('dome', 'steel', p(v, 0.55), { life: 0.4, w: 1.4 })
    times(n, (i) => fx.add('star', 'steel', round(v, i, n, 0.6, 0.7), { delay: 0.1 + i * 0.06, life: 0.45, w: 0.75 }))
  },
  // 하트가 떠오른다
  fairy: (fx, v, n) => times(n, (i) => fx.add('heart', 'fairy', round(v, i, n, 0.5, 0.3), { delay: i * 0.07, life: 0.85, w: 0.75, to: round(v, i, n, 0.8, 1.4) })),
  // 별이 가볍게 떠오른다
  normal: (fx, v, n) => times(n, (i) => fx.add('star', 'normal', round(v, i, n, 0.6, 0.2), { delay: i * 0.06, life: 0.85, w: 0.8, to: round(v, i, n, 0.7, 1.4) })),
}

/** 내 진영의 가운데 */
export const MINE = 2.6

/** 시너지가 켜지거나 단계가 오르면 그 타입의 포켓몬에게서 타입마다 다른 작은 효과가 난다. 마지막이 아닌 3단계부터는 진영에 고리가, 마지막 단계에는 타입마다 다른 큰 연출(topScenes.ts)이 더해진다. */
export function synergyScene(pen: Pen, team: UnitView[], type: TypeId, tier: number, wait = 0): void {
  const fx: Pen = { add: (shape, color, at, o) => pen.add(shape, color, at, { ...o, delay: (o.delay ?? 0) + wait }) }
  for (const v of team) SIGNS[type](fx, v, 2 + tier)
  if (tier === SYNERGIES[type].tiers.length) TOPS[type](fx, team)
  else if (tier >= 3) fx.add('ring', type, { x: 0, y: 0.02, z: MINE }, { delay: 0.1, life: 0.7, w: 7 })
}
