import type { TypeId } from '../game/types'

export interface Synergy {
  name: string
  /** 단계가 켜지는 계열 수 */
  tiers: number[]
  /** 단계별 대표 수치. 비율은 0~1로 적는다. */
  values: number[]
  text: string[]
}

/** 효과와 수치는 모두 [임시]다. */
export const SYNERGIES: Record<TypeId, Synergy> = {
  fire: {
    name: '불꽃',
    tiers: [2, 4, 6, 8, 10],
    values: [0.01, 0.02, 0.03, 0.05, 0.05],
    text: [
      '공격이 3초 화상을 입힘 (초당 최대 체력 1%)',
      '화상 2%',
      '화상 3%, 쓰러진 적의 화상이 주변에 옮겨붙음',
      '전투 시작부터 적 전체 화상 5%',
      '6초마다 불비가 적 전체에 큰 피해, 화상 입은 적은 회복 불가',
    ],
  },
  electric: {
    name: '전기',
    tiers: [2, 4, 6],
    values: [2, 4, 4],
    text: ['3번째 공격마다 번개가 2명에게 튐', '번개가 4명에게 튀고 0.5초 마비', '모든 공격에서 번개'],
  },
  fighting: {
    name: '격투',
    tiers: [2, 4, 6],
    values: [0.04, 0.06, 0.1],
    text: ['공격마다 공격 속도 +4% (최대 10중첩)', '중첩당 +6%', '중첩당 +10%, 가득 차면 2연타'],
  },
  dragon: {
    name: '드래곤',
    tiers: [2, 3, 4, 5],
    values: [0.35, 0.5, 0.6, 1.6],
    text: [
      '전투 6초 후 각성해 공격·특수공격 +35%',
      '각성 +50%',
      '각성 +60%, 각성할 때 기력 가득',
      '각성 +160%, 상태이상 면역, 기술이 주변 적까지 맞힘',
    ],
  },
  dark: {
    name: '악',
    tiers: [2, 4, 6],
    values: [0.2, 0.4, 0.6],
    text: ['체력 40% 이하인 적에게 피해 +20%', '피해 +40%', '피해 +60%, 체력 12% 이하는 즉시 쓰러뜨림'],
  },
  flying: {
    name: '비행',
    tiers: [2, 4, 6],
    values: [0.15, 0.25, 0.45],
    text: ['기본 공격을 15% 회피', '25% 회피', '45% 회피, 시작할 때 적 뒤로 날아감'],
  },
  steel: {
    name: '강철',
    tiers: [2, 4, 6],
    values: [15, 30, 60],
    text: ['방어·특수방어 +15', '+30', '+60, 받은 피해의 15% 반사'],
  },
  rock: {
    name: '바위',
    tiers: [2, 4, 6],
    values: [0.15, 0.25, 0.55],
    text: ['시작할 때 최대 체력 15% 보호막', '25% 보호막', '55% 보호막, 깨질 때 주변 1초 기절'],
  },
  ground: {
    name: '땅',
    tiers: [2, 4, 6],
    values: [150, 300, 700],
    text: ['최대 체력 +150', '+300', '+700, 다른 아군 +200, 모든 아군 크기와 공격 증가'],
  },
  grass: {
    name: '풀',
    tiers: [3, 5, 7, 10],
    values: [0.03, 0.04, 0.08, 0.08],
    text: [
      '2초마다 체력 3% 회복',
      '4% 회복, 넘친 회복은 보호막',
      '8% 회복, 아군 전체 적용',
      '전투 8초에 거대한 나무가 적 전체를 3초 속박, 그때부터 아군은 한 번씩 되살아남',
    ],
  },
  water: {
    name: '물',
    tiers: [2, 4, 6, 8, 10],
    values: [15, 30, 35, 40, 40],
    text: [
      '기술을 쓴 뒤 기력 15 회복',
      '기력 30 회복',
      '기력 35 회복, 다른 아군도 5',
      '기력 40 회복, 5초에 해일, 그 뒤 12초마다',
      '해일이 적 전체를 휩쓸고 2초 기절',
    ],
  },
  normal: {
    name: '노말',
    tiers: [2, 4, 6],
    values: [0.03, 0.05, 0.08],
    text: ['켜진 시너지 1종당 체력·공격·특수공격 +3%', '1종당 +5%', '1종당 +8%'],
  },
  ice: {
    name: '얼음',
    tiers: [2, 4, 6],
    values: [0.15, 0.3, 0.45],
    text: ['공격한 적의 공격 속도 -15%', '-30%', '-45%, 전투 8초에 적 전체 1.5초 빙결'],
  },
  poison: {
    name: '독',
    tiers: [2, 4, 6],
    values: [4, 9, 18],
    text: ['공격마다 독 (최대 5중첩, 중첩당 초당 4 피해)', '중첩당 9', '중첩당 18, 중독된 적은 회복 절반'],
  },
  psychic: {
    name: '에스퍼',
    tiers: [2, 4, 6],
    values: [20, 55, 80],
    text: ['특수공격 +20', '+55', '+80, 기술이 절반 위력으로 한 번 더 발동'],
  },
  ghost: {
    name: '고스트',
    tiers: [2, 4, 6],
    values: [1, 2, 99],
    text: ['처음 쓰러진 1마리가 잠시 되살아남', '처음 2마리', '고스트 전부, 부활 직후 2초 무적'],
  },
  bug: {
    name: '벌레',
    tiers: [2, 4, 6],
    values: [0.2, 0.33, 0.5],
    text: ['벌레가 쓰러지면 남은 벌레 공격 속도 +20%', '+33%', '+50%, 시작할 때 벌레마다 분신 1마리'],
  },
  fairy: {
    name: '페어리',
    tiers: [2, 3, 4, 5],
    values: [10, 20, 35, 999],
    text: [
      '시작할 때 아군 전체 기력 +10',
      '기력 +20',
      '기력 +35, 첫 상태이상 무효',
      '기력 가득, 8초간 상태이상 면역, 기술 위력 +30%',
    ],
  },
}

