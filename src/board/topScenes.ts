import type { TypeId } from '../game/types'
import type { UnitView } from './player'
import type { SkillFxApi } from './SkillFx'
import { PI, p, round, times } from './skillScenes'

type Pen = Pick<SkillFxApi, 'add'>
/** 내 진영의 가운데 */
const C = { x: 0, z: 2.6 }
/** 진영 둘레의 i번째 자리 */
const rim = (i: number, n: number, k = 1, y = 0.02) => ({ x: C.x + Math.cos((i / n) * 2 * PI) * 5.4 * k, y, z: C.z + Math.sin((i / n) * 2 * PI) * 2.3 * k })
/** 진영 안에 고르게 흩어진 자리 */
const spot = (i: number, y = 0.02) => ({ x: ((i * 37) % 11) - 5, y, z: 0.7 + ((i * 17) % 9) * 0.45 })

/** 타입마다 마지막 단계를 맞췄을 때 내 진영에 펼쳐지는 큰 연출. 포켓몬이 보이도록 둘레를 주로 쓴다. */
export const TOPS: Record<TypeId, (fx: Pen, team: UnitView[]) => void> = {
  // 진영 둘레를 불길이 한 바퀴 돌며 치솟는다
  fire: (fx) => times(22, (i) => fx.add('flame', 'fire', rim(i, 22), { delay: i * 0.03, life: 0.8, w: 1.1, h: 1.9 })),
  // 낮은 물결 두 겹이 포켓몬 뒤로 왼쪽에서 오른쪽까지 쓸고 간다
  water: (fx) => {
    times(2, (row) => times(8, (i) => {
      const z = 0.4 + i * 0.6
      fx.add('splash', 'water', { x: -6.5, y: 0, z }, { delay: row * 0.2, life: 1.1, w: 2.2, h: row ? 0.7 : 1.1, to: { x: 6.5, y: 0, z }, back: true })
    }))
    times(14, (i) => fx.add('orb', 'water', spot(i, 0.1), { delay: 0.2 + i * 0.05, life: 0.6, w: 0.4, to: spot(i + 1, 0.1), arc: 1.4 }))
  },
  // 진영 둘레에 덩굴이 자라고 잎이 흩날린다
  grass: (fx) => {
    times(12, (i) => fx.add('vines', 'grass', rim(i, 12), { delay: i * 0.03, life: 1.3, w: 1.6, h: 1.5 }))
    times(18, (i) => fx.add('leaf', 'grass', spot(i, 0.2), { delay: 0.2 + i * 0.04, life: 1, w: 0.75, to: { ...spot(i, 2.6), x: spot(i).x + 1.5 }, spin: i % 2 ? 5 : -5 }))
  },
  // 굵은 번개가 차례로 내리친다
  electric: (fx) => times(9, (i) => {
    const at = rim((i * 4) % 9, 9, 0.9)
    fx.add('bolt', 'electric', { ...at, y: 6 }, { delay: i * 0.1, life: 0.3, w: 0.6, to: at })
    fx.add('burst', 'electric', { ...at, y: 0.3 }, { delay: i * 0.1 + 0.06, life: 0.3, w: 1.6 })
    fx.add('ring', 'electric', at, { delay: i * 0.1 + 0.06, life: 0.45, w: 2.2 })
  }),
  // 얼음 기둥이 둘러 돋고 눈보라가 지나간다
  ice: (fx) => {
    times(14, (i) => fx.add('ice', 'ice', rim(i, 14), { delay: i * 0.03, life: 1.2, w: 0.9, h: 1.7 }))
    times(2, (i) => fx.add('gust', 'ice', { x: -2, y: 0.8, z: 1.4 + i * 2.2 }, { delay: 0.2 + i * 0.12, life: 0.7, w: 11, h: 1.6, to: { x: 2, y: 0.8, z: 1.4 + i * 2.2 }, back: true }))
    times(14, (i) => fx.add('flake', 'ice', spot(i, 3), { delay: 0.1 + i * 0.05, life: 1, w: 0.8, to: spot(i, 0.1), spin: 3 }))
  },
  // 커다란 주먹이 위에서 바닥을 내리친다
  fighting: (fx) => {
    fx.add('fist', 'fighting', { ...C, y: 5.5 }, { life: 0.38, w: 3.6, to: { ...C, y: 1 }, turn: PI })
    fx.add('bang', 'fighting', { ...C, y: 1.4 }, { delay: 0.36, life: 0.35, w: 2.4 })
    fx.add('crack', 'fighting', { ...C, y: 0.02 }, { delay: 0.34, life: 1, w: 7 })
    times(3, (i) => fx.add('ring', 'fighting', { ...C, y: 0.02 }, { delay: 0.34 + i * 0.1, life: 0.6, w: 6 + i * 3 }))
    times(12, (i) => fx.add('rock', 'fighting', { ...C, y: 0.1 }, { delay: 0.34, life: 0.7, w: 0.6, to: rim(i, 12, 0.9), arc: 1.6 }))
  },
  // 독 웅덩이가 번지고 거품이 끓어오른다
  poison: (fx) => {
    times(9, (i) => fx.add('pool', 'poison', rim(i, 9, 0.95), { delay: i * 0.05, life: 1.2, w: 1.9 }))
    times(9, (i) => fx.add('splash', 'poison', rim(i, 9, 0.95), { delay: 0.1 + i * 0.05, life: 0.6, w: 1.2, h: 1.1 }))
    times(18, (i) => fx.add('bubble', 'poison', rim(i, 18, 0.8 + (i % 3) * 0.12, 0.05), { delay: 0.2 + i * 0.05, life: 0.8, w: 0.95, to: rim(i, 18, 0.8 + (i % 3) * 0.12, 1.8) }))
  },
  // 진영이 갈라지고 흙덩이가 솟는다
  ground: (fx) => {
    times(5, (i) => fx.add('crack', 'ground', { x: (i - 2) * 2.3, y: 0.02, z: C.z + (i % 2 ? 0.8 : -0.5) }, { delay: Math.abs(i - 2) * 0.12, life: 1.3, w: 4.4 }))
    times(16, (i) => fx.add('rock', 'ground', spot(i, 0.05), { delay: 0.1 + (i % 5) * 0.08, life: 0.8, w: 0.75, to: spot(i, 0.05), arc: 2.2, spin: 3 }))
  },
  // 구름을 몰고 온 큰 바람이 진영을 휩쓴다
  flying: (fx) => {
    times(10, (i) => {
      const at = { y: 0.3 + (i % 3) * 0.6, z: 0.4 + i * 0.48 }
      times(2, (k) => fx.add('gust', 'flying', { x: -7, ...at }, { delay: i * 0.04 + k * 0.05, life: 0.9, w: 6, h: 2.4, to: { x: 7, ...at }, back: true }))
    })
    times(12, (i) => fx.add('cloud', 'flying', { ...rim(i, 12, 1, 0.3), x: -6.5 }, { delay: i * 0.05, life: 0.95, w: 1.5, to: { ...rim(i, 12, 1, 0.9), x: 6.5 }, back: true }))
  },
  // 빛 조각이 가운데로 모였다가 한꺼번에 퍼진다
  psychic: (fx) => {
    times(18, (i) => fx.add('orb', 'psychic', rim(i, 18, 1, 0.5), { life: 0.6, w: 0.55, to: { ...C, y: 1.6 } }))
    fx.add('charge', 'psychic', { ...C, y: 1.6 }, { life: 0.6, w: 3 })
    fx.add('burst', 'psychic', { ...C, y: 1.6 }, { delay: 0.6, life: 0.4, w: 4 })
    times(18, (i) => fx.add('orb', 'psychic', { ...C, y: 1.6 }, { delay: 0.6, life: 0.7, w: 0.55, to: rim(i, 18, 1.15, 0.3), arc: 0.6 }))
    fx.add('ring', 'psychic', { ...C, y: 0.02 }, { delay: 0.6, life: 0.7, w: 12 })
  },
  // 진영을 덮는 큰 거미줄
  bug: (fx) => {
    fx.add('web', 'bug', { ...C, y: 0.02 }, { life: 1.4, w: 9.5 })
    times(16, (i) => fx.add('seed', 'bug', { ...C, y: 0.3 }, { delay: 0.1, life: 0.8, w: 0.8, to: rim(i, 16), arc: 1.4 }))
  },
  // 큰 바위들이 솟았다가 떨어지며 부서진다
  rock: (fx) => times(10, (i) => {
    const at = rim(i, 10, 0.95)
    fx.add('rock', 'rock', at, { delay: i * 0.04, life: 0.8, w: 1.5, to: { ...at, y: 0.3 }, arc: 2.6, spin: 2 })
    fx.add('burst', 'rock', { ...at, y: 0.3 }, { delay: 0.8 + i * 0.04, life: 0.35, w: 1.8 })
    fx.add('crack', 'ground', at, { delay: 0.8 + i * 0.04, life: 0.5, w: 1.8 })
  }),
  // 연기가 진영을 덮었다가 걷힌다
  ghost: (fx) => {
    times(20, (i) => fx.add('cloud', 'ghost', spot(i, 0.2), { delay: (i % 6) * 0.06, life: 1.2, w: 1.9, to: { ...spot(i, 0.9), x: spot(i).x * 1.3 }, back: true }))
    times(8, (i) => fx.add('flame', 'ghost', rim(i, 8, 0.95), { delay: 0.3 + i * 0.05, life: 0.8, w: 0.6, h: 1.1 }))
  },
  // 저마다 등 뒤로 날개가 펼쳐진다
  dragon: (fx, team) => {
    for (const v of team) {
      fx.add('wings', 'dragon', p(v, 0.1), { delay: 0.1, life: 1.2, w: 3, h: 2.1, back: true })
      times(5, (i) => fx.add('gem', 'dragon', round(v, i, 5, 0.8, 0.1), { delay: i * 0.05, life: 0.9, w: 0.7, to: round(v, i + 1, 5, 0.6, 2), spin: 2 }))
    }
    fx.add('ring', 'dragon', { ...C, y: 0.02 }, { delay: 0.1, life: 0.8, w: 11 })
  },
  // 바닥이 어두워지고 큰 손톱자국 세 줄이 그어진다
  dark: (fx) => {
    times(12, (i) => fx.add('cloud', 'dark', rim(i, 12), { delay: (i % 4) * 0.05, life: 1.2, w: 1.7, to: rim(i, 12, 0.85, 0.5), back: true }))
    times(3, (i) => fx.add('slash', 'dark', { x: (i - 1) * 2.2, y: 0.8, z: C.z }, { delay: 0.3 + i * 0.1, life: 0.45, w: 5, turn: 0.7 }))
  },
  // 쇠창이 둘러서고 하나씩 번쩍인다
  steel: (fx) => times(14, (i) => {
    const at = rim(i, 14)
    fx.add('lance', 'steel', { ...at, y: 5 }, { delay: i * 0.03, life: 0.3, w: 0.4, h: 1.8, to: { ...at, y: 0.7 } })
    fx.add('spike', 'steel', { ...at, y: 0.7 }, { delay: 0.28 + i * 0.03, life: 0.9, w: 1.4 })
    fx.add('star', 'steel', { ...at, y: 1.3 }, { delay: 0.5 + i * 0.05, life: 0.35, w: 1 })
  }),
  // 하트와 별이 쏟아진다
  fairy: (fx) => times(26, (i) => fx.add(i % 3 ? 'heart' : 'star', 'fairy', spot(i, 4.4), { delay: i * 0.035, life: 0.9, w: 0.95, to: spot(i, 0.2), spin: i % 3 ? 0 : 3 })),
  // 큰 별이 터지며 흩어진다
  normal: (fx) => {
    fx.add('ring', 'normal', { ...C, y: 0.02 }, { life: 0.7, w: 11 })
    times(24, (i) => fx.add('star', 'normal', { ...C, y: 0.6 }, { delay: (i % 2) * 0.18, life: 1, w: 1.15, to: rim(i, 24, i % 2 ? 0.65 : 1.05, 0.3), arc: 1.8, spin: 3 }))
  },
}
