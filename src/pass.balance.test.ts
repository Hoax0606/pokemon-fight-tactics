import { expect, test } from 'vitest'
import { PERSONALITIES } from './ai/personalities'
import { EVERY_WEEK, type Mission, ONCE, WEEKLY } from './data/pass'
import { wildTeam } from './data/units'
import { createMatch } from './game/match'
import { newTally } from './game/tally'
import type { Tally } from './game/types'
import { playAiTurns, proceed } from './session'

// 임무 난이도 측정. 평소에는 건너뛴다. 판 수를 적어 돌린다: BALANCE=40 npx vitest run src/pass.balance.test.ts
const GAMES = Number(process.env.BALANCE ?? 0)
const NAMES = PERSONALITIES.map((p) => p.name)

test.runIf(GAMES)('AI 가 네 판에 끝내는 임무', { timeout: 600_000 }, () => {
  const played = new Map<string, { did: Tally; place: number }[]>(NAMES.map((n) => [n, []]))
  for (let seed = 0; seed < GAMES; seed++) {
    let s = createMatch(seed, Array.from({ length: 8 }, (_, i) => NAMES[(i + seed) % NAMES.length]))
    s = playAiTurns({ ...s, players: s.players.map((p) => ({ ...p, did: newTally() })) })
    // AI 는 구체를 줍지 않고 바로 받으므로, 쓰러뜨린 야생 포켓몬에게서 나온 것을 따로 센다.
    const orbs = s.players.map(() => ({ orbs: 0, goldOrbs: 0 }))
    while (s.phase !== 'over' && s.round <= 80) {
      if (s.phase === 'battle' && s.drops)
        for (const { a, result } of s.fights) {
          const got = s.drops.filter((d) => d.from < wildTeam(s.round).length - result.survivors.b)
          orbs[a].orbs += got.length
          orbs[a].goldOrbs += got.filter((d) => d.slot === 'gold').length
        }
      s = proceed(s)
    }
    for (const p of s.players) played.get(p.ai!)!.push({ did: { ...p.did!, ...orbs[p.id] }, place: p.place! })
  }
  const four = [...played.values()].flatMap((xs) => Array.from({ length: Math.floor(xs.length / 4) }, (_, i) => xs.slice(i * 4, i * 4 + 4)))
  const rate = ({ by, goal }: Mission) => {
    if (typeof by === 'string') return 0
    const sums = four.map((xs) => xs.reduce((n, x) => n + by(x.did, x.place), 0)).sort((a, b) => a - b)
    return { share: sums.filter((n) => n >= goal).length / four.length, low: sums[Math.floor(four.length * 0.25)], mid: sums[four.length >> 1] }
  }
  for (const m of [EVERY_WEEK, ...WEEKLY.flat(), ...ONCE]) {
    const r = rate(m)
    if (r) console.log(`${(r.share * 100).toFixed(0).padStart(3)}%  하위 25%: ${r.low}, 가운데: ${r.mid}  ${m.text}`)
  }
  expect(four.length).toBeGreaterThan(0)
})
