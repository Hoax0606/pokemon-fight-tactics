import { expect, test } from 'vitest'
import { PERSONALITIES } from './ai/personalities'
import { CONFIG, roundKind } from './data/config'
import { UNITS, unitDef } from './data/units'
import { simulate } from './game/battle/sim'
import { createMatch } from './game/match'
import { Rng } from './game/rng'
import type { BattleSetup, Player, Unit } from './game/types'
import { playAiTurns, proceed } from './session'

// 밸런스 측정. 평소에는 건너뛴다. 판 수를 적어 돌린다: BALANCE=80 npx vitest run src/balance.test.ts
const GAMES = Number(process.env.BALANCE ?? 0)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const NAMES = PERSONALITIES.map((p) => p.name)

test.runIf(GAMES)('밸런스 표', { timeout: 600_000 }, () => {
  const wins = new Map(NAMES.map((n) => [n, 0]))
  const places = new Map<string, number[]>(UNITS.map((u) => [u.id, []]))
  const [rounds, ticks, draws]: number[][] = [[], [], []]
  for (let seed = 0; seed < GAMES; seed++) {
    // 0번 자리는 아무것도 하지 않는 사람이다. AI 는 판마다 자리를 돌려 앉힌다.
    let s = playAiTurns(createMatch(seed, NAMES.map((_, i) => NAMES[(i + seed) % NAMES.length])))
    const last = new Map<number, Player>()
    while (s.phase !== 'over' && s.round <= 60) {
      for (const p of s.players) if (p.place === null) last.set(p.id, p)
      s = proceed(s)
      if (s.phase === 'battle' && roundKind(s.round) === 'pvp')
        for (const { result } of s.fights) {
          ticks.push(result.ticks)
          draws.push(result.winner === 'draw' ? 1 : 0)
        }
    }
    rounds.push(s.round)
    for (const p of s.players) {
      if (!p.ai) continue
      if (p.place === 1) wins.set(p.ai, wins.get(p.ai)! + 1)
      const board = last.get(p.id)!.units.filter((u) => u.pos.zone === 'board')
      for (const id of new Set(board.map((u) => u.defId))) places.get(id)!.push(p.place!)
    }
  }
  console.log('1위 수:', [...wins].map(([n, w]) => `${n} ${w}`).join(', '))
  console.log(`평균 ${mean(rounds).toFixed(1)}라운드, 전투 ${(mean(ticks) / CONFIG.tickRate).toFixed(1)}초, 무승부 ${(mean(draws) * 100).toFixed(1)}%`)
  for (const cost of [1, 2, 3, 4, 5]) {
    const rows = UNITS.filter((u) => u.cost === cost).map((u) => [u.id, places.get(u.id)!] as const)
    const base = mean(rows.flatMap(([, xs]) => xs))
    console.log(`\n${cost}코스트 평균 순위 ${base.toFixed(2)} (낮을수록 셈)`)
    for (const [id, xs] of rows.sort((a, b) => mean(a[1]) - mean(b[1]))) {
      const gap = mean(xs) - base
      console.log(`${xs.length >= 10 && Math.abs(gap) > 1.5 ? '!!' : '  '} ${gap >= 0 ? '+' : ''}${gap.toFixed(2)}  ${xs.length}번  ${unitDef(id).names[2]}`)
    }
  }
})

