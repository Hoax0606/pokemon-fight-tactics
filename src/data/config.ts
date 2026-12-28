import type { RoundKind } from '../game/types'

/** 밸런스 수치. [임시]는 조율 대상이다. */
export const CONFIG = {
  boardRows: 4,
  boardCols: 7,
  benchSize: 9,
  maxLevel: 10,
  maxItems: 3,
  startHp: 100,

  shopSize: 5,
  rerollCost: 2,
  xpCost: 4,
  xpGain: 4,
  autoXp: 2, // [임시]
  incomeByRound: [2, 2, 3, 4],
  income: 5,
  interestPer: 10,
  interestMax: 5,
  winGold: 1,
  /** 연속 횟수별 골드. 마지막 값이 상한이다. 롤토체스와 같다 (2026-12-25 확인) */
  streakGold: [0, 0, 1, 1, 1, 2, 3],
  /** 롤토체스 시즌 19와 같다 (2026-12-24 확인) */
  xpToNext: [2, 2, 6, 10, 20, 36, 60, 68, 68],
  /** 레벨별 코스트 1~5 등장 확률(%). 롤토체스와 같다 (2026-12-24 확인) */
  odds: [
    [100, 0, 0, 0, 0],
    [100, 0, 0, 0, 0],
    [75, 25, 0, 0, 0],
    [55, 30, 15, 0, 0],
    [45, 33, 20, 2, 0],
    [30, 40, 25, 5, 0],
    [19, 30, 40, 10, 1],
    [15, 20, 32, 30, 3],
    [10, 17, 25, 33, 15],
    [5, 10, 20, 40, 25],
  ],
  /** 계열마다 8명이 나눠 쓰는 카드 수. 롤토체스와 같다 */
  poolByCost: [30, 25, 18, 10, 9],
  /** 별 1, 2, 3에 들어간 마릿수 */
  starCopies: [1, 3, 9],
  /** 반복 주기별 패배 피해. 0은 처음 야생 3라운드, 마지막 값이 상한이다. [임시] */
  lossBase: [0, 2, 3, 4, 4, 5, 7],

  /** 코스트별 1성 배율. 5코스트는 처음 뽑았을 때 2성 3코스트에 조금 못 미친다. [임시] */
  star1Mult: [1, 1, 1, 1, 1.2],
  starMult: 1.8, // [임시]
  /** 코스트별 3성 배율. 모으기 어려운 4 · 5코스트는 훨씬 세다. [임시] */
  star3Mult: [3.24, 3.24, 3.24, 8, 8],
  critChance: 0.25, // [임시]
  critMult: 1.4, // [임시]
  manaPerAttack: 10, // [임시]
  manaOnHitScale: 50, // [임시]
  manaOnHitMax: 20, // [임시]
  tickRate: 30,
  /** 싸우는 중에 준 아이템이 듣기까지. 화면이 새 결과를 받아 이어 붙일 틈이다. [임시] */
  giftTicks: 10,
  moveTicks: 15, // [임시]
  /** 기술로 날아가거나 끌려가는 시간 */
  skillMoveTicks: 8, // [임시]
  /** 연장전은 롤토체스와 같다 (2026-12-26 확인). 1초마다 피해와 공격 속도는 곱으로 늘고, 회복과 보호막은 줄어든다. */
  battleSeconds: 30,
  overtimeSeconds: 15,
  overtimeGrow: 1.1,
  overtimeHealCut: 0.1,
  overtimeHealCutMax: 0.7,
  prepSeconds: 30, // [임시]
  /** 처음 야생 라운드에는 할 일이 적어 짧다. */
  openingPrepSeconds: 15,
  /** 아이템 라운드에 보여 주는 수. 하나를 고른다. */
  offerSize: 3,
  aiMistake: 0.15, // [임시]
}

const OPENING: RoundKind[] = ['wild', 'wild', 'wild']
const CYCLE: RoundKind[] = ['pvp', 'pvp', 'pvp', 'item', 'pvp', 'pvp', 'wild']

/** round는 1부터 센다. */
export function roundKind(round: number): RoundKind {
  return OPENING[round - 1] ?? CYCLE[(round - 1 - OPENING.length) % CYCLE.length]
}

/** 그 라운드의 준비 시간(초) */
/** 탈락하고 관전할 때의 준비 시간. AI 는 바로 준비를 마친다. [임시] */
export const WATCH_SECONDS = 5
export const prepSeconds = (round: number): number => (round <= OPENING.length ? CONFIG.openingPrepSeconds : CONFIG.prepSeconds)

/** 처음 야생 3라운드는 0, 이후 7라운드마다 1씩 는다. */
export function cycle(round: number): number {
  return round <= OPENING.length ? 0 : Math.floor((round - 1 - OPENING.length) / CYCLE.length) + 1
}

/** 롤토체스처럼 라운드를 "2-3"으로 읽는다. 첫 스테이지는 야생 3라운드다. */
export function stageOf(round: number): { stage: number; step: number; size: number } {
  const stage = cycle(round) + 1
  return stage === 1
    ? { stage, step: round, size: OPENING.length }
    : { stage, step: ((round - 1 - OPENING.length) % CYCLE.length) + 1, size: CYCLE.length }
}
