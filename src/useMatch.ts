import { useEffect, useReducer, useState } from 'react'
import { roundKind } from './data/config'
import { apply } from './game/match'
import type { Command, MatchState } from './game/types'
import { clearMatch, saveMatch } from './save/save'
import { proceed, startMatch } from './session'

export interface MatchView {
  match: MatchState | null
  error: string | null
  /** 방금 끝난 라운드의 결과 */
  notice: string | null
}
export type Action =
  | { t: 'new'; seed: number }
  | { t: 'load'; match: MatchState }
  | { t: 'cmd'; cmd: Command }
  | { t: 'begin' }
  | { t: 'finish' }
  | { t: 'nextItemRound' }
  | { t: 'quit' }

const HUMAN = 0
const RESULT = { a: '승리', b: '패배', draw: '무승부' }

export function summarize(prev: MatchState, next: MatchState): string {
  const fight = prev.fights.find((f) => f.a === HUMAN)
  const [before, after] = [prev.players[HUMAN], next.players[HUMAN]]
  const parts = [fight ? RESULT[fight.result.winner] : '']
  if (after.hp < before.hp) parts.push(`체력 -${before.hp - after.hp}`)
  const items = after.items.length - before.items.length
  if (items > 0) parts.push(`아이템 ${items}개 획득`)
  return parts.filter(Boolean).join(' · ')
}

export function matchReducer(s: MatchView, a: Action): MatchView {
  const show = (match: MatchState | null, notice: string | null = null): MatchView => ({ match, error: null, notice })
  if (a.t === 'new') return show(startMatch(a.seed))
  if (a.t === 'load') return show(a.match)
  if (a.t === 'quit') return show(null)
  const { match } = s
  if (!match) return s
  if (a.t === 'cmd') {
    const r = apply(match, HUMAN, a.cmd)
    return r.ok ? show(r.state) : { ...s, error: r.reason }
  }
  const item = roundKind(match.round) === 'item'
  if (a.t === 'begin') return match.phase === 'prep' && !item ? show(proceed(match)) : s
  if (a.t === 'nextItemRound') return match.phase === 'prep' && item ? show(proceed(match)) : s
  if (match.phase !== 'battle') return s
  const next = proceed(match)
  return show(next, summarize(match, next))
}

export function useMatch() {
  const [view, dispatch] = useReducer(matchReducer, { match: null, error: null, notice: null })
  const [saveFailed, setSaveFailed] = useState(false)
  const { match } = view
  useEffect(() => {
    if (match?.phase === 'prep') setSaveFailed(!saveMatch(match))
    if (match?.phase === 'over') clearMatch()
  }, [match])
  return { view, dispatch, saveFailed }
}
