import type { Cost, Role, Skill, Star, Stats, TypeId, Unit, UnitDef } from '../game/types'
import { CONFIG, cycle } from './config'
import { SKILLS, ULTIMATES } from './skills'

/** 실제 포켓몬의 종족값: 체력, 공격, 방어, 특수공격, 특수방어, 스피드 */
type Base = [hp: number, atk: number, def: number, spAtk: number, spDef: number, speed: number]

/** 시즌 1 명단: id, 코스트, 타입, 진화 순서대로 이름:도감 번호, 역할, 마지막 모습의 종족값. 기술은 skills.ts 에 같은 id 로 있다 */
const SEASON: [string, Cost, string, string, Role, Base][] = [
  ['infernape', 1, 'fire/fighting', '불꽃숭이:0390 파이숭이:0391 초염몽:0392', 'fighter', [76, 104, 71, 104, 71, 108]],
  ['swellow', 1, 'normal/flying', '테일로:0276 스왈로:0277', 'fighter', [60, 85, 60, 75, 50, 125]],
  ['blastoise', 1, 'water', '꼬부기:0007 어니부기:0008 거북왕:0009', 'tank', [79, 83, 100, 85, 105, 78]],
  ['pachirisu', 1, 'electric', '파치리스:0417', 'tank', [60, 45, 70, 45, 90, 95]],
  ['pelipper', 1, 'water/flying', '갈모매:0278 패리퍼:0279', 'ranged', [60, 50, 100, 95, 70, 65]],
  ['weavile', 1, 'dark/ice', '포푸니:0215 포푸니라:0461', 'fighter', [70, 120, 65, 45, 85, 125]],
  ['excadrill', 1, 'ground/steel', '두더류:0529 몰드류:0530', 'fighter', [110, 135, 60, 50, 65, 88]],
  ['venomoth', 1, 'bug/poison', '콘팡:0048 도나리:0049', 'ranged', [70, 65, 60, 90, 75, 90]],
  ['centiskorch', 1, 'fire/bug', '태우지네:0850 다태우지네:0851', 'fighter', [100, 115, 65, 90, 90, 65]],
  ['chatot', 1, 'normal/flying', '페라페:0441', 'ranged', [76, 65, 45, 92, 42, 91]],
  ['armarouge', 2, 'fire/psychic', '카르본:0935 카디나르마:0936', 'ranged', [85, 60, 100, 125, 80, 75]],
  ['slowbro', 1, 'water/psychic', '야돈:0079 야도란:0080', 'tank', [95, 75, 110, 100, 80, 30]],
  ['arctozolt', 1, 'electric/ice', '파치르돈:0881', 'tank', [90, 100, 90, 90, 80, 55]],
  ['porygon-z', 2, 'normal', '폴리곤:0137 폴리곤2:0233 폴리곤Z:0474', 'ranged', [85, 80, 70, 135, 75, 90]],
  ['venusaur', 2, 'grass/poison', '이상해씨:0001 이상해풀:0002 이상해꽃:0003', 'tank', [80, 82, 83, 100, 100, 80]],
  ['raichu', 2, 'electric', '피츄:0172 피카츄:0025 라이츄:0026', 'ranged', [60, 90, 55, 90, 80, 110]],
  ['cacturne', 2, 'grass/dark', '선인왕:0331 밤선인:0332', 'ranged', [70, 115, 60, 115, 60, 55]],
  ['bellossom', 1, 'grass', '뚜벅쵸:0043 냄새꼬:0044 아르코:0182', 'ranged', [75, 80, 95, 90, 100, 50]],
  ['sableye', 2, 'dark/ghost', '깜까미:0302', 'fighter', [50, 75, 75, 65, 65, 50]],
  ['wyrdeer', 2, 'normal/psychic', '노라키:0234 신비록:0899', 'ranged', [103, 105, 72, 105, 75, 65]],
  ['emolga', 2, 'electric/flying', '에몽가:0587', 'ranged', [55, 75, 60, 75, 60, 103]],
  ['nihilego', 2, 'rock/poison', '텅비드:0793', 'ranged', [109, 53, 47, 127, 131, 103]],
  ['aurorus', 2, 'rock/ice', '아마루스:0698 아마루르가:0699', 'tank', [123, 77, 72, 99, 92, 58]],
  ['swampert', 2, 'water/ground', '물짱이:0258 늪짱이:0259 대짱이:0260', 'tank', [100, 110, 90, 85, 90, 60]],
  ['sawsbuck', 1, 'normal/grass', '사철록:0585 바라철록:0586', 'fighter', [80, 100, 70, 60, 70, 95]],
  ['scrafty', 2, 'dark/fighting', '곤율랭:0559 곤율거니:0560', 'tank', [65, 90, 115, 45, 115, 58]],
  ['abomasnow', 4, 'grass/ice', '눈쓰개:0459 눈설왕:0460', 'fighter', [90, 92, 75, 92, 85, 60]],
  ['lapras', 2, 'water/ice', '라프라스:0131', 'ranged', [130, 85, 80, 85, 95, 60]],
  ['kingdra', 3, 'water/dragon', '쏘드라:0116 시드라:0117 킹드라:0230', 'ranged', [75, 95, 95, 95, 95, 85]],
  ['charizard', 3, 'fire/flying', '파이리:0004 리자드:0005 리자몽:0006', 'ranged', [78, 84, 78, 109, 85, 100]],
  ['chandelure', 3, 'ghost/fire', '불켜미:0607 램프라:0608 샹델라:0609', 'ranged', [60, 55, 90, 145, 90, 80]],
  ['victreebel', 3, 'grass/poison', '모다피:0069 우츠동:0070 우츠보트:0071', 'ranged', [80, 105, 65, 100, 70, 70]],
  ['rhyperior', 3, 'ground/rock', '뿔카노:0111 코뿌리:0112 거대코뿌리:0464', 'tank', [115, 140, 130, 55, 55, 40]],
  ['seismitoad', 3, 'water/ground', '동챙이:0535 두까비:0536 두빅굴:0537', 'tank', [105, 95, 75, 85, 75, 74]],
  ['golisopod', 3, 'bug/water', '꼬시레:0767 갑주무사:0768', 'tank', [75, 125, 140, 60, 90, 40]],
  ['galvantula', 3, 'bug/electric', '파쪼옥:0595 전툴라:0596', 'ranged', [70, 77, 60, 97, 60, 108]],
  ['dhelmise', 3, 'ghost/grass', '타타륜:0781', 'tank', [70, 131, 100, 86, 90, 40]],
  ['golurk', 4, 'ground/ghost', '골비람:0622 골루그:0623', 'tank', [89, 124, 80, 55, 80, 55]],
  ['lucario', 3, 'fighting/steel', '리오르:0447 루카리오:0448', 'fighter', [70, 110, 70, 115, 70, 90]],
  ['magearna', 3, 'steel/fairy', '마기아나:0801', 'ranged', [80, 95, 115, 130, 115, 65]],
  ['mimikyu', 5, 'ghost/fairy', '따라큐:0778', 'fighter', [55, 90, 80, 50, 105, 96]],
  ['hydrapple', 4, 'grass/dragon', '과사삭벌레:0840 과미르:1011 과미드라:1019', 'ranged', [106, 80, 110, 120, 80, 44]],
  ['turtonator', 4, 'fire/dragon', '폭거북스:0776', 'tank', [60, 78, 135, 91, 85, 36]],
  ['volcarona', 4, 'bug/fire', '활화르바:0636 불카모스:0637', 'ranged', [85, 60, 65, 135, 105, 100]],
  ['aggron', 4, 'steel/rock', '가보리:0304 갱도라:0305 보스로라:0306', 'tank', [70, 110, 180, 60, 60, 50]],
  ['starmie', 4, 'water/psychic', '별가사리:0120 아쿠스타:0121', 'ranged', [60, 75, 85, 100, 85, 115]],
  ['medicham', 4, 'fighting/psychic', '요가랑:0307 요가램:0308', 'fighter', [60, 60, 75, 60, 75, 80]],
  ['scovillain', 4, 'grass/fire', '캡싸이:0951 스코빌런:0952', 'ranged', [65, 108, 65, 108, 65, 75]],
  ['clodsire', 4, 'poison/ground', '우파:0194-0002 토오:0980', 'tank', [130, 75, 60, 45, 100, 20]],
  ['sylveon', 2, 'fairy', '이브이:0133 님피아:0700', 'ranged', [95, 65, 65, 110, 130, 60]],
  ['diancie', 4, 'rock/fairy', '디안시:0719', 'tank', [50, 100, 150, 100, 150, 50]],
  ['tinkaton', 3, 'fairy/steel', '어리짱:0957 벼리짱:0958 두드리짱:0959', 'fighter', [85, 75, 77, 70, 105, 94]],
  ['genesect', 4, 'bug/steel', '게노세크트:0649', 'ranged', [71, 120, 95, 120, 95, 99]],
  ['dragonite', 5, 'dragon/flying', '미뇽:0147 신뇽:0148 망나뇽:0149', 'fighter', [91, 134, 95, 100, 100, 80]],
  ['palkia', 5, 'water/dragon', '펄기아:0484', 'ranged', [90, 120, 100, 150, 120, 100]],
  ['electivire', 5, 'electric', '에레키드:0239 에레브:0125 에레키블:0466', 'fighter', [75, 123, 67, 95, 85, 95]],
  ['cradily', 5, 'rock/grass', '릴링:0345 릴리요:0346', 'tank', [86, 81, 97, 81, 107, 43]],
  ['lopunny', 5, 'normal', '이어롤:0427 이어롭:0428', 'fighter', [65, 76, 84, 54, 96, 105]],
  ['jynx', 5, 'ice/psychic', '뽀뽀라:0238 루주라:0124', 'ranged', [65, 50, 35, 115, 95, 95]],
  ['incineroar', 5, 'fire/dark', '냐오불:0725 냐오히트:0726 어흥염:0727', 'tank', [95, 115, 90, 80, 90, 60]],
  ['marshadow', 4, 'fighting/ghost', '마샤도:0802', 'fighter', [90, 125, 80, 90, 90, 125]],
  ['salazzle', 5, 'poison/fire', '야도뇽:0757 염뉴트:0758', 'ranged', [68, 64, 60, 111, 60, 117]],
  ['pangoro', 5, 'fighting/dark', '판짱:0674 부란다:0675', 'tank', [95, 124, 78, 69, 71, 58]],
]

