import { useEffect, useReducer, useState } from 'react'
import { roundKind } from './data/config'
import { apply, payWins } from './game/match'
import type { Command, MatchState } from './game/types'
import { type Game, gameOf } from './save/career'
import { clearMatch, saveMatch } from './save/save'
import { proceed, startMatch } from './session'

export interface MatchView {
  match: MatchState | null
  error: string | null
  /** 방금 끝난 라운드의 결과 */
  notice: string | null
  /** 방금 끝난 판. 끝까지 한 판에만 있다. */
  ended?: Omit<Game, 'at'>
}
export type Action =
  | { t: 'new'; seed: number }
  | { t: 'load'; match: MatchState }
  | { t: 'cmd'; cmd: Command }
  /** ready 는 한 프레임 먼저 계산해 둔 다음 상태 */
  | { t: 'begin'; ready?: { from: MatchState; view: MatchView } }
  /** 내 전투의 승부가 났다. */
  | { t: 'result' }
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
  if (a.t === 'begin' && a.ready?.from === match) return a.ready.view
  const item = roundKind(match.round) === 'item'
  if (a.t === 'begin') return match.phase === 'prep' && !item ? show(proceed(match)) : s
  if (a.t === 'nextItemRound') return match.phase === 'prep' && item ? show(proceed(match)) : s
  if (match.phase !== 'battle') return s
  const paid = payWins(match)
  if (a.t === 'result') {
    if (paid === match) return s
    const fight = match.fights.find((f) => f.a === HUMAN)
    return show(paid, fight ? RESULT[fight.result.winner] : null)
  }
  const next = proceed(paid)
  const view = show(next, summarize(paid, next))
  // 탈락하면 유닛이 풀로 돌아가므로 마지막 팀은 끝나기 전 상태에서 본다.
  return next.phase === 'over' ? { ...view, ended: gameOf(paid.players[HUMAN].units, next.players[HUMAN].place!) } : view
}

export function useMatch() {
  const [view, dispatch] = useReducer(matchReducer, { match: null, error: null, notice: null })
  const [saveFailed, setSaveFailed] = useState(false)
  const { match } = view
  const send = (a: Action) => {
    if (a.t !== 'begin' || !match) return dispatch(a)
    const next = matchReducer(view, a)
    if (next === view) return
    // 내 전투 계산과 전투 화면 그리기가 한 프레임에 겹치지 않게, 계산을 먼저 하고 다음 프레임에 바꾼다.
    void next.match?.fights.find((f) => f.a === HUMAN)?.result
    setTimeout(() => dispatch({ t: 'begin', ready: { from: match, view: next } }), 20)
  }
  useEffect(() => {
    if (match?.phase === 'prep') setSaveFailed(!saveMatch(match))
    if (match?.phase === 'over') clearMatch()
  }, [match])
  // 다른 사람들의 전투는 내 전투가 시작된 뒤 하나씩 나눠 계산해 둔다. 끝날 때 몰아서 하면 그때 멈춘다.
  const fights = match?.fights
  useEffect(() => {
    if (!fights?.length) return
    let i = 0
    const id = setInterval(() => (i < fights.length ? void fights[i++].result : clearInterval(id)), 150)
    return () => clearInterval(id)
  }, [fights])
  return { view, dispatch: send, saveFailed }
}
