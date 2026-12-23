import { decide, viewOf } from './ai/decide'
import { PERSONALITIES } from './ai/personalities'
import { advance, apply, createMatch } from './game/match'
import { Rng } from './game/rng'
import type { MatchState } from './game/types'

/** 한 AI가 한 라운드에 낼 수 있는 명령 수 */
const MAX_COMMANDS = 60

/** 살아 있는 AI가 차례로 준비를 마친 상태를 돌려준다. */
export function playAiTurns(state: MatchState): MatchState {
  for (const { id, ai } of state.players) {
    const who = PERSONALITIES.find((p) => p.name === ai)
    if (!who || state.players[id].place !== null) continue
    for (let i = 0; i < MAX_COMMANDS; i++) {
      const rng = new Rng(state.rng)
      const cmd = decide(viewOf(state, id), who, rng)
      state = { ...state, rng: rng.seed }
      if (!cmd) break
      const result = apply(state, id, cmd)
      if (!result.ok) throw new Error(`AI ${ai}의 잘못된 명령 ${JSON.stringify(cmd)}: ${result.reason}`)
      state = result.state
    }
  }
  return state
}

export function startMatch(seed: number): MatchState {
  return playAiTurns(createMatch(seed, PERSONALITIES.map((p) => p.name)))
}

/** 다음 단계로 간다. AI는 준비 단계가 시작될 때 움직인다. */
export function proceed(state: MatchState): MatchState {
  const next = advance(state)
  return next.phase === 'prep' ? playAiTurns(next) : next
}