/** 진화가 모자라면 마지막 모습을 이어 쓴다. */
const three = (xs: string[]): [string, string, string] => [xs[0], xs[1] ?? xs[0], xs[2] ?? xs[1] ?? xs[0]]

/** 역할마다 코스트 1~5의 [체력, 방어와 특방]. 롤토체스 시즌 18의 같은 코스트를 따른다 (2026-12-26 확인).
 *  롤토체스도 방어와 마법 저항력이 모두 같은 값이다. */
const BODY: Record<Role, [hp: number, guard: number][]> = {
  tank: [[700, 40], [850, 45], [1000, 55], [1150, 60], [1250, 65]],
  fighter: [[650, 35], [750, 40], [850, 50], [1000, 55], [1100, 60]],
  ranged: [[500, 25], [550, 30], [650, 35], [850, 40], [900, 45]],
}

/** 방어형은 느리게, 나머지는 빠르게 때린다. 롤토체스와 같다. [임시] */
const SPEED: Record<Role, number> = { tank: 0.6, fighter: 0.8, ranged: 0.75 }

/** 코스트와 역할로 정하는 틀. [임시] */
function statsOf(cost: Cost, role: Role, manaMax: number): Stats {
  const [hp, guard] = BODY[role][cost - 1]
  return {
    hp,
    atk: Math.round(50 * (1 + 0.15 * (cost - 1))),
    def: guard,
    spAtk: 100,
    spDef: guard,
    atkSpeed: SPEED[role],
    manaStart: 0,
    manaMax,
    range: role === 'ranged' ? 4 : 1,
    crit: CONFIG.critChance,
    critMult: CONFIG.critMult,
  }
}