// 롤토체스처럼 4코스트 3성은 불리한 판도 자주 뒤집고, 5코스트 3성은 거의 언제나 이긴다.
test.runIf(GAMES).each([[4, 45, 80], [5, 90, 100]])('%i코스트 3성이 낀 다섯은 2성 여덟을 %i~%i% 이긴다', { timeout: 600_000 }, (cost, low, high) => {
  const rows = UNITS.filter((u) => u.cost === cost).map((u) => {
    const fights = Array.from({ length: GAMES }, (_, k) => {
      const rng = new Rng(k * 31 + 7)
      const side = (size: number, hero?: string): BattleSetup => {
        const pool = UNITS.map((x) => x.id).filter((id) => id !== hero)
        const cells = Array.from({ length: 14 }, (_, i) => i)
        const rest = cells.map((i) => i + 14)
        const draw = <T>(xs: T[]) => xs.splice(rng.int(xs.length), 1)[0]
        return {
          units: Array.from({ length: size }, (_, i): Unit => {
            const defId = hero && !i ? hero : draw(pool)
            const cell = draw(unitDef(defId).stats.range === 1 ? cells : rest)
            return { uid: i + 1, defId, star: hero && !i ? 3 : 2, items: [], pos: { zone: 'board', row: Math.floor(cell / 7), col: cell % 7 } }
          }),
        }
      }
      const foe = side(8)
      return simulate(side(5, u.id), foe, k)
    })
    const won = fights.filter((f) => f.winner === 'a')
    return { name: u.names[2], rate: (won.length / GAMES) * 100, secs: won.length ? mean(won.map((f) => f.ticks)) / CONFIG.tickRate : 0 }
  })
  console.log(`${cost}코스트 3성: ${rows.map((r) => `${r.name} ${r.rate.toFixed(0)}% ${r.secs.toFixed(0)}초`).join(', ')}`)
  const total = mean(rows.map((r) => r.rate))
  expect(total).toBeGreaterThanOrEqual(low)
  expect(total).toBeLessThanOrEqual(high)
})

// AI 는 4 · 5코스트를 잘 안 쓴다. 똑같은 두 팀에서 한 마리만 바꿔 같은 코스트끼리 모두 붙여 본다.
// 동료를 고정하면 그 동료와 맞는지만 재게 되므로, 판마다 동료와 자리를 무작위로 바꾼다.
// 판 수가 적으면 우연히 벗어난다. 80판 이상으로 잰다.
test.runIf(GAMES).each([4, 6])('맞대결 승률은 동료 %i마리일 때 모두 35~65%다', { timeout: 600_000 }, (size) => {
  const bad: string[] = []
  for (const cost of [1, 2, 3, 4, 5]) {
    const ids = UNITS.filter((u) => u.cost === cost).map((u) => u.id)
    const score = new Map(ids.map((id) => [id, [] as number[]]))
    ids.forEach((one, i) => ids.slice(i + 1).forEach((two, j) => {
      for (let k = 0; k < GAMES; k++) {
        const rng = new Rng(size * 1e8 + cost * 1e7 + i * 1e5 + j * 1e3 + k)
        const cols = [0, 1, 2, 3, 4, 5, 6]
        const pool = UNITS.filter((u) => u.id !== one && u.id !== two && u.cost <= Math.max(3, cost)).map((u) => u.id)
        const draw = <T>(xs: T[]) => xs.splice(rng.int(xs.length), 1)[0]
        const mine = draw(cols)
        const mates = Array.from({ length: size }, () => [draw(pool), draw(cols)] as const)
        const side = (id: string): BattleSetup => ({
          units: [[id, mine] as const, ...mates].map(([defId, col], n): Unit => ({
            uid: n + 1, defId, star: k % 2 ? 2 : 1, items: [], pos: { zone: 'board', row: unitDef(defId).stats.range === 1 ? 0 : 3, col },
          })),
        })
        const [a, b] = k % 4 > 1 ? [two, one] : [one, two]
        const { winner } = simulate(side(a), side(b), k)
        score.get(a)!.push(winner === 'a' ? 1 : 0)
        score.get(b)!.push(winner === 'b' ? 1 : 0)
      }
    }))
    const rows = [...score].map(([id, xs]) => [unitDef(id).names[2], mean(xs) * 100] as const).sort((a, b) => b[1] - a[1])
    console.log(`${cost}코스트 맞대결 승률: ${rows.map(([name, rate]) => `${name} ${rate.toFixed(0)}%`).join(', ')}`)
    bad.push(...rows.filter(([, rate]) => rate < 35 || rate > 65).map(([name, rate]) => `${name} ${rate.toFixed(0)}%`))
  }
  expect(bad).toEqual([])
})
