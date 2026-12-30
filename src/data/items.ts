import type { ItemId, TypeId, VitaminId } from '../game/types'

export const VITAMINS: VitaminId[] = ['hp', 'atk', 'def', 'spAtk', 'spDef', 'atkSpeed', 'mana', 'crit']

/** atkSpeed와 crit은 비율, mana는 시작 기력이다. [임시] */
export const VITAMIN_STATS: Record<VitaminId, number> = {
  hp: 120,
  atk: 10,
  def: 11,
  spAtk: 20,
  spDef: 60,
  atkSpeed: 0.08,
  mana: 20,
  crit: 0.25,
}

export const ITEM_NAMES: Record<VitaminId, string> = {
  hp: '맥스업',
  atk: '타우린',
  def: '사포닌',
  spAtk: '리보플라빈',
  spDef: '키토산',
  atkSpeed: '알칼로이드',
  mana: '포인트업',
  crit: '초점렌즈',
}

const VITAMIN_ICONS: Record<VitaminId, string> = {
  hp: 'hp-up', atk: 'protein', def: 'iron', spAtk: 'calcium', spDef: 'zinc', atkSpeed: 'carbos', mana: 'pp-up', crit: 'scope-lens',
}

export interface MadeItem {
  name: string
  /** src/assets/items 의 그림 이름 */
  icon: string
  /** 두 재료의 능력치 말고 더 하는 일 */
  text: string
  /** 앞에 서는 방어형에게 어울린다. AI 가 누구에게 줄지 고를 때 본다. */
  guard?: true
  /** 이 타입의 포켓몬이 지니면 주는 피해가 ITEM.typeBoost 만큼 더 오른다. 원작의 타입 강화 도구다. */
  type?: TypeId
  /** 전투 시작 능력치에 곱하는 비율 */
  mult?: Partial<Record<'hp' | 'atk' | 'def' | 'spAtk' | 'spDef' | 'atkSpeed', number>>
  /** 급소에 맞았을 때 피해 배율에 더하는 값 */
  critMult?: number
}

