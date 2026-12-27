import { unitDef } from '../data/units'
import type { UnitView } from './player'
import type { Palette, Shape } from './SkillFx'
import { type Fx, PI, near, p, times, toward } from './skillScenes'

/** 날아가는 시간(초). 기술보다 짧고 작게 그려 기술이 묻히지 않게 한다. */
const FLY = 0.2

/** lands 가 false 면 빗나갔다. */
type Attack = (fx: Fx, me: UnitView, foe: UnitView, lands: boolean) => void

const pop = (fx: Fx, foe: UnitView, color: Palette, delay: number, w = 0.9) => fx.add('burst', color, p(foe), { delay, life: 0.2, w })

// ── 원거리 ──
interface Thrown {
  w?: number
  n?: number
  spin?: number
  arc?: number
  /** 뾰족한 끝이 적을 향한다. */
  aim?: boolean
  /** 맞았을 때의 색 */
  hit?: Palette
}
/** 그림을 던진다. 여러 개면 조금씩 벌려 차례로 던진다. */
const toss = (shape: Shape, color: Palette, { w = 0.65, n = 1, spin = 0, arc = 0, aim = false, hit = color }: Thrown = {}): Attack => (fx, me, foe, lands) => {
  times(n, (i) =>
    fx.add(shape, color, p(me, 0.55, (i - (n - 1) / 2) * 0.3), { delay: i * 0.05, life: FLY, w, arc, spin, turn: aim ? toward(me, foe) : 0, to: n > 1 ? near(foe, 0.2) : p(foe) }),
  )
  if (lands) pop(fx, foe, hit, FLY - 0.04 + (n - 1) * 0.05)
}
/** 두 포켓몬을 잇는 번개, 광선, 물줄기 */
const ray = (shape: 'bolt' | 'beam' | 'lance', color: Palette, w: number, hit = color): Attack => (fx, me, foe, lands) => {
  fx.add(shape, color, p(me, 0.6), { life: 0.24, w, h: 1.2, to: p(foe) })
  if (lands) pop(fx, foe, hit, 0.12)
}

// ── 근거리. 빗나가면 그리지 않는다. ──
const melee = (draw: (fx: Fx, me: UnitView, foe: UnitView) => void): Attack => (fx, me, foe, lands) => {
  if (lands) draw(fx, me, foe)
}
/** 나란한 발톱 자국 셋 */
const claw = (color: Palette) =>
  melee((fx, me, foe) => {
    const turn = me.x < foe.x ? 0.8 : -0.8
    times(3, (i) => fx.add('slash', color, p(foe, 0.65 - i * 0.2, (i - 1) * 0.12), { delay: i * 0.02, life: 0.2, w: 1, turn }))
  })
/** 날개나 뿔로 한 번 크게 벤다. */
const slice = (color: Palette, spark = color) =>
  melee((fx, me, foe) => {
    fx.add('slash', color, p(foe, 0.45), { life: 0.22, w: 1.3, turn: me.x < foe.x ? 0.5 : -0.5 })
    pop(fx, foe, spark, 0.06, 0.8)
  })
/** 주먹, 발, 망치처럼 들고 치는 그림. 옆에서 와 부딪힌다. */
const blow = (shape: Shape, color: Palette, { w = 0.75, turn = 0, hit = color }: { w?: number; turn?: number; hit?: Palette } = {}) =>
  melee((fx, me, foe) => {
    const s = me.x < foe.x ? -1 : 1
    fx.add(shape, color, p(foe, 0.9, s * 0.8), { life: 0.15, w, turn: s * turn, to: p(foe, 0.55, s * 0.15) })
    pop(fx, foe, hit, 0.1)
  })
/** 뿔, 부리, 드릴처럼 곧게 찌른다. */
const stab = (shape: 'lance' | 'drill' | 'spike', color: Palette, hit = color) =>
  melee((fx, me, foe) => {
    if (shape === 'lance') fx.add('lance', color, p(me), { life: 0.18, w: 0.22, h: 0.9, to: p(foe) })
    else fx.add(shape, color, p(me), { life: 0.16, w: 0.75, turn: toward(me, foe), to: p(foe) })
    pop(fx, foe, hit, 0.1)
  })
/** 덩굴이나 긴 몸을 휘두른다. */
const lash = (color: Palette, hit = color) =>
  melee((fx, me, foe) => {
    fx.add('whip', color, p(me, 0.5), { life: 0.24, w: 0.09, to: p(foe) })
    pop(fx, foe, hit, 0.1, 0.8)
  })
/** 무거운 몸으로 부딪쳐 바닥이 울린다. */
const slam = (color: Palette, bit: Shape, bits = color) =>
  melee((fx, _me, foe) => {
    fx.add('ring', color, p(foe, 0.02), { life: 0.25, w: 1.3 })
    pop(fx, foe, color, 0, 1.1)
    times(2, () => fx.add(bit, bits, p(foe, 0.3), { life: 0.35, w: 0.3, to: near(foe, 0.8, 0.1), arc: 0.5, spin: 3 }))
  })

