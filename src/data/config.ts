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
  /** 연속 횟수별 골드. 마지막 값이 상한이다. [임시] */
  streakGold: [0, 0, 1, 1, 2, 3],
  xpToNext: [2, 2, 6, 10, 20, 36, 48, 76, 84], // [임시]
  /** 레벨별 코스트 1~5 등장 확률(%) [임시] */
  odds: [
    [100, 0, 0, 0, 0],
    [100, 0, 0, 0, 0],
    [75, 25, 0, 0, 0],
    [55, 30, 15, 0, 0],
    [45, 33, 20, 2, 0],
    [30, 40, 25, 5, 0],
    [19, 30, 40, 10, 1],
    [17, 24, 32, 24, 3],
    [15, 18, 25, 30, 12],
    [5, 10, 20, 40, 25],
  ],
  poolByCost: [30, 25, 18, 10, 9], // [임시]
  /** 별 1, 2, 3에 들어간 마릿수 */
  starCopies: [1, 3, 9],
  /** 반복 주기별 패배 피해. 0은 처음 야생 3라운드, 마지막 값이 상한이다. [임시] */
  lossBase: [0, 5, 7, 9, 11, 13, 17],

  starMult: 1.8, // [임시]
  critChance: 0.25, // [임시]
  critMult: 1.4, // [임시]
  manaPerAttack: 10, // [임시]
  manaOnHitScale: 50, // [임시]
  manaOnHitMax: 20, // [임시]
  tickRate: 30,
  moveTicks: 15, // [임시]
  battleSeconds: 30, // [임시]
  overtimeSeconds: 15, // [임시]
  overtimeMult: 2, // [임시]
  prepSeconds: 30, // [임시]
  dropChance: 0.6, // [임시]
  dropSecondChance: 0.2, // [임시]
  aiMistake: 0.15, // [임시]
}

const OPENING: RoundKind[] = ['wild', 'wild', 'wild']
const CYCLE: RoundKind[] = ['pvp', 'pvp', 'item', 'pvp', 'pvp', 'wild']

/** round는 1부터 센다. */
export function roundKind(round: number): RoundKind {
  return OPENING[round - 1] ?? CYCLE[(round - 1 - OPENING.length) % CYCLE.length]
}

/** 처음 야생 3라운드는 0, 이후 6라운드마다 1씩 는다. */
export function cycle(round: number): number {
  return round <= OPENING.length ? 0 : Math.floor((round - 1 - OPENING.length) / CYCLE.length) + 1
}