const between = (low: number, x: number, high: number) => Math.min(high, Math.max(low, x))

/**
 * 틀에서 종족값만큼 벗어난, 포켓몬마다 다른 능력치. [임시]
 * 빠르면 한 대가 약하고 느리면 세다. 근거는 docs/specs/2026-12-26-stats-design.md
 */
function ownStats(cost: Cost, role: Role, manaMax: number, [hp, atk, def, spAtk, spDef, speed]: Base): Stats {
  const frame = statsOf(cost, role, manaMax)
  const atkSpeed = (Math.round(SPEED[role] * 20) + between(-2, Math.round((speed - 75) / 25), 2)) / 20
  const lean = 1 + (0.4 * (atk - spAtk)) / (atk + spAtk)
  // 방어형은 체력이 많은 쪽이나 껍질이 단단한 쪽 가운데 하나만 더 받는다. 나머지는 종족값 체력 8마다 10씩 다르다.
  const moreHp = role !== 'tank' ? between(-50, Math.round((hp - 80) / 8) * 10, 40) : hp >= 88 ? 50 : 0
  const wall = role === 'tank' && !moreHp && def + spDef >= 190 ? 5 : 0
  return {
    ...frame,
    hp: frame.hp + moreHp,
    atk: Math.round((frame.atk * lean * SPEED[role]) / atkSpeed),
    def: frame.def + wall,
    spDef: frame.spDef + wall,
    atkSpeed,
    manaStart: role === 'tank' ? Math.floor(manaMax * 0.03) * 10 : manaMax >= 100 ? 30 : manaMax >= 80 ? 20 : 0,
  }
}

