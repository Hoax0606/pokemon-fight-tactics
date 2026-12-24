import type { Cost, TypeId, Unit, UnitDef } from '../game/types'
import { CONFIG, cycle } from './config'
import { type PlaceholderKind, SKILLS, placeholder } from './skills'

type Reach = 'near' | 'far'

/** 시즌 1 명단: id, 코스트, 타입, 진화 순서대로 이름:도감 번호, 사거리, 기술. 명단과 코스트는 사용자가 정했고 사거리와 기술은 [임시] */
const SEASON: [string, Cost, string, string, Reach, PlaceholderKind][] = [
  ['infernape', 1, 'fire/fighting', '불꽃숭이:0390 파이숭이:0391 초염몽:0392', 'near', 'strike'],
  ['swellow', 1, 'normal/flying', '테일로:0276 스왈로:0277', 'near', 'strike'],
  ['blastoise', 1, 'water', '꼬부기:0007 어니부기:0008 거북왕:0009', 'near', 'shield'],
  ['lapras', 1, 'water/ice', '라프라스:0131', 'far', 'blast'],
  ['pelipper', 1, 'water/flying', '갈모매:0278 패리퍼:0279', 'far', 'heal'],
  ['weavile', 1, 'dark/ice', '포푸니:0215 포푸니라:0461', 'near', 'strike'],
  ['excadrill', 1, 'ground/steel', '두더류:0529 몰드류:0530', 'near', 'strike'],
  ['swampert', 1, 'water/ground', '물짱이:0258 늪짱이:0259 대짱이:0260', 'near', 'shield'],
  ['centiskorch', 1, 'fire/bug', '태우지네:0850 다태우지네:0851', 'near', 'blast'],
  ['chatot', 1, 'normal/flying', '페라페:0441', 'far', 'heal'],
  ['armarouge', 1, 'fire/psychic', '카르본:0935 카디나르마:0936', 'far', 'blast'],
  ['slowbro', 1, 'water/psychic', '야돈:0079 야도란:0080', 'near', 'heal'],
  ['arctozolt', 1, 'electric/ice', '파치르돈:0881', 'near', 'shield'],
  ['porygon-z', 1, 'normal', '폴리곤:0137 폴리곤2:0233 폴리곤Z:0474', 'far', 'blast'],
  ['venusaur', 2, 'grass/poison', '이상해씨:0001 이상해풀:0002 이상해꽃:0003', 'near', 'heal'],
  ['raichu', 2, 'electric', '피츄:0172 피카츄:0025 라이츄:0026', 'far', 'blast'],
  ['cacturne', 2, 'grass/dark', '선인왕:0331 밤선인:0332', 'far', 'strike'],
  ['bellossom', 2, 'grass', '뚜벅쵸:0043 냄새꼬:0044 아르코:0182', 'far', 'heal'],
  ['sableye', 2, 'dark/ghost', '깜까미:0302', 'near', 'strike'],
  ['wyrdeer', 2, 'normal/psychic', '노라키:0234 신비록:0899', 'far', 'blast'],
  ['emolga', 2, 'electric/flying', '에몽가:0587', 'far', 'strike'],
  ['nihilego', 2, 'rock/poison', '텅비드:0793', 'far', 'blast'],
  ['aurorus', 2, 'rock/ice', '아마루스:0698 아마루르가:0699', 'near', 'shield'],
  ['venomoth', 2, 'bug/poison', '콘팡:0048 도나리:0049', 'far', 'blast'],
  ['sawsbuck', 2, 'normal/grass', '사철록:0585 바라철록:0586', 'near', 'strike'],
  ['scrafty', 2, 'dark/fighting', '곤율랭:0559 곤율거니:0560', 'near', 'shield'],
  ['abomasnow', 2, 'grass/ice', '눈쓰개:0459 눈설왕:0460', 'near', 'blast'],
  ['pachirisu', 2, 'electric', '파치리스:0417', 'near', 'heal'],
  ['kingdra', 3, 'water/dragon', '쏘드라:0116 시드라:0117 킹드라:0230', 'far', 'blast'],
  ['charizard', 3, 'fire/flying', '파이리:0004 리자드:0005 리자몽:0006', 'far', 'blast'],
  ['chandelure', 3, 'ghost/fire', '불켜미:0607 램프라:0608 샹델라:0609', 'far', 'blast'],
  ['victreebel', 3, 'grass/poison', '모다피:0069 우츠동:0070 우츠보트:0071', 'far', 'strike'],
  ['rhyperior', 3, 'ground/rock', '뿔카노:0111 코뿌리:0112 거대코뿌리:0464', 'near', 'shield'],
  ['seismitoad', 3, 'water/ground', '동챙이:0535 두까비:0536 두빅굴:0537', 'near', 'strike'],
  ['golisopod', 3, 'bug/water', '꼬시레:0767 갑주무사:0768', 'near', 'shield'],
  ['galvantula', 3, 'bug/electric', '파쪼옥:0595 전툴라:0596', 'far', 'blast'],
  ['dhelmise', 3, 'ghost/grass', '타타륜:0781', 'near', 'strike'],
  ['golurk', 3, 'ground/ghost', '골비람:0622 골루그:0623', 'near', 'shield'],
  ['lucario', 3, 'fighting/steel', '리오르:0447 루카리오:0448', 'near', 'strike'],
  ['magearna', 3, 'steel/fairy', '마기아나:0801', 'far', 'heal'],
  ['mimikyu', 4, 'ghost/fairy', '따라큐:0778', 'near', 'strike'],
  ['hydrapple', 4, 'grass/dragon', '과사삭벌레:0840 과미르:1011 과미드라:1019', 'far', 'heal'],
  ['turtonator', 4, 'fire/dragon', '폭거북스:0776', 'near', 'shield'],
  ['volcarona', 4, 'bug/fire', '활화르바:0636 불카모스:0637', 'far', 'blast'],
  ['aggron', 4, 'steel/rock', '가보리:0304 갱도라:0305 보스로라:0306', 'near', 'shield'],
  ['starmie', 4, 'water/psychic', '별가사리:0120 아쿠스타:0121', 'far', 'blast'],
  ['medicham', 4, 'fighting/psychic', '요가랑:0307 요가램:0308', 'near', 'strike'],
  ['scovillain', 4, 'grass/fire', '캡싸이:0951 스코빌런:0952', 'far', 'blast'],
  ['clodsire', 4, 'poison/ground', '우파:0194-0002 토오:0980', 'near', 'shield'],
  ['sylveon', 4, 'fairy', '이브이:0133 님피아:0700', 'far', 'heal'],
  ['diancie', 4, 'rock/fairy', '디안시:0719', 'near', 'shield'],
  ['tinkaton', 4, 'fairy/steel', '어리짱:0957 벼리짱:0958 두드리짱:0959', 'near', 'strike'],
  ['genesect', 4, 'bug/steel', '게노세크트:0649', 'far', 'strike'],
  ['dragonite', 5, 'dragon/flying', '미뇽:0147 신뇽:0148 망나뇽:0149', 'near', 'strike'],
  ['palkia', 5, 'water/dragon', '펄기아:0484', 'far', 'blast'],
  ['electivire', 5, 'electric', '에레키드:0239 에레브:0125 에레키블:0466', 'near', 'strike'],
  ['cradily', 5, 'rock/grass', '릴링:0345 릴리요:0346', 'near', 'heal'],
  ['lopunny', 5, 'normal', '이어롤:0427 이어롭:0428', 'near', 'strike'],
  ['jynx', 5, 'ice/psychic', '뽀뽀라:0238 루주라:0124', 'far', 'blast'],
  ['incineroar', 5, 'fire/dark', '냐오불:0725 냐오히트:0726 어흥염:0727', 'near', 'shield'],
  ['marshadow', 5, 'fighting/ghost', '마샤도:0802', 'near', 'strike'],
  ['salazzle', 5, 'poison/fire', '야도뇽:0757 염뉴트:0758', 'far', 'blast'],
  ['pangoro', 5, 'fighting/dark', '판짱:0674 부란다:0675', 'near', 'shield'],
]

