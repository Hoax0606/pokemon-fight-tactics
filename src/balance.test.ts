import { test } from 'vitest'
import { PERSONALITIES } from './ai/personalities'
import { CONFIG, roundKind } from './data/config'
import { UNITS, unitDef } from './data/units'
import { simulate } from './game/battle/sim'
import { createMatch } from './game/match'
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

// AI 는 4 · 5코스트를 잘 안 쓴다. 같은 동료 넷에 한 마리만 바꿔 같은 코스트끼리 모두 붙여 본다.
test.runIf(GAMES)('맞대결 표', { timeout: 600_000 }, () => {
  // 타입이 하나뿐인 둘을 겹쳐 놓아 시너지가 거의 켜지지 않게 한다.
  const mates = ['blastoise', 'blastoise', 'porygon-z', 'porygon-z']
  const side = (id: string): BattleSetup => ({
    units: [id, ...mates].map((defId, i): Unit => {
      const melee = unitDef(defId).stats.range === 1
      return { uid: i + 1, defId, star: 2, items: [], pos: { zone: 'board', row: melee ? 0 : 3, col: i + 1 } }
    }),
  })
  for (const cost of [1, 2, 3, 4, 5]) {
    const ids = UNITS.filter((u) => u.cost === cost && !mates.includes(u.id)).map((u) => u.id)
    const score = new Map(ids.map((id) => [id, [] as number[]]))
    for (const a of ids)
      for (const b of ids)
        for (let seed = 0; a !== b && seed < 10; seed++) {
          const { winner } = simulate(side(a), side(b), seed)
          score.get(a)!.push(winner === 'a' ? 1 : 0)
          score.get(b)!.push(winner === 'b' ? 1 : 0)
        }
    const rows = [...score].map(([id, xs]) => [unitDef(id).names[2], mean(xs) * 100] as const).sort((a, b) => b[1] - a[1])
    console.log(`${cost}코스트 맞대결 승률: ${rows.map(([name, rate]) => `${name} ${rate.toFixed(0)}%`).join(', ')}`)
  }
})
