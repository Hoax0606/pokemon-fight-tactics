import { expect, test } from 'vitest'
import { PERSONALITIES } from './ai/personalities'
import { CONFIG, roundKind } from './data/config'
import { ITEM_NAMES, VITAMINS } from './data/items'
import { SYNERGIES, TYPES } from './data/synergies'
import { UNITS, unitDef } from './data/units'
import { simulate } from './game/battle/sim'
import { createMatch } from './game/match'
import { Rng } from './game/rng'
import type { BattleSetup, ItemId, Player, Unit } from './game/types'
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
    // 사람이 탈락하면 판이 바로 끝나므로 여덟 자리를 모두 AI 로 채운다. 한 성격은 두 자리에 앉고, 판마다 돌아간다.
    let s = playAiTurns(createMatch(seed, Array.from({ length: 8 }, (_, i) => NAMES[(i + seed) % NAMES.length])))
    expect(s.players.some((p) => p.human)).toBe(false)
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
  // 한 자리가 1위를 할 확률. 고르면 12.5% 다.
  const seats = (GAMES * 8) / NAMES.length
  console.log('1위 확률:', [...wins].map(([n, w]) => `${n} ${((w / seats) * 100).toFixed(1)}%`).join(', '))
  const rates = [...wins.values()].map((w) => (w / seats) * 100)
  console.log(`평균 ${mean(rounds).toFixed(1)}라운드, 전투 ${(mean(ticks) / CONFIG.tickRate).toFixed(1)}초, 무승부 ${(mean(draws) * 100).toFixed(1)}%`)
  // 400판 이상으로 잰다. 그보다 적으면 우연히 벗어난다.
  expect(Math.min(...rates)).toBeGreaterThan(7)
  expect(Math.max(...rates)).toBeLessThan(19)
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

// 롤토체스처럼 4코스트 3성은 세 마리가 모자라도 거의 이기지만 가끔 지고, 5코스트 3성은 언제나 이긴다.
// low, high 는 평균, each 는 한 마리도 이보다 약하면 안 되는 값이다.
test.runIf(GAMES).each([[4, 80, 97, 65], [5, 99, 100, 97]])('%i코스트 3성이 낀 다섯은 2성 여덟을 %i~%i% 이긴다', { timeout: 600_000 }, (cost, low, high, each) => {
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
  expect(Math.min(...rows.map((r) => r.rate))).toBeGreaterThanOrEqual(each)
})

