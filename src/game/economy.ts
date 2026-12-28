import { CONFIG, cycle, roundKind } from '../data/config'

const capped = (xs: number[], i: number) => xs[Math.min(i, xs.length - 1)]

export const interest = (gold: number): number => Math.min(CONFIG.interestMax, Math.floor(gold / CONFIG.interestPer))

/** 연승이나 연패로 더 받는 골드 */
export const streakGold = (streak: number): number => capped(CONFIG.streakGold, Math.abs(streak))

/** 준비 단계가 시작될 때 받는 골드. 아이템 라운드에는 없다. */
export function income(round: number, gold: number, streak: number): number {
  if (roundKind(round) === 'item') return 0
  const base = CONFIG.incomeByRound[round - 1] ?? CONFIG.income
  return base + interest(gold) + streakGold(streak)
}

export function nextStreak(streak: number, won: boolean): number {
  return won ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1
}

export function gainXp(level: number, xp: number, amount: number): { level: number; xp: number } {
  xp += amount
  while (level < CONFIG.maxLevel && xp >= CONFIG.xpToNext[level - 1]) xp -= CONFIG.xpToNext[level++ - 1]
  return { level, xp: level === CONFIG.maxLevel ? 0 : xp }
}

/** 야생에서는 살아남은 상대 수만큼만 잃는다. */
export function lossDamage(round: number, survivors: number): number {
  return (roundKind(round) === 'wild' ? 0 : capped(CONFIG.lossBase, cycle(round))) + survivors
}