export const UNITS: UnitDef[] = SEASON.map(([id, cost, types, line, role, base]) => {
  const skill = SKILLS[id]
  const forms = line.split(' ').map((form) => form.split(':'))
  return {
    id,
    names: three(forms.map(([name]) => name)),
    dex: three(forms.map(([, dex]) => dex)),
    types: types.split('/') as TypeId[],
    cost,
    role,
    stats: ownStats(cost, role, skill.mana, base),
    skill,
    ultimate: ULTIMATES[id] && { ...skill, ...ULTIMATES[id] },
  }
})

/** 상점에 나오지 않는 야생 포켓몬. 진화하지 않고, 기술은 하나만 쓴다. */
const wild = (id: string, name: string, dex: string, types: TypeId[], stats: Stats, skill: Skill): UnitDef => ({
  id, names: [name, name, name], dex: [dex, dex, dex], types, cost: 1, role: 'fighter', stats, skill,
})
const tackle = (name: string, physical: number): Skill => ({ name, mana: 60, text: `공격하던 적에게 {p${physical}}만큼 물리 피해를 줍니다.`, steps: [{ aim: 'target', physical }] })
const swipe = (name: string, physical: number): Skill => ({ name, mana: 80, text: `공격하던 적과 그 바로 옆의 적들에게 {p${physical}}만큼 물리 피해를 줍니다.`, steps: [{ aim: 'splash', physical }] })

/** 처음 세 라운드의 야생. 누구나 이기도록 약하다. */
const RATTATA = wild('rattata', '꼬렛', '0019', ['normal'], { ...statsOf(1, 'fighter', 60), hp: 330, atk: 12, def: 0, spDef: 0, atkSpeed: 0.6 }, tackle('몸통박치기', 20))
/** 스테이지마다 마지막 라운드에 나오는 야생. 한 라운드에는 한 가지만 나온다. 마지막 줄은 그 뒤로도 계속 나온다. [임시] */
const STAGE_WILDS: [UnitDef, count: number, Star][] = [
  [wild('pidgey', '구구', '0016', ['normal', 'flying'], statsOf(1, 'fighter', 60), tackle('쪼기', 120)), 4, 1],
  [wild('fearow', '깨비드릴조', '0022', ['normal', 'flying'], statsOf(2, 'fighter', 60), tackle('회전부리', 180)), 5, 1],
  [wild('raticate', '레트라', '0020', ['normal'], statsOf(2, 'fighter', 60), tackle('분노의앞니', 180)), 6, 2],
  [wild('golbat', '골뱃', '0042', ['poison', 'flying'], statsOf(3, 'fighter', 60), tackle('독엄니', 200)), 7, 2],
  [wild('golem', '딱구리', '0076', ['rock', 'ground'], statsOf(4, 'fighter', 80), swipe('스톤샤워', 150)), 8, 2],
  [wild('pidgeot', '피죤투', '0018', ['normal', 'flying'], statsOf(5, 'fighter', 80), swipe('폭풍', 180)), 9, 2],
  [wild('gyarados', '갸라도스', '0130', ['water', 'flying'], statsOf(5, 'fighter', 80), swipe('폭포오르기', 220)), 10, 2],
]
export const WILDS: UnitDef[] = [RATTATA, ...STAGE_WILDS.map(([def]) => def)]

const BY_ID = new Map([...UNITS, ...WILDS].map((u) => [u.id, u]))

export function unitDef(id: string): UnitDef {
  const def = BY_ID.get(id)
  if (!def) throw new Error(`없는 유닛: ${id}`)
  return def
}

/** 야생 라운드 상대. 한 라운드에는 한 가지 포켓몬만 나온다. */
export function wildTeam(round: number): Unit[] {
  const c = cycle(round)
  const [def, count, star] = c === 0 ? ([RATTATA, round, 1] as const) : STAGE_WILDS[Math.min(c, STAGE_WILDS.length) - 1]
  return Array.from({ length: count }, (_, i) => ({
    uid: -(i + 1),
    defId: def.id,
    star,
    items: [],
    pos: { zone: 'board', row: Math.floor(i / CONFIG.boardCols), col: (3 + i * 2) % CONFIG.boardCols },
  }))
}