/** 완성품의 효과 수치 [임시]. 시간은 초, 나머지 소수는 비율이다. */
export const ITEM = {
  typeBoost: 0.15,
  expertBelt: 0.2,
  shellBell: 0.18,
  fangMana: 5,
  sashSeconds: 1,
  bandChance: 0.4,
  bandSeconds: 1,
  rootDrain: 0.13,
  rootHeal: 0.3,
  flameBurn: 0.01,
  metronomeStep: 0.05,
  metronomeMax: 0.3,
  spoonShred: 0.5,
  shredSeconds: 4,
  policyBelow: 0.6,
  policyBoost: 0.4,
  quickClaw: 0.12,
  razorFang: 0.25,
  flinchSeconds: 1,
  lightClay: 0.1,
  magnetTargets: 2,
  magnetDamage: 80,
  toxicStacks: 3,
  toxicPower: 8,
  orbBoost: 0.3,
  orbCost: 0.02,
  waterMana: 3,
  glasses: 0.45,
  leftovers: 0.012,
  rockChance: 0.3,
  helmet: 0.016,
  vest: 0.32,
  eviolite: 0.2,
  charcoalEvery: 2,
  charcoalRadius: 2,
  charcoalBurn: 0.015,
  pads: 0.12,
  ironSlow: 0.18,
  herbSeconds: 30,
  eggXp: 1,
  darkBelow: 0.5,
  darkBoost: 0.3,
} as const

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`

/** 짝은 롤토체스를, 하는 일은 포켓몬 원작의 도구를 따른다. 근거는 docs/specs/2026-12-27-items-design.md */
export const ITEMS = {
  'hp+hp': { name: '행복의알', icon: 'lucky-egg', guard: true, mult: { hp: 0.1 }, text: `최대 체력 +10%. 보드에 세우고 전투를 마칠 때마다 트레이너가 경험치를 ${ITEM.eggXp} 더 얻습니다.` },
  'hp+atk': { name: '기합의머리띠', icon: 'focus-band', text: `쓰러질 피해를 받을 때마다 ${pct(ITEM.bandChance)} 확률로 체력 1로 버티고, ${ITEM.bandSeconds}초 동안 피해를 받지 않습니다.` },
  'hp+def': { name: '목탄', icon: 'charcoal', guard: true, type: 'fire', text: `${ITEM.charcoalEvery}초마다 ${ITEM.charcoalRadius}칸 안의 적 하나에게 화상을 입힙니다.` },
  'hp+spAtk': { name: '맹독구슬', icon: 'toxic-orb', text: `기술로 피해를 준 적에게 독을 겁니다.` },
  'hp+spDef': { name: '검은철구', icon: 'iron-ball', guard: true, text: `옆 칸에 있는 적들의 공격 속도를 ${pct(ITEM.ironSlow)} 늦춥니다.` },
  'hp+atkSpeed': { name: '선제공격손톱', icon: 'quick-claw', text: `기본 공격을 맞힌 뒤 ${pct(ITEM.quickClaw)} 확률로 곧바로 한 번 더 움직입니다.` },
  'hp+mana': { name: '먹다남은음식', icon: 'leftovers', guard: true, text: `1초마다 최대 체력의 ${pct(ITEM.leftovers)}를 회복합니다.` },
  'hp+crit': { name: '럭키펀치', icon: 'lucky-punch', critMult: 0.5, text: '급소에 맞혔을 때의 피해가 50%p 늘어납니다.' },
  'atk+atk': { name: '구애머리띠', icon: 'choice-band', mult: { atk: 0.15 }, text: '공격 +15%.' },
  'atk+def': { name: '기합의띠', icon: 'focus-sash', text: `처음 쓰러질 피해를 받으면 체력 1로 버티고, ${ITEM.sashSeconds}초 동안 피해를 받지 않습니다.` },
  'atk+spAtk': { name: '조개껍질방울', icon: 'shell-bell', text: `준 피해의 ${pct(ITEM.shellBell)}만큼 회복합니다.` },
  'atk+spDef': { name: '큰뿌리', icon: 'big-root', text: `준 피해의 ${pct(ITEM.rootDrain)}만큼 회복하고, 받는 회복량이 모두 ${pct(ITEM.rootHeal)} 늘어납니다.` },
  'atk+atkSpeed': { name: '달인의띠', icon: 'expert-belt', text: `방어형에게 주는 피해 +${pct(ITEM.expertBelt)}.` },
  'atk+mana': { name: '용의이빨', icon: 'dragon-fang', type: 'dragon', text: `기본 공격을 맞힐 때마다 기력을 ${ITEM.fangMana} 더 얻습니다.` },
  'atk+crit': { name: '예리한손톱', icon: 'razor-claw', critMult: 0.15, text: '기술도 급소에 맞을 수 있고, 급소에 맞혔을 때의 피해가 15%p 늘어납니다.' },
  'def+def': { name: '울퉁불퉁멧', icon: 'rocky-helmet', guard: true, text: `옆 칸에서 기본 공격으로 때린 적은 자기 최대 체력의 ${pct(ITEM.helmet)}를 잃습니다. 여럿 지녀도 겹치지 않습니다.` },
  'def+spAtk': { name: '빛의점토', icon: 'light-clay', guard: true, text: `전투를 시작할 때 자신과 옆 칸의 우리 편에게 지닌 포켓몬 최대 체력의 ${pct(ITEM.lightClay)}만큼 보호막을 줍니다.` },
  'def+spDef': { name: '진화의휘석', icon: 'eviolite', guard: true, text: `3성이 되기 전까지 방어와 특방 +${pct(ITEM.eviolite)}.` },
  'def+atkSpeed': { name: '약점보험', icon: 'weakness-policy', text: `체력이 처음 ${pct(ITEM.policyBelow)} 아래로 내려가면 전투가 끝날 때까지 공격과 특공 +${pct(ITEM.policyBoost)}.` },
  'def+mana': { name: '파워풀허브', icon: 'power-herb', guard: true, text: '기력이 가득 찬 채로 전투를 시작합니다.' },
  'def+crit': { name: '방호패드', icon: 'protective-pads', guard: true, text: `받는 피해 -${pct(ITEM.pads)}. 때리고 돌려받는 피해는 받지 않습니다.` },
  'spAtk+spAtk': { name: '구애안경', icon: 'choice-specs', mult: { spAtk: 0.4 }, text: '특공 +40%.' },
  'spAtk+spDef': { name: '자석', icon: 'magnet', type: 'electric', text: `기술을 쓰면 가장 가까운 적 ${ITEM.magnetTargets}마리에게 특수 피해를 ${ITEM.magnetDamage} 줍니다.` },
  'spAtk+atkSpeed': { name: '메트로놈', icon: 'metronome', text: `같은 적을 이어서 때릴 때마다 그 적에게 주는 피해 +${pct(ITEM.metronomeStep)} (최대 ${pct(ITEM.metronomeMax)}).` },
  'spAtk+mana': { name: '마음의물방울', icon: 'soul-dew', mult: { spAtk: 0.3, spDef: 0.3 }, text: '특공과 특방 +30%.' },
  'spAtk+crit': { name: '생명의구슬', icon: 'life-orb', text: `주는 피해 +${pct(ITEM.orbBoost)}. 공격을 맞히거나 기술을 쓸 때마다 최대 체력의 ${pct(ITEM.orbCost)}를 잃습니다.` },
  'spDef+spDef': { name: '돌격조끼', icon: 'assault-vest', guard: true, mult: { hp: 0.08 }, text: `최대 체력 +8%. 받는 특수 피해 -${pct(ITEM.vest)}.` },
  'spDef+atkSpeed': { name: '구애스카프', icon: 'choice-scarf', mult: { atkSpeed: 0.1 }, text: '공격 속도 +10%.' },
  'spDef+mana': { name: '박식안경', icon: 'wise-glasses', text: `주는 특수 피해 +${pct(ITEM.glasses)}.` },
  'spDef+crit': { name: '멘탈허브', icon: 'mental-herb', mult: { atkSpeed: 0.08 }, text: `공격 속도 +8%. 전투를 시작하고 ${ITEM.herbSeconds}초 동안 상태이상에 걸리지 않습니다.` },
  'atkSpeed+atkSpeed': { name: '화염구슬', icon: 'flame-orb', text: '기본 공격으로 때린 적에게 화상을 입힙니다.' },
  'atkSpeed+mana': { name: '휘어진스푼', icon: 'twisted-spoon', type: 'psychic', text: `피해를 준 적의 특방을 ${ITEM.shredSeconds}초 동안 ${pct(ITEM.spoonShred)} 낮춥니다. 겹치지 않습니다.` },
  'atkSpeed+crit': { name: '예리한이빨', icon: 'razor-fang', text: `기본 공격이 ${pct(ITEM.razorFang)} 확률로 적을 ${ITEM.flinchSeconds}초 동안 풀죽게 합니다.` },
  'mana+mana': { name: '신비의물방울', icon: 'mystic-water', type: 'water', text: `1초마다 기력을 ${ITEM.waterMana} 얻습니다.` },
  'mana+crit': { name: '왕의징표석', icon: 'kings-rock', text: `공격이나 기술로 피해를 줄 때마다 ${pct(ITEM.rockChance)} 확률로 적을 ${ITEM.flinchSeconds}초 동안 풀죽게 합니다.` },
  'crit+crit': { name: '검은안경', icon: 'black-glasses', type: 'dark', text: `체력이 ${pct(ITEM.darkBelow)} 아래인 적에게 주는 피해 +${pct(ITEM.darkBoost)}.` },
} as const satisfies Record<string, MadeItem>
export type MadeId = keyof typeof ITEMS

/** 완성품의 자료. 재료면 undefined */
export const madeItem = (item: ItemId): MadeItem | undefined => (ITEMS as Record<string, MadeItem>)[item]

export const itemName = (item: ItemId): string => madeItem(item)?.name ?? ITEM_NAMES[item as VitaminId]
export const itemIcon = (item: ItemId): string => madeItem(item)?.icon ?? VITAMIN_ICONS[item as VitaminId]

/** 유닛의 아이템을 모두 빼는 도구 */
export const REMOVER_NAME = '제거기'
export const REMOVER_ICON = 'item-drop'