/** 포켓몬마다의 일반 공격. 몸에서 실제로 쓰는 것(불꽃, 잎, 가시, 발톱)을 고른다. */
export const ATTACKS: Record<string, Attack> = {
  // ── 1코스트 ──
  infernape: blow('fist', 'fire'),
  swellow: slice('flying'),
  blastoise: slam('water', 'orb'),
  pachirisu: slam('electric', 'star'),
  pelipper: toss('orb', 'water', { w: 0.5, arc: 0.5 }),
  weavile: claw('ice'),
  excadrill: stab('drill', 'steel', 'ground'),
  venomoth: toss('seed', 'bug', { n: 3, w: 0.7, arc: 0.3 }),
  centiskorch: lash('fire'),
  chatot: toss('note', 'flying', { w: 0.75, arc: 0.3 }),
  slowbro: blow('palm', 'water'),
  arctozolt: stab('lance', 'ice', 'electric'),
  bellossom: toss('leaf', 'grass', { w: 0.85, spin: 2 * PI }),
  sawsbuck: slice('grass', 'normal'),
  // ── 2코스트 ──
  armarouge: toss('orb', 'fire', { w: 0.6 }),
  'porygon-z': ray('beam', 'psychic', 0.09),
  venusaur: lash('grass'),
  raichu: ray('bolt', 'electric', 0.1),
  cacturne: toss('needle', 'grass', { n: 2, w: 0.85, aim: true }),
  sableye: claw('ghost'),
  wyrdeer: toss('gem', 'psychic', { w: 0.85, spin: 3 }),
  emolga: toss('orb', 'electric', { n: 2, w: 0.45 }),
  nihilego: toss('orb', 'poison', { w: 0.5, arc: 0.4 }),
  aurorus: slam('ice', 'flake'),
  swampert: blow('fist', 'water', { hit: 'ground' }),
  scrafty: blow('palm', 'dark'),
  lapras: toss('flake', 'ice', { w: 0.85, spin: 3 }),
  sylveon: toss('heart', 'fairy', { w: 0.85 }),
  // ── 3코스트 ──
  kingdra: ray('beam', 'water', 0.12),
  charizard: toss('flame', 'fire', { n: 3, w: 0.55 }),
  chandelure: toss('flame', 'ghost', { n: 2, w: 0.6 }),
  victreebel: toss('leaf', 'poison', { n: 2, w: 0.8, spin: 2 * PI, hit: 'grass' }),
  rhyperior: stab('drill', 'rock'),
  seismitoad: blow('fist', 'ground', { w: 0.9, hit: 'water' }),
  golisopod: claw('bug'),
  galvantula: toss('needle', 'electric', { w: 0.9, aim: true }),
  dhelmise: blow('anchor', 'steel', { w: 1.1, turn: 0.8 }),
  lucario: blow('palm', 'aura'),
  magearna: toss('gem', 'steel', { w: 0.85, spin: 4, hit: 'fairy' }),
  tinkaton: blow('hammer', 'fairy', { w: 1.2, turn: PI / 2, hit: 'steel' }),
  // ── 4코스트 ──
  abomasnow: blow('fist', 'ice', { w: 0.95, hit: 'grass' }),
  golurk: blow('fist', 'ghost', { w: 1, hit: 'ground' }),
  hydrapple: toss('orb', 'syrup', { w: 0.6, arc: 0.6 }),
  turtonator: stab('spike', 'fire'),
  volcarona: toss('flame', 'fire', { w: 0.8, hit: 'bug' }),
  aggron: stab('lance', 'steel', 'rock'),
  starmie: toss('star', 'water', { w: 0.9, spin: 2 * PI }),
  medicham: blow('palm', 'psychic'),
  scovillain: toss('seed', 'fire', { n: 2, w: 0.75, arc: 0.4 }),
  clodsire: stab('spike', 'poison', 'ground'),
  diancie: slam('fairy', 'gem'),
  genesect: ray('beam', 'aura', 0.09, 'steel'),
  marshadow: blow('fist', 'dark'),
  // ── 5코스트 ──
  dragonite: claw('dragon'),
  palkia: toss('slash', 'fairy', { w: 1.1, hit: 'dragon' }),
  electivire: blow('fist', 'electric', { w: 0.9 }),
  cradily: lash('fairy', 'rock'),
  lopunny: slice('normal'),
  jynx: toss('note', 'ice', { w: 0.75, arc: 0.2 }),
  incineroar: claw('fire'),
  salazzle: toss('flame', 'poison', { n: 2, w: 0.55, hit: 'fire' }),
  pangoro: blow('fist', 'fighting', { w: 1 }),
  mimikyu: claw('dark'),
}

/** 정해 둔 것이 없는 야생은 타입 색으로 물거나 쏜다. */
export function attackScene(fx: Fx, me: UnitView, foe: UnitView, lands: boolean): void {
  const def = unitDef(me.defId)
  const draw = ATTACKS[me.defId] ?? (def.stats.range > 1 ? toss('orb', def.types[0], { w: 0.5 }) : claw(def.types[0]))
  draw(fx, me, foe, lands)
}
