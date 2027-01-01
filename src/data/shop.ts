import { STARTERS, TRAINERS } from './trainers'
import { unitDef } from './units'

export const SHOP = {
  /** 1위부터 8위까지 한 판에 받는 별의모래 */
  place: [100, 80, 70, 60, 50, 40, 30, 20],
  price: { trainer: 500, map: 500, shiny: 250 },
}

export type Kind = keyof typeof SHOP.price
/** 파는 것. id 는 '종류:이름'이고 계정에 저장하므로 바꾸지 않는다. */
export interface Good {
  id: string
  kind: Kind
  name: string
  price: number
}
/** 맵의 이름. 1번 도로는 누구나 쓰고 나머지는 판다. 그림은 src/board/maps.ts 에 있다. */
export const MAP_NAMES: Record<string, string> = {
  road: '1번 도로', volcano: '화산 분화구', sea: '바다 위 경기장', ruins: '숲속 유적',
  power: '발전소', lake: '얼어붙은 호수', dojo: '격투 도장', swamp: '독 늪', desert: '사막 유적',
  sky: '하늘 기둥', crystal: '수정 신전', web: '거미줄 숲', cave: '달맞이산 동굴', graves: '포켓몬타워 묘지',
  den: '용의 굴', alley: '밤의 뒷골목', foundry: '제철소', moonlit: '달빛 꽃밭',
  stadium: '리그 경기장',
}
const shiny = (id: string, price: number): Good => ({ id: `shiny:${id}`, kind: 'shiny', name: unitDef(id).names[0], price })
/** 파는 이로치. 하나를 사면 그 계열이 모두 바뀌므로 진화 전 모습으로 판다. 그림은 tools/roster/sprites/<번호>/shiny 에서 묶는다. */
const SHINIES = ['dragonite', 'palkia', 'electivire', 'cradily', 'lopunny', 'jynx', 'incineroar', 'salazzle', 'pangoro']
export const GOODS: Good[] = [
  ...TRAINERS.filter((t) => !STARTERS.includes(t.id)).map((t): Good => ({ id: `trainer:${t.id}`, kind: 'trainer', name: t.name, price: SHOP.price.trainer })),
  ...Object.keys(MAP_NAMES).filter((id) => id !== 'road').map((id): Good => ({ id: `map:${id}`, kind: 'map', name: MAP_NAMES[id], price: SHOP.price.map })),
  ...SHINIES.map((id) => shiny(id, SHOP.price.shiny)),
]
/** 팔지 않고 패스에서만 주는 것. 가진 사람에게만 보인다. 나머지 셋은 보상 받기를 만들 때 그림과 함께 넣는다. */
export const GIFTS: Good[] = [shiny('charizard', 0)]
