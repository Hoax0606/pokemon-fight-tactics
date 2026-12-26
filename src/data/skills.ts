import type { Skill, SkillStep } from '../game/types'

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
    text: '대상의 방어를 절반 무시하고 물리 피해 {p185}',
    steps: [{ aim: 'target', physical: 185, pierce: 0.5 }],
  },
  arctozolt: {
    name: '전격부리', mana: 50,
    text: '대상에게 물리 피해 {p125}. 아직 기술을 안 쓴 적에게는 2배',
    steps: [{ aim: 'target', physical: 125, bonus: { when: 'targetFresh', by: 1 } }],
  },
  raichu: {
    name: '10만볼트', mana: 60,
    text: '대상에게 특수 피해 {s140}. 가까운 적 2마리에게 {s70}씩 튐',
    steps: [{ aim: 'target', special: 140 }, { aim: 'chain', n: 2, special: 70 }],
  },
  cacturne: {
    name: '바늘미사일', mana: 60,
    text: '물리 피해 {p40}짜리 바늘 5발. 대상이 쓰러지면 남은 바늘은 다음 적에게',
    steps: [{ aim: 'target', physical: 40, volley: 5 }],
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
    text: '대상에게 물리 피해 {p195}. 입힌 피해의 절반만큼 자신 회복',
    steps: [{ aim: 'target', physical: 195, drain: 0.5 }],
  },
  kingdra: {
    name: '하이드로펌프', mana: 80,
    text: '가장 멀리 있는 적에게 특수 피해 {s360}',
    steps: [{ aim: 'farthest', special: 360 }],
  },
  chandelure: {
    name: '병상첨병', mana: 60,
    text: '대상에게 특수 피해 {s170}. 걸린 상태이상 하나마다 +50%',
    steps: [{ aim: 'target', special: 170, bonus: { when: 'perStatus', by: 0.5 } }],
  },
  golisopod: {
    name: '만나자마자', mana: 80,
    text: '대상에게 물리 피해 {p220}. 전투에서 처음 쓸 때는 2배',
    steps: [{ aim: 'target', physical: 220, bonus: { when: 'firstCast', by: 1 } }],
  },
  golurk: {
    name: '헤비봄버', mana: 80,
    text: '대상에게 자신의 최대 체력 18%만큼 물리 피해. 자신에게 {s110} 보호막',
    steps: [{ aim: 'target', ofMaxHp: 0.18 }, { aim: 'self', shield: 110 }],
  },
  lucario: {
    name: '파동탄', mana: 60,
    text: '대상에게 특수 피해 {s280}. 쓰러뜨리면 기력 절반을 돌려받음',
    steps: [{ aim: 'target', special: 280, refund: 0.5 }],
  },
  starmie: {
    name: '스피드스타', mana: 90,
    text: '가까운 적 5마리에게 특수 피해 {s140}',
    steps: [{ aim: 'near', n: 5, special: 140 }],
  },
  medicham: {
    name: '무릎차기', mana: 70,
    text: '대상에게 물리 피해 {p480}. 쓰러뜨리지 못하면 자신도 최대 체력 10%를 잃음',
    steps: [{ aim: 'target', physical: 480, recoilOnFail: 0.1 }],
  },
  tinkaton: {
    name: '거대해머', mana: 100,
    text: '대상에게 물리 피해 {p460}, 그 주변 1칸의 적에게 {p230}',
    steps: [{ aim: 'target', physical: 460 }, { aim: 'ring', physical: 230 }],
  },
  genesect: {
    name: '테크노버스터', mana: 80,
    text: '일직선의 적 모두에게 특수 피해 {s250}. 뒤에 있는 적일수록 25%씩 더 아픔',
    steps: [{ aim: 'line', special: 250, bonus: { when: 'behind', by: 0.25 } }],
  },
  infernape: {
    name: '플레어드라이브', mana: 60,
    text: '대상에게 물리 피해 {p280}, 3초 화상. 자신도 최대 체력 8%를 잃음',
    steps: [{ aim: 'target', physical: 280, status: { name: 'burn', secs: 3 } }, { aim: 'self', recoil: 0.08 }],
  },
  lapras: {
    name: '냉동빔', mana: 80,
    text: '일직선의 적 모두에게 특수 피해 {s150}, 3초간 공격 속도 -20%',
    steps: [{ aim: 'line', special: 150, status: { name: 'slow', secs: 3, power: 0.2 } }],
  },
  swampert: {
    name: '탁류', mana: 80,
    text: '주변 1칸의 적에게 특수 피해 {s90}. 자신에게 {s130} 보호막',
    steps: [{ aim: 'around', special: 90 }, { aim: 'self', shield: 130 }],
  },
  chatot: {
    name: '수다', mana: 80,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s110}, 1초 기절',
    steps: [{ aim: 'splash', special: 110, status: { name: 'stun', secs: 1 } }],
  },
  'porygon-z': {
    name: '트라이어택', mana: 70,
    text: '가까운 적 3마리에게 특수 피해 {s80}. 차례로 화상, 감속, 0.5초 기절',
    steps: [{
      aim: 'near', n: 3, special: 80,
      eachStatus: [{ name: 'burn', secs: 3 }, { name: 'slow', secs: 3, power: 0.2 }, { name: 'stun', secs: 0.5 }],
    }],
  },
  sableye: {
    name: '속이기', mana: 60,
    text: '대상에게 물리 피해 {p150}, 1.5초 기절',
    steps: [{ aim: 'target', physical: 150, status: { name: 'stun', secs: 1.5 } }],
  },
  aurorus: {
    name: '얼어붙은바람', mana: 80,
    text: '자신에게 {s230} 보호막. 주변 1칸 적의 공격 속도 -20%, 3초',
    steps: [{ aim: 'self', shield: 230 }, { aim: 'around', status: { name: 'slow', secs: 3, power: 0.2 } }],
  },
  venomoth: {
    name: '수면가루', mana: 75,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s90}, 1.5초 기절',
    steps: [{ aim: 'splash', special: 90, status: { name: 'stun', secs: 1.5 } }],
  },
  abomasnow: {
    name: '눈보라', mana: 80,
    text: '주변 2칸의 적에게 특수 피해 {s145}, 3초간 공격 속도 -20%',
    steps: [{ aim: 'around', n: 2, special: 145, status: { name: 'slow', secs: 3, power: 0.2 } }],
  },
  charizard: {
    name: '열풍', mana: 80,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s160}, 3초 화상',
    steps: [{ aim: 'splash', special: 160, status: { name: 'burn', secs: 3 } }],
  },
  rhyperior: {
    name: '암석포', mana: 80,
    text: '대상에게 물리 피해 {p120}. 자신에게 {s170} 보호막',
    steps: [{ aim: 'target', physical: 120 }, { aim: 'self', shield: 170 }],
  },
  seismitoad: {
    name: '지진', mana: 70,
    text: '주변 2칸의 적에게 물리 피해 {p155}, 0.5초 기절',
    steps: [{ aim: 'around', n: 2, physical: 155, status: { name: 'stun', secs: 0.5 } }],
  },
  galvantula: {
    name: '일렉트릭네트', mana: 70,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s135}, 3초간 공격 속도 -30%',
    steps: [{ aim: 'splash', special: 135, status: { name: 'slow', secs: 3, power: 0.3 } }],
  },
  clodsire: {
    name: '독압정', mana: 80,
    text: '주변 2칸의 적에게 독 5중첩. 자신에게 {s240} 보호막',
    steps: [{ aim: 'around', n: 2, poison: 5 }, { aim: 'self', shield: 240 }],
  },
  diancie: {
    name: '다이아스톰', mana: 90,
    text: '주변 2칸의 적에게 물리 피해 {p105}. 자신과 옆 칸 아군에게 {s155} 보호막',
    steps: [{ aim: 'around', n: 2, physical: 105 }, { aim: 'besideAllies', shield: 155 }],
  },
  palkia: {
    name: '공간절단', mana: 120,
    text: '적이 가장 많은 가로 2줄에 특수 피해 {s250}, 1초 기절',
    steps: [{ aim: 'rows', special: 250, status: { name: 'stun', secs: 1 } }],
  },
  jynx: {
    name: '악마의키스', mana: 100,
    text: '가장 센 적 2마리에게 특수 피해 {s215}, 2초 기절',
    steps: [{ aim: 'strongFoes', n: 2, special: 215, status: { name: 'stun', secs: 2 } }],
  },
  blastoise: {
    name: '껍질에숨기', mana: 80,
    text: '자신에게 {s270} 보호막, 4초간 방어 +30',
    steps: [{ aim: 'self', shield: 270, mods: [{ stat: 'def', add: 30, secs: 4 }] }],
  },
  pelipper: {
    name: '순풍', mana: 60,
    text: '4초간 아군 전체의 공격 속도 +30%',
    steps: [{ aim: 'allies', mods: [{ stat: 'atkSpeed', mult: 0.3, secs: 4 }] }],
  },
  centiskorch: {
    name: '불꽃채찍', mana: 60,
    text: '대상과 주변 1칸의 적에게 물리 피해 {p120}, 4초간 방어 -15',
    steps: [{ aim: 'splash', physical: 120, mods: [{ stat: 'def', add: -15, secs: 4 }] }],
  },
  armarouge: {
    name: '아머캐논', mana: 70,
    text: '대상에게 특수 피해 {s210}. 4초간 자신의 방어 · 특수방어 -10',
    steps: [
      { aim: 'target', special: 210 },
      { aim: 'self', mods: [{ stat: 'def', add: -10, secs: 4 }, { stat: 'spDef', add: -10, secs: 4 }] },
    ],
  },
  wyrdeer: {
    name: '배리어러시', mana: 60,
    text: '대상에게 특수 피해 {s190}. 4초간 자신의 방어 +30',
    steps: [{ aim: 'target', special: 190 }, { aim: 'self', mods: [{ stat: 'def', add: 30, secs: 4 }] }],
  },
  victreebel: {
    name: '용해액', mana: 70,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s110}, 독 2중첩, 4초간 특수방어 -20',
    steps: [{ aim: 'splash', special: 110, poison: 2, mods: [{ stat: 'spDef', add: -20, secs: 4 }] }],
  },
  magearna: {
    name: '도우미', mana: 60,
    text: '가장 센 아군 2마리의 공격 · 특수공격 +50%, 5초',
    steps: [{
      aim: 'strongAllies', n: 2,
      mods: [{ stat: 'atk', mult: 0.5, secs: 5 }, { stat: 'spAtk', mult: 0.5, secs: 5 }],
    }],
  },
  volcarona: {
    name: '불꽃춤', mana: 80,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s205}. 쓸 때마다 자신의 특수공격 +15% (전투 끝까지)',
    steps: [{ aim: 'splash', special: 205 }, { aim: 'self', mods: [{ stat: 'spAtk', mult: 0.15 }] }],
  },
  aggron: {
    name: '바디프레스', mana: 70,
    text: '대상에게 물리 피해 {p150}에 자신의 방어 2배를 더해 줌. 4초간 자신의 방어 +40',
    steps: [{ aim: 'target', physical: 150, plusDef: 2 }, { aim: 'self', mods: [{ stat: 'def', add: 40, secs: 4 }] }],
  },
  scovillain: {
    name: '하바네로엑기스', mana: 80,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s190}, 3초 화상, 5초간 방어 · 특수방어 -20',
    steps: [{
      aim: 'splash', special: 190, status: { name: 'burn', secs: 3 },
      mods: [{ stat: 'def', add: -20, secs: 5 }, { stat: 'spDef', add: -20, secs: 5 }],
    }],
  },
  incineroar: {
    name: 'DD래리어트', mana: 90,
    text: '자신에게 {s250} 보호막. 주변 1칸의 적에게 방어를 무시하는 물리 피해 {p145}, 4초간 공격 -25%',
    steps: [
      { aim: 'self', shield: 250 },
      { aim: 'around', physical: 145, pierce: 1, mods: [{ stat: 'atk', mult: -0.25, secs: 4 }] },
    ],
  },
  salazzle: {
    name: '베놈트랩', mana: 110,
    text: '적 전체에게 특수 피해 {s110}, 독 3중첩. 이미 독에 걸려 있던 적은 4초간 공격 · 특수공격 -25%',
    steps: [{
      aim: 'allFoes', special: 110, poison: 3, onlyPoisoned: true,
      mods: [{ stat: 'atk', mult: -0.25, secs: 4 }, { stat: 'spAtk', mult: -0.25, secs: 4 }],
    }],
  },
  slowbro: {
    name: '게으름피우기', mana: 70,
    text: '3초에 걸쳐 자신의 체력 {s300} 회복',
    steps: [{ aim: 'self', heal: 300 / 3, repeat: { times: 3, secs: 1 } }],
  },
  venusaur: {
    name: '씨뿌리기', mana: 70,
    text: '대상에게 4초간 초당 특수 피해 {s50}. 입힌 만큼 자신 회복',
    steps: [{ aim: 'target', special: 50, drain: 1, repeat: { times: 4, secs: 1 }, perSecond: true }],
  },
  hydrapple: {
    name: '시럽봄', mana: 80,
    text: '대상과 주변 1칸의 적에게 특수 피해 {s200}. 4초간 공격 속도가 1초마다 10%씩 더 느려짐',
    steps: [
      { aim: 'splash', special: 200 },
      // 다음 번까지 끊기지 않게 1초보다 조금 길게 건다.
      { aim: 'splash', status: { name: 'slow', secs: 1.1, power: 0.1 }, repeat: { times: 4, secs: 1, ramp: true } },
    ],
  },
  sylveon: {
    name: '희망사항', mana: 80,
    text: '2초 뒤 가장 다친 아군 3마리의 체력 {s150} 회복, {s70} 보호막',
    steps: [{ aim: 'lowAllies', n: 3, heal: 150, shield: 70, delay: 2, late: true }],
  },
  mimikyu: {
    name: '치근거리기', mana: 70,
    text: '대상에게 물리 피해 {p260}. 자신이 다음에 받는 공격 한 번을 막음',
    steps: [{ aim: 'target', physical: 260 }, { aim: 'self', block: 1 }],
  },
  turtonator: {
    name: '트랩셸', mana: 80,
    text: '자신에게 {s280} 보호막. 3초간 옆에서 자신을 때린 적에게 특수 피해 {s60}씩',
    steps: [{ aim: 'self', shield: 280, thorns: { special: 60, secs: 3 }, lock: 3 }],
  },
  electivire: {
    name: '번개펀치', mana: 60,
    text: '5초간 공격 속도 +100%, 공격마다 특수 피해 {s110} 추가',
    steps: [{ aim: 'self', onHit: { special: 110, secs: 5 }, mods: [{ stat: 'atkSpeed', mult: 1, secs: 5 }], lock: 5 }],
  },
  marshadow: {
    name: '섀도스틸', mana: 80,
    text: '대상의 보호막을 모두 빼앗고 물리 피해 {p310}. 대상의 공격 20%를 전투 끝까지 빼앗음',
    steps: [{ aim: 'target', steal: 0.2, physical: 310 }],
  },
  swellow: {
    name: '제비반환', mana: 60,
    text: '체력 비율이 가장 낮은 적 옆으로 날아가 물리 피해 {p185}',
    steps: [{ aim: 'lowFoe', move: 'leap', physical: 185 }],
  },
  emolga: {
    name: '볼트체인지', mana: 60,
    text: '대상에게 특수 피해 {s180}. 적에게서 먼 빈 칸으로 2칸 물러남',
    steps: [{ aim: 'target', special: 180 }, { aim: 'self', move: 'retreat', far: 2 }],
  },
  scrafty: {
    name: '탁쳐서떨구기', mana: 70,
    text: '대상에게 물리 피해 {p120}, 기력 20 깎음. 자신에게 {s130} 보호막',
    steps: [{ aim: 'target', physical: 120, mana: -20 }, { aim: 'self', shield: 130 }],
  },
  pachirisu: {
    name: '날따름', mana: 70,
    text: '3초간 주변 2칸의 적이 자신만 공격. 자신의 체력 {s240} 회복',
    steps: [{ aim: 'around', n: 2, status: { name: 'taunt', secs: 3 } }, { aim: 'self', heal: 240, lock: 3 }],
  },
  dhelmise: {
    name: '앵커샷', mana: 80,
    text: '4칸 안의 가장 먼 적을 앞으로 끌어와 물리 피해 {p220}, 1초 기절',
    steps: [{ aim: 'hook', n: 4, move: 'pull', physical: 220, status: { name: 'stun', secs: 1 } }],
  },
  dragonite: {
    name: '역린', mana: 100,
    text: '3초간 날뛰며 0.5초마다 옆 칸의 적에게 물리 피해 {p150}. 그동안 상태이상 면역, 끝나면 자신이 1초 기절',
    steps: [
      { aim: 'self', status: { name: 'immune', secs: 3 }, busy: 3, lock: 3 },
      { aim: 'anyNear', move: 'leap', physical: 150, repeat: { times: 6, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
      { aim: 'self', status: { name: 'stun', secs: 1 }, delay: 3 },
    ],
  },
  cradily: {
    name: '뿌리박기', mana: 90,
    text: '4초간 1초마다 최대 체력 8% 회복. 주변 2칸의 적은 이동할 수 없고 초당 특수 피해 {s50}',
    steps: [
      { aim: 'self', busy: 4, lock: 4 },
      { aim: 'self', healOfMaxHp: 0.08, repeat: { times: 4, secs: 1 } },
      // 1초마다 새로 고르므로, 다음 번까지 끊기지 않게 조금 길게 묶는다.
      { aim: 'around', n: 2, status: { name: 'root', secs: 1.1 } },
      { aim: 'around', n: 2, status: { name: 'root', secs: 1.1 }, repeat: { times: 3, secs: 1 }, late: true, whileAlive: true },
      { aim: 'around', n: 2, special: 50, repeat: { times: 4, secs: 1 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  lopunny: {
    name: '뛰어오르기', mana: 90,
    text: '1초간 공중에 떠 맞지 않음. 내려오며 대상과 주변 1칸의 적에게 물리 피해 {p340}, 1초 기절',
    steps: [
      { aim: 'target', move: 'leap' },
      { aim: 'self', status: { name: 'invuln', secs: 1 }, busy: 1, lock: 1 },
      { aim: 'splash', physical: 340, status: { name: 'stun', secs: 1 }, delay: 1, late: true, whileAlive: true },
    ],
  },
  pangoro: {
    name: '배대뒤치기', mana: 90,
    text: '대상을 뒤쪽으로 3칸 던져 물리 피해 {p320}. 떨어진 자리 주변 1칸 0.5초 기절. 자신에게 {s280} 보호막',
    steps: [
      { aim: 'target', move: 'throw', far: 3, physical: 320 },
      { aim: 'splash', status: { name: 'stun', secs: 0.5 }, late: true },
      { aim: 'self', shield: 280 },
    ],
  },
}

/** 힘을 모으는 1초 동안 쓰러지지 않게 하고, 모은 뒤 적 전체에게 터뜨린다. */
const gather: SkillStep = { aim: 'self', status: { name: 'invuln', secs: 1 }, busy: 1 }
const burst: Pick<SkillStep, 'aim' | 'delay' | 'late'> = { aim: 'allFoes', delay: 1, late: true }

/** 5코스트가 3성이 되면 쓰는 강화된 기술. 모두 적 전체에 닿는다. 수치는 1성 기준이고 [임시]다. */
export const ULTIMATES: Record<string, Skill> = {
  dragonite: {
    name: '역린', mana: 60,
    text: '3초간 판 전체를 휩쓸며 0.5초마다 적 전체에게 물리 피해 {p110}. 그동안 상태이상 면역, 끝나도 기절하지 않음',
    steps: [
      { aim: 'self', status: { name: 'immune', secs: 3 }, busy: 3, lock: 3 },
      { aim: 'anyNear', n: 8, move: 'leap', repeat: { times: 6, secs: 0.5 }, late: true, whileAlive: true },
      { aim: 'allFoes', physical: 110, repeat: { times: 6, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  palkia: {
    name: '공간절단', mana: 60,
    text: '1초간 맞지 않고 힘을 모아 공간 전체를 가름. 적 전체에게 특수 피해 {s400}, 2초 기절',
    steps: [gather, { ...burst, special: 400, status: { name: 'stun', secs: 2 } }],
  },
  electivire: {
    name: '번개펀치', mana: 60,
    text: '5초간 공격 속도 +100%, 공격마다 특수 피해 {s110} 추가. 그동안 0.5초마다 적 전체에게 번개가 떨어져 특수 피해 {s70}',
    steps: [
      { aim: 'self', onHit: { special: 110, secs: 5 }, mods: [{ stat: 'atkSpeed', mult: 1, secs: 5 }], lock: 5 },
      { aim: 'allFoes', special: 70, repeat: { times: 10, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  cradily: {
    name: '뿌리박기', mana: 60,
    text: '4초간 1초마다 최대 체력 15% 회복. 적 전체가 이동할 수 없고 초당 특수 피해 {s150}',
    steps: [
      { aim: 'self', busy: 4, lock: 4 },
      { aim: 'self', healOfMaxHp: 0.15, repeat: { times: 4, secs: 1 } },
      // 1초마다 새로 고르므로, 다음 번까지 끊기지 않게 조금 길게 묶는다.
      { aim: 'allFoes', status: { name: 'root', secs: 1.1 } },
      { aim: 'allFoes', status: { name: 'root', secs: 1.1 }, repeat: { times: 3, secs: 1 }, late: true, whileAlive: true },
      { aim: 'allFoes', special: 150, repeat: { times: 4, secs: 1 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  lopunny: {
    name: '뛰어오르기', mana: 60,
    text: '1초간 공중에 떠 맞지 않음. 내려오며 땅 전체를 울려 적 전체에게 물리 피해 {p400}, 2초 기절',
    steps: [{ aim: 'target', move: 'leap' }, gather, { ...burst, physical: 400, status: { name: 'stun', secs: 2 } }],
  },
  jynx: {
    name: '악마의키스', mana: 60,
    text: '1초간 맞지 않고 힘을 모아 적 전체에게 특수 피해 {s380}, 3초 기절',
    steps: [gather, { ...burst, special: 380, status: { name: 'stun', secs: 3 } }],
  },
  incineroar: {
    name: 'DD래리어트', mana: 60,
    text: '자신에게 {s250} 보호막. 1초간 맞지 않고 돌며 힘을 모아 적 전체에게 방어를 무시하는 물리 피해 {p300}, 4초간 공격 -50%',
    steps: [
      { aim: 'self', shield: 250 },
      gather,
      { ...burst, physical: 300, pierce: 1, mods: [{ stat: 'atk', mult: -0.5, secs: 4 }] },
    ],
  },
  marshadow: {
    name: '섀도스틸', mana: 60,
    text: '1초간 그림자에 숨어 맞지 않다가 적 전체의 보호막을 모두 빼앗고 물리 피해 {p380}. 적마다 공격 20%를 전투 끝까지 빼앗음',
    steps: [gather, { ...burst, steal: 0.2, physical: 380 }],
  },
  salazzle: {
    name: '베놈트랩', mana: 60,
    text: '1초간 맞지 않고 독을 모아 적 전체에게 특수 피해 {s380}, 독 5중첩, 4초간 공격 · 특수공격 -50%',
    steps: [
      gather,
      { ...burst, special: 380, poison: 5, mods: [{ stat: 'atk', mult: -0.5, secs: 4 }, { stat: 'spAtk', mult: -0.5, secs: 4 }] },
    ],
  },
  pangoro: {
    name: '배대뒤치기', mana: 60,
    text: '자신에게 {s280} 보호막. 1초간 맞지 않고 힘을 모아 적 전체를 뒤쪽으로 3칸 던져 물리 피해 {p400}, 1초 기절',
    steps: [{ aim: 'self', shield: 280 }, gather, { ...burst, move: 'throw', far: 3, physical: 400, status: { name: 'stun', secs: 1 } }],
  },
}
