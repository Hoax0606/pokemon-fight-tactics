import type { Star } from '../game/types'
import { PASS, rewardAt } from './pass'
import { STARTERS, TRAINERS } from './trainers'
import { unitDef } from './units'

export const SHOP = {
  /** 1위부터 8위까지 한 판에 받는 별의모래 */
  place: [100, 80, 70, 60, 50, 40, 30, 20],
  /** 별의모래로 사는 값과, 패스 상점에서 하트비늘로 사는 값 */
  dust: { trainer: 500, map: 500, shiny: 250 } as Partial<Record<Kind, number>>,
  scale: { face: 20, title: 30, statue: 60, shiny: 100 } as Partial<Record<Kind, number>>,
}

/** face 는 프로필 아이콘, statue 는 이자 받침대의 조각상 */
export type Kind = 'trainer' | 'map' | 'shiny' | 'face' | 'title' | 'statue'
/** 꾸미는 것. id 는 '종류:이름'이고 계정에 저장하므로 바꾸지 않는다. */
export interface Good {
  id: string
  kind: Kind
  name: string
  /** 무엇으로 사나. gift 는 팔지 않고 패스에서만 준다. */
  pay: 'dust' | 'scale' | 'gift'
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
export const TITLES: Record<string, string> = {
  sprout: '새싹 트레이너', streak: '연승 도전자', pioneer: '시즌 1 개척자',
  saver: '이자 부자', orbs: '구체 사냥꾼', comeback: '역전의 명수',
}
/** 시즌 트레이너와 시즌 맵 */
export const SEASON: Record<string, string> = { 'trainer:stargazer': '별빛 트레이너', 'map:starfest': '별빛 축제' }

/** 'raichu-2' 는 라이츄 계열의 2성, 곧 피카츄다. */
export function monOf(key: string): { defId: string; star: Star } {
  const [defId, star] = key.split('-')
  return { defId, star: Number(star) as Star }
}
function nameOf(kind: Kind, key: string): string {
  if (kind === 'trainer') return TRAINERS.find((t) => t.id === key)!.name
  if (kind === 'map') return MAP_NAMES[key]
  if (kind === 'title') return TITLES[key]
  // 이로치는 하나를 사면 그 계열이 모두 바뀌므로 진화 전 모습으로 판다.
  const { defId, star } = kind === 'shiny' ? { defId: key, star: 1 } : monOf(key)
  return unitDef(defId).names[star - 1]
}
const goods = (pay: Good['pay'], ids: string[]): Good[] =>
  ids.map((id) => {
    const [kind, key] = id.split(':') as [Kind, string]
    return { id, kind, pay, name: SEASON[id] ?? nameOf(kind, key), price: pay === 'gift' ? 0 : SHOP[pay][kind]! }
  })

/** 이로치의 그림은 tools/roster/sprites/<번호>/shiny 에서 묶는다. */
export const GOODS: Good[] = [
  ...goods('dust', [
    ...TRAINERS.filter((t) => !STARTERS.includes(t.id)).map((t) => `trainer:${t.id}`),
    ...Object.keys(MAP_NAMES).filter((id) => id !== 'road').map((id) => `map:${id}`),
    ...['dragonite', 'palkia', 'electivire', 'cradily', 'lopunny', 'jynx', 'incineroar', 'salazzle', 'pangoro'].map((id) => `shiny:${id}`),
  ]),
  ...goods('scale', [
    'shiny:sylveon', 'shiny:lucario', 'shiny:swampert', 'statue:lucario-2', 'statue:mimikyu-1', 'title:saver', 'title:orbs', 'title:comeback',
    'face:mimikyu-1', 'face:lucario-2', 'face:sylveon-2', 'face:dragonite-3', 'face:palkia-1', 'face:pangoro-1',
  ]),
  ...goods('gift', Array.from({ length: PASS.levels }, (_, i) => rewardAt(i + 1)).filter((r) => r.includes(':'))),
]
