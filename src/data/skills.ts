import type { Skill, SkillStep } from '../game/types'

/**
 * 계열마다 하나뿐인 기술. 수치는 1성 기준이고 [임시]다.
 * 설명의 {p280}은 공격력, {s130}은 특수공격력을 따르는 수치다. {h16}은 최대 체력, {d500}은 방어, {r100}은 특수방어의 몇 %인지다. 화면에는 "특수공격력의 130%/234%/421%" 처럼 별마다 적는다.
 * 강화된 기술에서 달라지는 수치는 {s250|400} 처럼 뒤에, 별마다 다른 나머지는 1/1/2초 처럼 그대로 적는다.
 */
export const SKILLS: Record<string, Skill> = {
  weavile: {
    name: '트리플악셀', mana: 50,
    text: '공격하던 적을 세 번 때려 차례로 {p40}, {p70}, {p110}만큼 물리 피해를 줍니다.',
    steps: [{ aim: 'target', physical: 40 }, { aim: 'target', physical: 70 }, { aim: 'target', physical: 110 }],
  },
  excadrill: {
    name: '드릴라이너', mana: 50,
    text: '공격하던 적에게 {p165}만큼 물리 피해를 줍니다. 적의 방어는 절반만 통합니다.',
    steps: [{ aim: 'target', physical: 165, pierce: 0.5 }],
  },
  arctozolt: {
    name: '전격부리', mana: 50,
    text: '공격하던 적에게 {p125}만큼 물리 피해를 줍니다. 아직 기술을 안 쓴 적이면 피해가 2배입니다.',
    steps: [{ aim: 'target', physical: 125, bonus: { when: 'targetFresh', by: 1 } }],
  },
  raichu: {
    name: '10만볼트', mana: 60,
    text: '공격하던 적에게 {s130}만큼 특수 피해를 줍니다. 전기가 가까운 적 2마리에게 튀어 {s65}만큼 더 줍니다.',
    steps: [{ aim: 'target', special: 130 }, { aim: 'chain', n: 2, special: 65 }],
  },
  cacturne: {
    name: '바늘미사일', mana: 60,
    text: '바늘을 5발 쏘아 한 발마다 {p40}만큼 물리 피해를 줍니다. 맞던 적이 쓰러지면 남은 바늘은 다음 적에게 날아갑니다.',
    steps: [{ aim: 'target', physical: 40, volley: 5 }],
  },
  bellossom: {
    name: '기가드레인', mana: 70,
    text: '가까운 적 2마리에게 {s95}만큼 특수 피해를 줍니다. 준 피해의 절반만큼 체력을 회복합니다.',
    steps: [{ aim: 'near', n: 2, special: 95, drain: 0.5 }],
  },
  nihilego: {
    name: '베놈쇼크', mana: 60,
    text: '공격하던 적에게 {s170}만큼 특수 피해를 줍니다. 독에 걸린 적이면 피해가 2배입니다.',
    steps: [{ aim: 'target', special: 170, bonus: { when: 'poisoned', by: 1 } }],
  },
  sawsbuck: {
    name: '우드혼', mana: 50,
    text: '공격하던 적에게 {p155}만큼 물리 피해를 줍니다. 준 피해의 절반만큼 체력을 회복합니다.',
    steps: [{ aim: 'target', physical: 155, drain: 0.5 }],
  },
  kingdra: {
    name: '하이드로펌프', mana: 80,
    text: '가장 멀리 있는 적에게 {s390}만큼 특수 피해를 줍니다.',
    steps: [{ aim: 'farthest', special: 390 }],
  },
  chandelure: {
    name: '병상첨병', mana: 60,
    text: '공격하던 적에게 {s235}만큼 특수 피해를 줍니다. 그 적이 걸린 상태이상 하나마다 피해가 50%씩 늘어납니다.',
    steps: [{ aim: 'target', special: 235, bonus: { when: 'perStatus', by: 0.5 } }],
  },
  golisopod: {
    name: '만나자마자', mana: 80,
    text: '공격하던 적에게 {p155} + {d50}만큼 물리 피해를 줍니다. 전투에서 처음 쓸 때는 피해가 2배입니다.',
    steps: [{ aim: 'target', physical: 155, physicalBy: { def: 0.5 }, bonus: { when: 'firstCast', by: 1 } }],
  },
  golurk: {
    name: '헤비봄버', mana: 80,
    text: '공격하던 적에게 자기 {h13}만큼 물리 피해를 줍니다. 자신은 {s90} + {d100}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'target', physicalBy: { hp: 0.13 } }, { aim: 'self', shield: 90, shieldBy: { def: 1 } }],
  },
  lucario: {
    name: '파동탄', mana: 60,
    text: '공격하던 적에게 {s300}만큼 특수 피해를 줍니다. 그 적이 쓰러지면 기력을 절반 돌려받습니다.',
    steps: [{ aim: 'target', special: 300, refund: 0.5 }],
  },
  starmie: {
    name: '스피드스타', mana: 90,
    text: '가까운 적 5마리에게 각각 {s135}만큼 특수 피해를 줍니다.',
    steps: [{ aim: 'near', n: 5, special: 135 }],
  },
  medicham: {
    name: '무릎차기', mana: 30,
    text: '공격하던 적에게 {p360}만큼 물리 피해를 줍니다. 쓰러뜨리지 못하면 자기 최대 체력의 3%를 잃습니다.',
    steps: [{ aim: 'target', physical: 360, recoilOnFail: 0.03 }],
  },
  tinkaton: {
    name: '거대해머', mana: 70,
    text: '공격하던 적에게 {p244}만큼 물리 피해를 줍니다. 그 바로 옆의 적들에게는 {p122}만큼 줍니다.',
    steps: [{ aim: 'target', physical: 244 }, { aim: 'ring', physical: 122 }],
  },
  genesect: {
    name: '마그넷봄', mana: 60,
    text: '공격하던 적에게 폭탄을 5발 쏘아 한 발마다 {p68}만큼 물리 피해를 줍니다. 적이 쓰러지면 남은 폭탄은 다음 적에게 갑니다.',
    steps: [{ aim: 'target', physical: 68, volley: 5 }],
  },
  infernape: {
    name: '플레어드라이브', mana: 50,
    text: '공격하던 적에게 {p140}만큼 물리 피해를 주고 6초 동안 화상을 입힙니다. 자신도 최대 체력의 3%를 잃습니다.',
    steps: [{ aim: 'target', physical: 140, status: { name: 'burn', secs: 6 } }, { aim: 'self', recoil: 0.03 }],
  },
  lapras: {
    name: '냉동빔', mana: 80,
    text: '한 줄로 쏘아 맞은 적 모두에게 {s150}만큼 특수 피해를 줍니다. 맞은 적은 3초 동안 공격이 20% 느려집니다.',
    steps: [{ aim: 'line', special: 150, status: { name: 'slow', secs: 3, power: 0.2 } }],
  },
  swampert: {
    name: '탁류', mana: 80,
    text: '바로 옆의 적들에게 {s75}만큼 특수 피해를 줍니다. 자신은 {h13}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'around', special: 75 }, { aim: 'self', shieldBy: { hp: 0.13 } }],
  },
  chatot: {
    name: '수다', mana: 80,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s100}만큼 특수 피해를 주고 1초 기절시킵니다.',
    steps: [{ aim: 'splash', special: 100, status: { name: 'stun', secs: 1 } }],
  },
  'porygon-z': {
    name: '트라이어택', mana: 70,
    text: '가까운 적 3마리에게 각각 {s90}만큼 특수 피해를 줍니다. 첫째는 화상을 입고, 둘째는 공격이 느려지고, 셋째는 0.5초 기절합니다.',
    steps: [{
      aim: 'near', n: 3, special: 90,
      eachStatus: [{ name: 'burn', secs: 3 }, { name: 'slow', secs: 3, power: 0.2 }, { name: 'stun', secs: 0.5 }],
    }],
  },
  sableye: {
    name: '속이기', mana: 40,
    text: '공격하던 적에게 {p189}만큼 물리 피해를 주고 1.75초 기절시킵니다.',
    steps: [{ aim: 'target', physical: 189, status: { name: 'stun', secs: 1.75 } }],
  },
  aurorus: {
    name: '얼어붙은바람', mana: 80,
    text: '자신이 {h17} + {r100}만큼 보호막을 얻습니다. 바로 옆의 적들은 3초 동안 공격이 20% 느려집니다.',
    steps: [{ aim: 'self', shieldBy: { hp: 0.17, spDef: 1 } }, { aim: 'around', status: { name: 'slow', secs: 3, power: 0.2 } }],
  },
  venomoth: {
    name: '수면가루', mana: 75,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s90}만큼 특수 피해를 주고 1.5초 기절시킵니다.',
    steps: [{ aim: 'splash', special: 90, status: { name: 'stun', secs: 1.5 } }],
  },
  abomasnow: {
    name: '우드해머', mana: 60,
    text: '공격하던 적에게 {p380}만큼 물리 피해를 주고 1.5초 기절시킵니다. 자신은 최대 체력의 3%를 잃습니다.',
    steps: [{ aim: 'target', physical: 380, status: { name: 'stun', secs: 1.5 }, recoil: 0.03 }],
  },
  charizard: {
    name: '열풍', mana: 80,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s170}만큼 특수 피해를 주고 3초 동안 화상을 입힙니다.',
    steps: [{ aim: 'splash', special: 170, status: { name: 'burn', secs: 3 } }],
  },
  rhyperior: {
    name: '암석포', mana: 80,
    text: '공격하던 적에게 {p75}만큼 물리 피해를 줍니다. 자신은 {s40} + {d150}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'target', physical: 75 }, { aim: 'self', shield: 40, shieldBy: { def: 1.5 } }],
  },
  seismitoad: {
    name: '지진', mana: 70,
    text: '2칸 안의 적 모두에게 자기 {h12}만큼 물리 피해를 주고 0.5초 기절시킵니다.',
    steps: [{ aim: 'around', n: 2, physicalBy: { hp: 0.12 }, status: { name: 'stun', secs: 0.5 } }],
  },
  galvantula: {
    name: '일렉트릭네트', mana: 70,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s140}만큼 특수 피해를 줍니다. 맞은 적은 3초 동안 공격이 30% 느려집니다.',
    steps: [{ aim: 'splash', special: 140, status: { name: 'slow', secs: 3, power: 0.3 } }],
  },
  clodsire: {
    name: '독압정', mana: 80,
    text: '2칸 안의 적 모두에게 독을 5번 쌓습니다. 자신은 {h13} + {r100}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'around', n: 2, poison: 5 }, { aim: 'self', shieldBy: { hp: 0.13, spDef: 1 } }],
  },
  diancie: {
    name: '다이아스톰', mana: 90,
    text: '2칸 안의 적 모두에게 {p105}만큼 물리 피해를 줍니다. 자신과 바로 옆의 우리 편은 {s120} + {r70}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'around', n: 2, physical: 105 }, { aim: 'besideAllies', shield: 120, shieldBy: { spDef: 0.7 } }],
  },
  palkia: {
    name: '공간절단', mana: 120,
    text: '적이 가장 많은 가로 2줄을 갈라 {s250|400}만큼 특수 피해를 주고 1/1/2초 기절시킵니다.',
    steps: [{ aim: 'rows', special: 250, status: { name: 'stun', secs: 1 } }],
  },
  jynx: {
    name: '악마의키스', mana: 100,
    text: '가장 센 적 2마리에게 {s260|380}만큼 특수 피해를 주고 2/2/3초 기절시킵니다.',
    steps: [{ aim: 'strongFoes', n: 2, special: 260, status: { name: 'stun', secs: 2 } }],
  },
  blastoise: {
    name: '껍질에숨기', mana: 80,
    text: '자신이 {s270} + {d100}만큼 보호막을 얻고, 4초 동안 방어가 30 오릅니다.',
    steps: [{ aim: 'self', shield: 270, shieldBy: { def: 1 }, mods: [{ stat: 'def', add: 30, secs: 4 }] }],
  },
  pelipper: {
    name: '순풍', mana: 60,
    text: '4초 동안 우리 편 모두의 공격이 30% 빨라집니다.',
    steps: [{ aim: 'allies', mods: [{ stat: 'atkSpeed', mult: 0.3, secs: 4 }] }],
  },
  centiskorch: {
    name: '불꽃채찍', mana: 60,
    text: '공격하던 적과 그 바로 옆의 적들에게 {p120}만큼 물리 피해를 줍니다. 맞은 적은 4초 동안 방어가 15 내려갑니다.',
    steps: [{ aim: 'splash', physical: 120, mods: [{ stat: 'def', add: -15, secs: 4 }] }],
  },
  armarouge: {
    name: '아머캐논', mana: 70,
    text: '공격하던 적에게 {s250}만큼 특수 피해를 줍니다. 대신 자신은 4초 동안 방어와 특수방어가 10 내려갑니다.',
    steps: [
      { aim: 'target', special: 250 },
      { aim: 'self', mods: [{ stat: 'def', add: -10, secs: 4 }, { stat: 'spDef', add: -10, secs: 4 }] },
    ],
  },
  wyrdeer: {
    name: '이판사판태클', mana: 50,
    text: '공격하던 적에게 {p170}만큼 물리 피해를 줍니다. 자신은 최대 체력의 3%를 잃습니다.',
    steps: [{ aim: 'target', physical: 170, recoil: 0.03 }],
  },
  victreebel: {
    name: '용해액', mana: 70,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s140}만큼 특수 피해를 주고 독을 2번 쌓습니다. 맞은 적은 4초 동안 특수방어가 20 내려갑니다.',
    steps: [{ aim: 'splash', special: 140, poison: 2, mods: [{ stat: 'spDef', add: -20, secs: 4 }] }],
  },
  magearna: {
    name: '도우미', mana: 60,
    text: '가장 센 우리 편 2마리의 공격과 특수공격을 5초 동안 80% 올립니다.',
    steps: [{
      aim: 'strongAllies', n: 2,
      mods: [{ stat: 'atk', mult: 0.8, secs: 5 }, { stat: 'spAtk', mult: 0.8, secs: 5 }],
    }],
  },
  volcarona: {
    name: '불꽃춤', mana: 80,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s245}만큼 특수 피해를 줍니다. 쓸 때마다 자신의 특수공격이 전투가 끝날 때까지 15% 오릅니다.',
    steps: [{ aim: 'splash', special: 245 }, { aim: 'self', mods: [{ stat: 'spAtk', mult: 0.15 }] }],
  },
  aggron: {
    name: '바디프레스', mana: 70,
    text: '공격하던 적에게 {p140} + {d200}만큼 물리 피해를 줍니다. 자신은 4초 동안 방어가 40 오릅니다.',
    steps: [{ aim: 'target', physical: 140, physicalBy: { def: 2 } }, { aim: 'self', mods: [{ stat: 'def', add: 40, secs: 4 }] }],
  },
  scovillain: {
    name: '하바네로엑기스', mana: 80,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s190}만큼 특수 피해를 주고 3초 동안 화상을 입힙니다. 맞은 적은 5초 동안 방어와 특수방어가 20 내려갑니다.',
    steps: [{
      aim: 'splash', special: 190, status: { name: 'burn', secs: 3 },
      mods: [{ stat: 'def', add: -20, secs: 5 }, { stat: 'spDef', add: -20, secs: 5 }],
    }],
  },
  incineroar: {
    name: 'DD래리어트', mana: 90,
    text: '자신이 {s150|180} + {r90|100}만큼 보호막을 얻습니다. 바로 옆의 적들에게 방어를 무시하고 {p125|300}만큼 물리 피해를 주고, 4초 동안 공격을 25%/25%/50% 낮춥니다.',
    steps: [
      { aim: 'self', shield: 150, shieldBy: { spDef: 0.9 } },
      { aim: 'around', physical: 125, pierce: 1, mods: [{ stat: 'atk', mult: -0.25, secs: 4 }] },
    ],
  },
  salazzle: {
    name: '베놈트랩', mana: 110,
    text: '적 모두에게 {s110|380}만큼 특수 피해를 주고 독을 3/3/5번 쌓습니다. 이미 독에 걸려 있던 적은 4초 동안 공격과 특수공격이 25%/25%/50% 내려갑니다.',
    steps: [{
      aim: 'allFoes', special: 110, poison: 3, onlyPoisoned: true,
      mods: [{ stat: 'atk', mult: -0.25, secs: 4 }, { stat: 'spAtk', mult: -0.25, secs: 4 }],
    }],
  },
  slowbro: {
    name: '게으름피우기', mana: 70,
    text: '3초에 걸쳐 자기 체력을 {s115} + {h34}만큼 회복합니다.',
    steps: [{ aim: 'self', heal: 115 / 3, healBy: { hp: 0.34 / 3 }, repeat: { times: 3, secs: 1 } }],
  },
  venusaur: {
    name: '씨뿌리기', mana: 70,
    text: '공격하던 적에게 4초 동안 1초마다 {s46}만큼 특수 피해를 주고, 준 만큼 체력을 회복합니다. 쓸 때 {r40}만큼 더 회복합니다.',
    steps: [{ aim: 'target', special: 46, drain: 1, repeat: { times: 4, secs: 1 }, perSecond: true }, { aim: 'self', healBy: { spDef: 0.4 } }],
  },
  hydrapple: {
    name: '시럽봄', mana: 80,
    text: '공격하던 적과 그 바로 옆의 적들에게 {s220}만큼 특수 피해를 줍니다. 맞은 적은 4초 동안 공격이 1초마다 10%씩 더 느려집니다.',
    steps: [
      { aim: 'splash', special: 220 },
      // 다음 번까지 끊기지 않게 1초보다 조금 길게 건다.
      { aim: 'splash', status: { name: 'slow', secs: 1.1, power: 0.1 }, repeat: { times: 4, secs: 1, ramp: true } },
    ],
  },
  sylveon: {
    name: '희망사항', mana: 80,
    text: '2초 뒤, 가장 많이 다친 우리 편 2마리의 체력을 {s110}만큼 회복하고 {s45}만큼 보호막을 줍니다.',
    steps: [{ aim: 'lowAllies', n: 2, heal: 110, shield: 45, delay: 2, late: true }],
  },
  mimikyu: {
    name: '치근거리기', mana: 70,
    text: '공격하던 적에게 {p420|440}만큼 물리 피해를 주고 1/1/1.5초 기절시킵니다. 자신은 다음에 받는 공격을 한 번 막습니다.',
    steps: [{ aim: 'target', physical: 420, status: { name: 'stun', secs: 1 } }, { aim: 'self', block: 1 }],
  },
  turtonator: {
    name: '트랩셸', mana: 80,
    text: '자신이 {s180} + {d150}만큼 보호막을 얻습니다. 3초 동안 자신을 때린 옆 적은 {s55}만큼 특수 피해를 받습니다.',
    steps: [{ aim: 'self', shield: 180, shieldBy: { def: 1.5 }, thorns: { special: 55, secs: 3 }, lock: 3 }],
  },
  electivire: {
    name: '번개펀치', mana: 60,
    text: '5초 동안 공격이 2배로 빨라지고, 때릴 때마다 {p135}만큼 물리 피해를 더 줍니다.',
    steps: [{ aim: 'self', onHit: { physical: 135, secs: 5 }, mods: [{ stat: 'atkSpeed', mult: 1, secs: 5 }], lock: 5 }],
  },
  marshadow: {
    name: '섀도스틸', mana: 80,
    text: '공격하던 적의 보호막을 모두 빼앗고 {p280}만큼 물리 피해를 줍니다. 그 적의 공격도 전투가 끝날 때까지 20% 빼앗습니다.',
    steps: [{ aim: 'target', steal: 0.2, physical: 280 }],
  },
  swellow: {
    name: '제비반환', mana: 50,
    text: '가장 많이 다친 적 옆으로 날아가 {p135}만큼 물리 피해를 줍니다.',
    steps: [{ aim: 'lowFoe', move: 'leap', physical: 135 }],
  },
  emolga: {
    name: '애크러뱃', mana: 50,
    text: '공격하던 적에게 {p155}만큼 물리 피해를 줍니다. 그다음 적에게서 2칸 물러납니다.',
    steps: [{ aim: 'target', physical: 155 }, { aim: 'self', move: 'retreat', far: 2 }],
  },
  scrafty: {
    name: '탁쳐서떨구기', mana: 70,
    text: '공격하던 적에게 {p105}만큼 물리 피해를 주고 기력을 20 깎습니다. 자신은 {s95} + {r60}만큼 보호막을 얻습니다.',
    steps: [{ aim: 'target', physical: 105, mana: -20 }, { aim: 'self', shield: 95, shieldBy: { spDef: 0.6 } }],
  },
  pachirisu: {
    name: '날따름', mana: 70,
    text: '2칸 안의 적들이 3초 동안 자신만 공격하게 합니다. 자기 체력을 {s180} + {r160}만큼 회복합니다.',
    steps: [{ aim: 'around', n: 2, status: { name: 'taunt', secs: 3 } }, { aim: 'self', heal: 180, healBy: { spDef: 1.6 }, lock: 3 }],
  },
  dhelmise: {
    name: '앵커샷', mana: 80,
    text: '4칸 안에서 가장 먼 적을 앞으로 끌어와 {p160} + {d60}만큼 물리 피해를 주고 1초 기절시킵니다.',
    steps: [{ aim: 'hook', n: 4, move: 'pull', physical: 160, physicalBy: { def: 0.6 }, status: { name: 'stun', secs: 1 } }],
  },
  dragonite: {
    name: '역린', mana: 100,
    text: '3초 동안 날뛰며 0.5초마다 바로 옆의 적에게 {p150}만큼 물리 피해를 줍니다. 날뛰는 동안 상태이상에 걸리지 않지만, 끝나면 자신이 1/1/0초 기절합니다.',
    steps: [
      { aim: 'self', status: { name: 'immune', secs: 3 }, busy: 3, lock: 3 },
      { aim: 'anyNear', move: 'leap', physical: 150, repeat: { times: 6, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
      { aim: 'self', status: { name: 'stun', secs: 1 }, delay: 3 },
    ],
  },
  cradily: {
    name: '뿌리박기', mana: 90,
    text: '4초 동안 1초마다 {h6|12} + {r35|40}만큼 회복합니다. 그동안 2칸 안의 적들은 움직이지 못하고 1초마다 {s50|150}만큼 특수 피해를 받습니다.',
    steps: [
      { aim: 'self', busy: 4, lock: 4 },
      { aim: 'self', healBy: { hp: 0.06, spDef: 0.35 }, repeat: { times: 4, secs: 1 }, perSecond: true },
      // 1초마다 새로 고르므로, 다음 번까지 끊기지 않게 조금 길게 묶는다.
      { aim: 'around', n: 2, status: { name: 'root', secs: 1.1 } },
      { aim: 'around', n: 2, status: { name: 'root', secs: 1.1 }, repeat: { times: 3, secs: 1 }, late: true, whileAlive: true },
      { aim: 'around', n: 2, special: 50, repeat: { times: 4, secs: 1 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  lopunny: {
    name: '뛰어오르기', mana: 90,
    text: '1초 동안 하늘로 뛰어올라 공격을 피합니다. 내려오면서 공격하던 적과 그 바로 옆의 적들에게 {p340|400}만큼 물리 피해를 주고 1/1/2초 기절시킵니다.',
    steps: [
      { aim: 'target', move: 'leap' },
      { aim: 'self', status: { name: 'invuln', secs: 1 }, busy: 1, lock: 1 },
      { aim: 'splash', physical: 340, status: { name: 'stun', secs: 1 }, delay: 1, late: true, whileAlive: true },
    ],
  },
  pangoro: {
    name: '배대뒤치기', mana: 90,
    text: '공격하던 적을 뒤로 3칸 던져 {p300|400}만큼 물리 피해를 줍니다. 떨어진 곳의 적들은 0.5/0.5/1초 기절합니다. 자신은 {s190|210} + {d100|105}만큼 보호막을 얻습니다.',
    steps: [
      { aim: 'target', move: 'throw', far: 3, physical: 300 },
      { aim: 'splash', status: { name: 'stun', secs: 0.5 }, late: true },
      { aim: 'self', shield: 190, shieldBy: { def: 1 } },
    ],
  },
}

/** 힘을 모으는 1초 동안 쓰러지지 않게 하고, 모은 뒤 적 전체에게 터뜨린다. */
const gather: SkillStep = { aim: 'self', status: { name: 'invuln', secs: 1 }, busy: 1 }
const burst: Pick<SkillStep, 'aim' | 'delay' | 'late'> = { aim: 'allFoes', delay: 1, late: true }

/**
 * 5코스트가 3성이 되면 쓰는 강화된 기술. 모두 적 전체에 닿는다. 수치는 1성 기준이고 [임시]다.
 * 설명에는 3성의 수치만 적고 달라지는 모습은 적지 않는다. 롤토체스처럼 직접 띄워 봐야 안다.
 */
export const ULTIMATES: Record<string, Pick<Skill, 'mana' | 'steps'>> = {
  dragonite: {
    mana: 60,
    steps: [
      { aim: 'self', status: { name: 'immune', secs: 3 }, busy: 3, lock: 3 },
      { aim: 'anyNear', n: 8, move: 'leap', repeat: { times: 6, secs: 0.5 }, late: true, whileAlive: true },
      { aim: 'allFoes', physical: 150, repeat: { times: 6, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  palkia: {
    mana: 60,
    steps: [gather, { ...burst, special: 400, status: { name: 'stun', secs: 2 } }],
  },
  electivire: {
    mana: 60,
    steps: [
      { aim: 'self', onHit: { physical: 135, secs: 5 }, mods: [{ stat: 'atkSpeed', mult: 1, secs: 5 }], lock: 5 },
      { aim: 'allFoes', physical: 70, repeat: { times: 10, secs: 0.5 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  cradily: {
    mana: 60,
    steps: [
      { aim: 'self', busy: 4, lock: 4 },
      { aim: 'self', healBy: { hp: 0.12, spDef: 0.4 }, repeat: { times: 4, secs: 1 }, perSecond: true },
      // 1초마다 새로 고르므로, 다음 번까지 끊기지 않게 조금 길게 묶는다.
      { aim: 'allFoes', status: { name: 'root', secs: 1.1 } },
      { aim: 'allFoes', status: { name: 'root', secs: 1.1 }, repeat: { times: 3, secs: 1 }, late: true, whileAlive: true },
      { aim: 'allFoes', special: 150, repeat: { times: 4, secs: 1 }, perSecond: true, late: true, whileAlive: true },
    ],
  },
  lopunny: {
    mana: 60,
    steps: [{ aim: 'target', move: 'leap' }, gather, { ...burst, physical: 400, status: { name: 'stun', secs: 2 } }],
  },
  jynx: {
    mana: 60,
    steps: [gather, { ...burst, special: 380, status: { name: 'stun', secs: 3 } }],
  },
  incineroar: {
    mana: 60,
    steps: [
      { aim: 'self', shield: 180, shieldBy: { spDef: 1 } },
      gather,
      { ...burst, physical: 300, pierce: 1, mods: [{ stat: 'atk', mult: -0.5, secs: 4 }] },
    ],
  },
  pangoro: {
    mana: 60,
    steps: [{ aim: 'self', shield: 210, shieldBy: { def: 1.05 } }, gather, { ...burst, move: 'throw', far: 3, physical: 400, status: { name: 'stun', secs: 1 } }],
  },
  salazzle: {
    mana: 60,
    steps: [
      gather,
      { ...burst, special: 380, poison: 5, mods: [{ stat: 'atk', mult: -0.5, secs: 4 }, { stat: 'spAtk', mult: -0.5, secs: 4 }] },
    ],
  },
  mimikyu: {
    mana: 60,
    steps: [gather, { ...burst, physical: 440, status: { name: 'stun', secs: 1.5 } }, { aim: 'self', block: 1, delay: 1 }],
  },
}