/** 진화가 모자라면 마지막 모습을 이어 쓴다. */
const three = (xs: string[]): [string, string, string] => [xs[0], xs[1] ?? xs[0], xs[2] ?? xs[1] ?? xs[0]]

/** 능력치는 코스트와 사거리로만 정한다. [임시] */
export const UNITS: UnitDef[] = SEASON.map(([id, cost, types, line, reach, kind]) => {
  const melee = reach === 'near'
  const grow = 1 + 0.15 * (cost - 1)
  const guard = melee ? 40 : 20
  const skill = SKILLS[id] ?? placeholder(kind)
  const forms = line.split(' ').map((form) => form.split(':'))
  return {
    id,
    names: three(forms.map(([name]) => name)),
    dex: three(forms.map(([, dex]) => dex)),
    types: types.split('/') as TypeId[],
    cost,
    stats: {
      hp: Math.round((melee ? 650 : 500) * grow),
      atk: Math.round(50 * grow),
      def: guard,
      spAtk: 100,
      spDef: guard,
      atkSpeed: 0.7,
      manaStart: 0,
      manaMax: skill.mana,
      range: melee ? 1 : 4,
    },
    skill,
  }
})

const BY_ID = new Map(UNITS.map((u) => [u.id, u]))

export function unitDef(id: string): UnitDef {
  const def = BY_ID.get(id)
  if (!def) throw new Error(`없는 유닛: ${id}`)
  return def
}

/** 야생 라운드 상대. 처음 3라운드는 코스트 1만 나온다. [임시] */
export function wildTeam(round: number): Unit[] {
  const c = cycle(round)
  const count = c === 0 ? round : Math.min(CONFIG.maxLevel, 3 + c)
  const maxCost = Math.min(5, 1 + c)
  const choices = UNITS.filter((u) => u.cost <= maxCost)
  return Array.from({ length: count }, (_, i) => ({
    uid: -(i + 1),
    defId: choices[(round + i * 3) % choices.length].id,
    star: c >= 3 ? 2 : 1,
    items: [],
    pos: { zone: 'board', row: Math.floor(i / CONFIG.boardCols), col: (3 + i * 2) % CONFIG.boardCols },
  }))
}
