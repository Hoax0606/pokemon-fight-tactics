import type { Skill } from '../game/types'

/**
 * 계열마다 하나뿐인 기술. 수치는 1성 기준이고 [임시]다.
 * 설명의 {p280}은 물리, {s130}은 특수 · 회복 · 보호막 수치이며 화면에서 별과 능력치를 반영해 바뀐다.
 */
export const SKILLS: Record<string, Skill> = {
  weavile: {
    name: '트리플악셀', mana: 50,
    text: '대상을 세 번 때려 물리 피해 {p40}, {p70}, {p110}',
    steps: [{ aim: 'target', physical: 40 }, { aim: 'target', physical: 70 }, { aim: 'target', physical: 110 }],
  },
  excadrill: {
    name: '드릴라이너', mana: 60,
    text: '대상의 방어를 절반 무시하고 물리 피해 {p200}',
    steps: [{ aim: 'target', physical: 200, pierce: 0.5 }],
  },
  arctozolt: {
    name: '전격부리', mana: 50,
    text: '대상에게 물리 피해 {p150}. 아직 기술을 안 쓴 적에게는 2배',
    steps: [{ aim: 'target', physical: 150, bonus: { when: 'targetFresh', by: 1 } }],
  },
  raichu: {
    name: '10만볼트', mana: 60,
    text: '대상에게 특수 피해 {s180}. 가까운 적 2마리에게 {s90}씩 튐',
    steps: [{ aim: 'target', special: 180 }, { aim: 'chain', n: 2, special: 90 }],
  },
  cacturne: {
    name: '바늘미사일', mana: 60,
    text: '물리 피해 {p50}짜리 바늘 5발. 대상이 쓰러지면 남은 바늘은 다음 적에게',
    steps: [{ aim: 'target', physical: 50, volley: 5 }],
  },
  bellossom: {
    name: '기가드레인', mana: 70,
    text: '가까운 적 2마리에게 특수 피해 {s110}. 입힌 피해의 절반만큼 자신 회복',
    steps: [{ aim: 'near', n: 2, special: 110, drain: 0.5 }],
  },
  nihilego: {
    name: '베놈쇼크', mana: 60,
    text: '대상에게 특수 피해 {s170}. 독에 걸린 적에게는 2배',
    steps: [{ aim: 'target', special: 170, bonus: { when: 'poisoned', by: 1 } }],
  },
  sawsbuck: {
    name: '우드혼', mana: 60,
    text: '대상에게 물리 피해 {p220}. 입힌 피해의 절반만큼 자신 회복',
    steps: [{ aim: 'target', physical: 220, drain: 0.5 }],
  },
  kingdra: {
    name: '하이드로펌프', mana: 90,
    text: '가장 멀리 있는 적에게 특수 피해 {s290}',
    steps: [{ aim: 'farthest', special: 290 }],
  },
  chandelure: {
    name: '병상첨병', mana: 60,
    text: '대상에게 특수 피해 {s190}. 걸린 상태이상 하나마다 +50%',
    steps: [{ aim: 'target', special: 190, bonus: { when: 'perStatus', by: 0.5 } }],
  },
  golisopod: {
    name: '만나자마자', mana: 80,
    text: '대상에게 물리 피해 {p200}. 전투에서 처음 쓸 때는 2배',
    steps: [{ aim: 'target', physical: 200, bonus: { when: 'firstCast', by: 1 } }],
  },
  golurk: {
    name: '헤비봄버', mana: 80,
    text: '대상에게 자신의 최대 체력 25%만큼 물리 피해. 자신에게 {s150} 보호막',
    steps: [{ aim: 'target', ofMaxHp: 0.25 }, { aim: 'self', shield: 150 }],
  },
  lucario: {
    name: '파동탄', mana: 60,
    text: '대상에게 특수 피해 {s280}. 쓰러뜨리면 기력 절반을 돌려받음',
    steps: [{ aim: 'target', special: 280, refund: 0.5 }],
  },
  starmie: {
    name: '스피드스타', mana: 90,
    text: '가까운 적 5마리에게 특수 피해 {s110}',
    steps: [{ aim: 'near', n: 5, special: 110 }],
  },
  medicham: {
    name: '무릎차기', mana: 70,
    text: '대상에게 물리 피해 {p420}. 쓰러뜨리지 못하면 자신도 최대 체력 10%를 잃음',
    steps: [{ aim: 'target', physical: 420, recoilOnFail: 0.1 }],
  },
  tinkaton: {
    name: '거대해머', mana: 100,
    text: '대상에게 물리 피해 {p460}, 그 주변 1칸의 적에게 {p230}',
    steps: [{ aim: 'target', physical: 460 }, { aim: 'ring', physical: 230 }],
  },
  genesect: {
    name: '테크노버스터', mana: 80,
    text: '일직선의 적 모두에게 특수 피해 {s210}. 뒤에 있는 적일수록 25%씩 더 아픔',
    steps: [{ aim: 'line', special: 210, bonus: { when: 'behind', by: 0.25 } }],
  },
}

export type PlaceholderKind = 'strike' | 'blast' | 'shield' | 'heal'

/** 아직 기술을 만들지 않은 계열이 쓴다. [임시] */
export function placeholder(kind: PlaceholderKind): Skill {
  const base = { name: '임시 기술', mana: 60 }
  if (kind === 'shield') return { ...base, text: '자신에게 {s200} 보호막', steps: [{ aim: 'self', shield: 200 }] }
  if (kind === 'heal') return { ...base, text: '가장 다친 아군의 체력 {s200} 회복', steps: [{ aim: 'lowAllies', heal: 200 }] }
  if (kind === 'blast')
    return { ...base, text: '대상과 주변 1칸의 적에게 특수 피해 {s200}', steps: [{ aim: 'splash', n: 1, special: 200 }] }
  return { ...base, text: '대상에게 특수 피해 {s200}', steps: [{ aim: 'target', special: 200 }] }
}
