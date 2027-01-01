import type { Tally, TypeId } from '../game/types'
import { SYNERGIES } from './synergies'
import { UNITS } from './units'

export const PASS = {
  season: 1,
  /** 시즌을 연 날 0시(한국 시각)의 ms. 여는 날을 정할 때까지 테스트용으로 2026-12-28 이다. */
  opened: 1_798_383_600_000,
  levels: 60,
  levelXp: 1000,
  /** 하트비늘과 별의모래 한 칸의 양. 60단계까지 360 이면 패스 상점의 물건을 절반 조금 넘게 산다. */
  scales: 20,
  dust: 30,
  /** 1위부터 8위까지 */
  placeXp: [300, 270, 240, 215, 185, 160, 130, 100],
}

export interface Mission {
  /** 계정에 저장되는 이름이라 바꾸지 않는다. */
  id: string
  text: string
  xp: number
  goal: number
  /** 이 판에서 얼마나 했나. 여러 판에 걸쳐 모으는 임무는 모은 것의 수로 본다. */
  by: ((did: Tally, place: number) => number) | 'units' | 'types'
}

const reached = (ok: boolean) => Number(ok)
const wonWith = (...types: TypeId[]) => (did: Tally) => did.wonWith.filter((on) => on.some((t) => types.includes(t))).length

export const EVERY_WEEK: Mission = { id: 'games', text: '4판 하기', xp: 2000, goal: 4, by: () => 1 }

/** 네 묶음을 한 주에 하나씩 차례로 연다. */
export const WEEKLY: Mission[][] = [
  [
    { id: 'orbs', text: '구체 100개 열기', xp: 400, goal: 100, by: (d) => d.orbs },
    { id: 'wins', text: '다른 플레이어를 50번 이기기', xp: 600, goal: 50, by: (d) => d.wonWith.length },
    { id: 'star3', text: '3성 포켓몬 만들기', xp: 600, goal: 1, by: (d) => d.star3 },
    { id: 'starters', text: '불꽃, 물, 풀 중 하나를 둘째 단계 이상으로 켜고 다른 플레이어를 5번 이기기', xp: 800, goal: 5, by: wonWith('fire', 'water', 'grass') },
  ],
  [
    { id: 'items', text: '아이템 40개 완성하기', xp: 400, goal: 40, by: (d) => d.items },
    { id: 'top4', text: '4위 안에 2번 들기', xp: 600, goal: 2, by: (_, place) => reached(place <= 4) },
    { id: 'spread6', text: '시너지 6개를 한꺼번에 켜기', xp: 600, goal: 1, by: (d) => reached(d.spread >= 6) },
    { id: 'brawlers', text: '격투, 악, 에스퍼 중 하나를 둘째 단계 이상으로 켜고 다른 플레이어를 5번 이기기', xp: 800, goal: 5, by: wonWith('fighting', 'dark', 'psychic') },
  ],
  [
    { id: 'xpBuys', text: '경험치 120번 사기', xp: 400, goal: 120, by: (d) => d.xpBuys },
    { id: 'streak5', text: '5번 이어서 이기기', xp: 600, goal: 1, by: (d) => reached(d.streak >= 5) },
    { id: 'board8', text: '3판에서 보드에 8마리 두고 싸우기', xp: 600, goal: 3, by: (d) => reached(d.board >= 8) },
    { id: 'mystics', text: '고스트, 페어리, 드래곤 중 하나를 둘째 단계 이상으로 켜고 다른 플레이어를 5번 이기기', xp: 800, goal: 5, by: wonWith('ghost', 'fairy', 'dragon') },
  ],
  [
    { id: 'rerolls', text: '상점 50번 새로고침하기', xp: 400, goal: 50, by: (d) => d.rerolls },
    { id: 'cost5', text: '5코스트 포켓몬 15번 사기', xp: 600, goal: 15, by: (d) => d.cost5 },
    { id: 'star2', text: '2성 포켓몬 45번 만들기', xp: 600, goal: 45, by: (d) => d.star2 },
    { id: 'stones', text: '바위, 땅, 강철 중 하나를 둘째 단계 이상으로 켜고 다른 플레이어를 5번 이기기', xp: 800, goal: 5, by: wonWith('rock', 'ground', 'steel') },
  ],
]

/** 시즌에 한 번만 하는 임무 */
export const ONCE: Mission[] = [
  { id: 'top', text: '최고 단계 시너지 켜기', xp: 4000, goal: 1, by: (d) => reached(d.top) },
  { id: 'star3c5', text: '5코스트 포켓몬을 3성으로 만들기', xp: 4000, goal: 1, by: (d) => d.star3c5 },
  { id: 'firsts', text: '1등 10번 하기', xp: 3000, goal: 10, by: (_, place) => reached(place === 1) },
  { id: 'star3c4', text: '4코스트 포켓몬을 3성으로 만들기', xp: 1500, goal: 1, by: (d) => d.star3c4 },
  { id: 'units', text: '이번 시즌의 모든 포켓몬과 함께 싸우기', xp: 1500, goal: UNITS.length, by: 'units' },
  { id: 'types', text: '모든 타입의 시너지를 한 번씩 켜기', xp: 1000, goal: Object.keys(SYNERGIES).length, by: 'types' },
  { id: 'streak8', text: '8번 이어서 이기기', xp: 1000, goal: 1, by: (d) => reached(d.streak >= 8) },
  { id: 'comeback', text: '체력이 10 이하로 떨어지고도 4위 안에 들기', xp: 1000, goal: 1, by: (d, place) => reached(d.low && place <= 4) },
  { id: 'spread8', text: '시너지 8개를 한꺼번에 켜기', xp: 1000, goal: 1, by: (d) => reached(d.spread >= 8) },
  { id: 'items100', text: '아이템 100개 완성하기', xp: 1000, goal: 100, by: (d) => d.items },
  { id: 'goldOrbs', text: '금색 구체 5개 열기', xp: 1000, goal: 5, by: (d) => d.goldOrbs },
]

/** 프로필 아이콘은 끝자리 2와 7, 칭호와 조각상은 번갈아 끝자리 5에서 받는다. 이름의 끝 숫자는 별이다. */
const ICONS = ['raichu-2', 'sylveon-1', 'blastoise-1', 'charizard-1', 'venusaur-1', 'slowbro-1', 'lucario-1', 'chandelure-1', 'dragonite-1', 'swampert-1', 'lapras-1', 'charizard-3']
const FIVES = ['title:sprout', 'statue:sylveon-1', 'title:streak', 'statue:raichu-2', 'title:pioneer', 'statue:dragonite-1']
const TENS = ['shiny:charizard', 'trainer:stargazer', 'shiny:blastoise', 'map:starfest', 'shiny:venusaur', 'shiny:mimikyu']

/** 그 단계에서 받는 것. scale 은 하트비늘, dust 는 별의모래, 나머지는 src/data/shop.ts 의 물건 이름이다. 60단계 뒤는 모두 하트비늘이다. */
export function rewardAt(level: number): string {
  if (level > PASS.levels) return 'scale'
  const end = level % 10
  const ten = Math.floor(level / 10)
  return (
    end === 0 ? TENS[ten - 1]
    : end === 5 ? FIVES[ten]
    : end === 2 || end === 7 ? `face:${ICONS[ten * 2 + (end === 7 ? 1 : 0)]}`
    : end % 3 === 0 ? 'dust'
    : 'scale'
  )
}
