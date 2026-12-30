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
      '공격한 적이 3초 동안 화상 (1초마다 최대 체력의 1% 피해)',
      '화상 피해 2%',
      '화상 피해 3%, 쓰러진 적의 화상이 옆의 적에게 옮겨붙음',
      '전투를 시작할 때부터 적 모두 화상, 화상 피해 5%',
      '6초마다 불비가 내려 적 모두에게 큰 피해, 화상 입은 적은 회복하지 못함',
    ],
  },
  electric: {
    name: '전기',
    tiers: [2, 4, 6],
    values: [2, 4, 4],
    text: ['공격 3번마다 번개가 적 2마리에게 튀어 공격력의 50%만큼 특수 피해', '번개가 적 4마리에게 튀고 0.5초 기절시킴', '공격할 때마다 번개가 튐'],
  },
  fighting: {
    name: '격투',
    tiers: [2, 4, 6],
    values: [0.04, 0.06, 0.1],
    text: ['공격할 때마다 공격 속도 +4% (10번까지 쌓임)', '공격할 때마다 +6%', '공격할 때마다 +10%, 다 쌓이면 한 번에 두 번씩 때림'],
  },
  dragon: {
    name: '드래곤',
    tiers: [2, 3, 4, 5],
    values: [0.35, 0.5, 0.6, 1.6],
    text: ['전투 6초에 각성해 공격과 특공 +35%', '각성하면 +50%', '각성하면 +60%, 기력이 가득 참', '각성하면 +160%, 상태이상에 걸리지 않음, 기술이 옆의 적까지 맞힘'],
  },
  dark: {
    name: '악',
    tiers: [2, 4, 6],
    values: [0.2, 0.4, 0.6],
    text: ['체력이 40% 이하인 적에게 주는 피해 +20%', '주는 피해 +40%', '주는 피해 +60%, 체력이 12% 이하가 되면 바로 쓰러뜨림'],
  },
  flying: {
    name: '비행',
    tiers: [2, 4, 6],
    values: [0.15, 0.25, 0.45],
    text: ['기본 공격을 15% 확률로 피함', '25% 확률로 피함', '45% 확률로 피함, 전투를 시작하면 적 뒤로 날아감'],
  },
  steel: {
    name: '강철',
    tiers: [2, 4, 6],
    values: [15, 30, 60],
    text: ['방어와 특방 +15', '방어와 특방 +30', '방어와 특방 +60, 받은 피해의 15%를 되돌려줌'],
  },
  rock: {
    name: '바위',
    tiers: [2, 4, 6],
    values: [0.15, 0.25, 0.55],
    text: ['전투를 시작할 때 최대 체력의 15%만큼 보호막', '최대 체력의 25%만큼 보호막', '최대 체력의 55%만큼 보호막, 깨지면 옆의 적을 1초 기절시킴'],
  },
  ground: {
    name: '땅',
    tiers: [2, 4, 6],
    values: [150, 300, 700],
    text: ['최대 체력 +150', '최대 체력 +300', '최대 체력 +700, 다른 우리 편도 +200, 우리 편 모두 커지고 공격 +20%'],
  },
  grass: {
    name: '풀',
    tiers: [3, 5, 7, 10],
    values: [0.03, 0.04, 0.08, 0.08],
    text: ['2초마다 최대 체력의 3% 회복', '4% 회복, 넘친 만큼 보호막', '우리 편 모두 8% 회복', '전투 8초에 큰 나무가 적 모두를 3초 기절시킴, 그때부터 우리 편은 한 번씩 되살아남'],
  },
  water: {
    name: '물',
    tiers: [2, 4, 6, 8, 10],
    values: [15, 30, 35, 40, 40],
    text: ['기술을 쓰면 기력 15 회복', '기력 30 회복', '기력 35 회복, 다른 우리 편도 5 회복', '기력 40 회복, 전투 5초부터 12초마다 해일이 적 모두에게 피해', '해일이 적 모두를 2초 기절시킴'],
  },
  normal: {
    name: '노말',
    tiers: [2, 4, 6],
    values: [0.03, 0.05, 0.08],
    text: ['켜진 시너지 하나마다 최대 체력, 공격, 특공 +3%', '시너지 하나마다 +5%', '시너지 하나마다 +8%'],
  },
  ice: {
    name: '얼음',
    tiers: [2, 4, 6],
    values: [0.15, 0.3, 0.45],
    text: ['공격한 적의 공격 속도 2초 동안 -15%', '공격 속도 -30%', '공격 속도 -45%, 전투 8초에 적 모두 1.5초 동안 얼어붙음'],
  },
  poison: {
    name: '독',
    tiers: [2, 4, 6],
    values: [4, 9, 18],
    text: ['공격할 때마다 독이 쌓임 (5번까지, 하나에 1초마다 4 피해)', '독 하나에 1초마다 9 피해', '독 하나에 1초마다 18 피해, 독에 걸린 적은 회복이 절반'],
  },
  psychic: {
    name: '에스퍼',
    tiers: [2, 4, 6],
    values: [20, 55, 80],
    text: ['특공 +20', '특공 +55', '특공 +80, 기술을 쓰면 절반 위력으로 한 번 더 씀'],
  },
  ghost: {
    name: '고스트',
    tiers: [2, 4, 6],
    values: [1, 2, 99],
    text: ['처음 쓰러진 1마리가 5초 동안 되살아남', '처음 쓰러진 2마리가 되살아남', '고스트 모두 되살아남, 되살아난 뒤 2초 동안 피해를 받지 않음'],
  },
  bug: {
    name: '벌레',
    tiers: [2, 4, 6],
    values: [0.2, 0.33, 0.5],
    text: ['벌레가 쓰러질 때마다 남은 벌레의 공격 속도 +20%', '공격 속도 +33%', '공격 속도 +50%, 전투를 시작할 때 벌레마다 분신 1마리'],
  },
  fairy: {
    name: '페어리',
    tiers: [2, 3, 4, 5],
    values: [10, 20, 35, 999],
    text: ['전투를 시작할 때 우리 편 모두 기력 +10', '기력 +20', '기력 +35, 첫 상태이상을 막음', '기력이 가득 참, 8초 동안 상태이상에 걸리지 않음, 기술 위력 +30%'],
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