test.runIf(GAMES)('5코스트 3성은 4코스트 3성을 언제나 이긴다', { timeout: 600_000 }, () => {
  const [four, five] = [4, 5].map((cost) => UNITS.filter((u) => u.cost === cost))
  const lost: string[] = []
  for (const a of five) for (const b of four) for (let k = 0; k < 6; k++) {
    const rng = new Rng(k * 97 + 5)
    const pool = UNITS.filter((u) => u !== a && u !== b).map((u) => u.id)
    const side = (hero: string): BattleSetup => {
      const cols = [0, 1, 2, 3, 4, 5, 6]
      const draw = <T>(xs: T[]) => xs.splice(rng.int(xs.length), 1)[0]
      return { units: [hero, ...Array.from({ length: 6 }, () => draw(pool))].map((defId, i): Unit => ({ uid: i + 1, defId, star: i ? 2 : 3, items: [], pos: { zone: 'board', row: unitDef(defId).stats.range === 1 ? 0 : 3, col: draw(cols) } })) }
    }
    if (simulate(side(a.id), side(b.id), k).winner !== 'a') lost.push(`${a.names[2]}<${b.names[2]}`)
  }
  console.log(`5코스트 3성이 4코스트 3성에게 진 판: ${lost.length}/${five.length * four.length * 6} ${lost.join(', ')}`)
  expect(lost.length / (five.length * four.length * 6)).toBeLessThan(0.02)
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

const pull = <T>(rng: Rng, xs: T[]) => xs.splice(rng.int(xs.length), 1)[0]

/** 근접은 앞 두 줄, 원거리는 뒤 두 줄의 무작위 칸에 놓은 2성 팀 */
function squad(rng: Rng, ids: string[]): BattleSetup {
  const front = Array.from({ length: 14 }, (_, i) => i)
  const back = front.map((i) => i + 14)
  return {
    units: ids.map((defId, i): Unit => {
      const cell = pull(rng, unitDef(defId).stats.range === 1 ? front : back)
      return { uid: i + 1, defId, star: 2, items: [], pos: { zone: 'board', row: Math.floor(cell / 7), col: cell % 7 } }
    }),
  }
}

// 똑같은 두 팀에서 첫 유닛의 아이템만 다르게 한다. 같은 재료 둘을 합친 완성품 셋을 든다.
test.runIf(GAMES)('아이템 맞대결 승률은 모두 35~65%다', { timeout: 600_000 }, () => {
  const score = new Map(VITAMINS.map((v) => [v, { near: [] as number[], far: [] as number[] }]))
  VITAMINS.forEach((one, i) => VITAMINS.slice(i + 1).forEach((two, j) => {
    for (let k = 0; k < GAMES * 4; k++) {
      const rng = new Rng(i * 1e6 + j * 1e4 + k)
      const pool = UNITS.map((u) => u.id)
      const base = squad(rng, Array.from({ length: 7 }, () => pull(rng, pool)))
      const give = (v: typeof one): BattleSetup => ({ units: base.units.map((u, n) => (n ? u : { ...u, items: Array(3).fill(`${v}+${v}`) })) })
      const [a, b] = k % 2 ? [two, one] : [one, two]
      const { winner } = simulate(give(a), give(b), k, false)
      const reach = unitDef(base.units[0].defId).stats.range === 1 ? 'near' : 'far'
      score.get(a)![reach].push(winner === 'a' ? 1 : 0)
      score.get(b)![reach].push(winner === 'b' ? 1 : 0)
    }
  }))
  const pct = (xs: number[]) => `${(mean(xs) * 100).toFixed(0)}%`
  const bad = [...score].filter(([, { near, far }]) => Math.abs(mean([...near, ...far]) - 0.5) > 0.15)
  for (const [v, { near, far }] of score) console.log(`${ITEM_NAMES[v]}: 모두 ${pct([...near, ...far])}, 근접 ${pct(near)}, 원거리 ${pct(far)}`)
  expect(bad.map(([v]) => ITEM_NAMES[v])).toEqual([])
})

// 기술이 방어나 체력을 따르면 한 아이템을 몰아 준 방어형이 혼자 튈 수 있다. 똑같은 여섯에 방어형만 다르게 붙인다.
test.runIf(GAMES).each([2, 3] as const)('방어형 %i성에게 한 아이템만 몰아 주어도 이기는 것은 78%까지다', { timeout: 600_000 }, (star) => {
  // 4, 5코스트 3성은 거의 이기도록 만든 것이라 뺀다.
  const tanks = UNITS.filter((u) => u.role === 'tank' && (star < 3 || u.cost < 4))
  const others = UNITS.filter((u) => u.role !== 'tank').map((u) => u.id)
  const bad: string[] = []
  tanks.forEach((tank, i) => {
    const rivals = tanks.filter((u) => u.cost === tank.cost && u !== tank).map((u) => u.id)
    const rates = VITAMINS.map((v) => {
      let won = 0
      for (let k = 0; k < GAMES * 2; k++) {
        const rng = new Rng(i * 1e5 + k)
        const pool = [...others]
        const { units: mates } = squad(rng, Array.from({ length: 6 }, () => pull(rng, pool)))
        const side = (defId: string, item: ItemId): BattleSetup => ({
          units: [{ uid: 9, defId, star, items: Array(3).fill(item), pos: { zone: 'board', row: 0, col: 3 } }, ...mates.filter((u) => u.pos.zone !== 'board' || u.pos.row || u.pos.col !== 3)],
        })
        const mine = side(tank.id, `${v}+${v}`)
        const foe = side(rng.pick(rivals), rng.pick(['hp+hp', 'def+def', 'hp+def'] as const))
        if (simulate(k % 2 ? foe : mine, k % 2 ? mine : foe, k, false).winner === (k % 2 ? 'b' : 'a')) won++
      }
      return Math.round((won / GAMES / 2) * 100)
    })
    console.log(`${star}성 ${tank.names[2]}: ${VITAMINS.map((v, n) => `${ITEM_NAMES[v]} ${rates[n]}%`).join(', ')}`)
    rates.forEach((rate, n) => rate > 78 && bad.push(`${tank.names[2]} ${ITEM_NAMES[VITAMINS[n]]} ${rate}%`))
  })
  expect(bad).toEqual([])
})

// 한 타입을 단계만큼 모은 팀이, 코스트가 같은 무작위 팀을 얼마나 이기나.
// 첫 단계는 거들 뿐이고, 둘째 단계부터 이득이 보이고, 마지막 단계는 거의 이긴다.
test.runIf(GAMES)('시너지는 단계가 오를수록 세고, 타입끼리 비슷하다', { timeout: 600_000 }, () => {
  const bad: string[] = []
  for (const type of TYPES) {
    const own = UNITS.filter((u) => u.types.includes(type)).map((u) => u.id)
    const cells = SYNERGIES[type].tiers.map((n, tier) => {
      if (own.length < n) return `${n}마리 불가`
      const wins = Array.from({ length: GAMES * 3 }, (_, k) => {
        const rng = new Rng(n * 1e6 + k)
        const mine = [...own]
        const others = UNITS.map((u) => u.id).filter((id) => !own.includes(id))
        const ids = Array.from({ length: Math.max(8, n) }, (_, i) => pull(rng, i < n ? mine : others))
        const left = UNITS.map((u) => u.id)
        const foes = ids.map((id) => {
          const pick = rng.pick(left.filter((o) => unitDef(o).cost === unitDef(id).cost))
          left.splice(left.indexOf(pick), 1)
          return pick
        })
        return simulate(squad(rng, ids), squad(rng, foes), k, false).winner === 'a' ? 1 : 0
      })
      const rate = mean(wins) * 100
      const [low, high] = tier === 0 ? [42, 68] : tier === SYNERGIES[type].tiers.length - 1 ? [85, 100] : tier === 1 ? [48, 80] : [75, 100]
      if (rate < low || rate > high) bad.push(`${SYNERGIES[type].name} ${n}마리 ${rate.toFixed(0)}%`)
      return `${n}마리 ${rate.toFixed(0)}%`
    })
    console.log(`${SYNERGIES[type].name} (${own.length}): ${cells.join(', ')}`)
  }
  expect(bad).toEqual([])
})