export const TYPES = Object.keys(SYNERGIES) as TypeId[]

/** 단계 값 외의 효과 수치 [임시]. 시간은 초다. */
export const EFFECT = {
  /** 기술이 거는 화상(초당 최대 체력 비율)과 독(1중첩에 초당 피해). 시너지가 더 세면 그쪽을 따른다 */
  skillBurn: 0.01,
  skillPoison: 4,
  burnSeconds: 3,
  burnSpreadRadius: 1,
  firestormEvery: 6,
  firestormDamage: 0.15,
  boltEveryAttacks: 3,
  boltDamage: 0.5,
  boltStun: 0.5,
  fightingMaxStacks: 10,
  /** 비행이 전투가 시작되고 날아오르기까지와 날아가는 시간(초) */
  flyingAfter: 0.3, // [임시]
  flyingTime: 0.5, // [임시]
  dragonAwake: 6,
  darkBelow: 0.4,
  darkExecute: 0.12,
  steelReflect: 0.15,
  rockStun: 1,
  rockRadius: 1,
  groundAlly: 200,
  groundAtk: 0.2,
  groundScale: 1.25,
  grassEvery: 2,
  grassShieldMax: 0.2,
  treeAt: 8,
  treeStun: 3,
  reviveHp: 0.3,
  waterAlly: 5,
  tidalFirst: 5,
  tidalEvery: 12,
  tidalDamage: 0.1,
  tidalStun: 2,
  iceSeconds: 2,
  freezeAt: 8,
  freezeStun: 1.5,
  poisonMaxStacks: 5,
  poisonSeconds: 3,
  poisonHeal: 0.5,
  psychicRecast: 0.5,
  ghostSeconds: 5,
  ghostInvuln: 2,
  bugClone: 0.3,
  fairyImmune: 8,
  fairySkill: 0.3,
}
