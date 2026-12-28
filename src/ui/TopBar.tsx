import { useEffect, useRef, useState } from 'react'
import { CONFIG, prepSeconds, roundKind, stageOf, WATCH_SECONDS } from '../data/config'
import { TestPause, testPause } from '../dev/TestPause'
import { TOOLS } from '../dev/tools'
import type { BattleLog } from '../game/battleLog'
import type { MatchState, RoundKind } from '../game/types'
import { Icon } from './bits'
import { Kbd } from './Kbd'
import { PixelIcon } from './PixelIcon'
import { nameOf } from './Players'
import { useLog } from './UnitInfo'
import { useEscape } from './useEscape'

const KIND: Record<RoundKind, { name: string; icon: 'grass' | 'swords' | 'gift'; text: string }> = {
  wild: { name: '야생', icon: 'grass', text: '쓰러뜨린 야생 포켓몬이 구체를 떨어뜨리기도 합니다. 져도 쓰러뜨린 만큼 나옵니다. 연승과 연패는 그대로입니다.' },
  pvp: { name: '대전', icon: 'swords', text: '다른 플레이어와 싸웁니다. 이기면 1골드를 더 받습니다.' },
  item: { name: '아이템', icon: 'gift', text: '셋 중 하나를 고르고 제거기를 하나 받습니다.' },
}

/** 남은 시간과 줄어드는 막대 */
function Clock({ left, total, label, prep = false }: { left: number; total: number; label: string; prep?: boolean }) {
  return (
    <div className="clock" data-soon={left <= 5} data-label={label}>
      <span key={prep && left <= 5 ? left : 'clock'} className={prep ? 'timer' : 'battle-timer'} role="timer" aria-label={`${label}, 남은 시간`}>
        {left}초
      </span>
      {/* 1초마다 읽으면 다른 말이 묻히므로 한 번만 알린다. */}
      <span className="sr" role="status">{prep && left <= 5 && left > 0 && '준비 시간이 5초 남았습니다'}</span>
      <span className="clock-label">{label}</span>
      <span className="clock-bar">
        <i style={{ width: `${(left / total) * 100}%` }} />
      </span>
    </div>
  )
}

/** 탭을 숨기거나 설정 창을 연 동안에는 멈춘다. */
function Countdown({ total, onZero }: { total: number; onZero: () => void }) {
  const [left, setLeft] = useState(total)
  const end = useRef(onZero)
  end.current = onZero
  useEffect(() => {
    const id = setInterval(() => {
      if (!testPause.on && !document.hidden && !document.querySelector('dialog[open]')) setLeft((n) => Math.max(0, n - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (left === 0) end.current()
  }, [left])
  return <Clock left={left} total={total} label="준비" prep />
}

const secondOf = (log: BattleLog) => Math.floor(log.time)
/** 전투 시간이 다 되면 연장전으로 넘어간다. */
function BattleClock({ log }: { log: BattleLog | null }) {
  useLog(log, secondOf)
  const time = log?.time ?? 0
  const over = time >= CONFIG.battleSeconds
  const total = over ? CONFIG.overtimeSeconds : CONFIG.battleSeconds
  const left = Math.max(0, Math.ceil(total - (over ? time - CONFIG.battleSeconds : time)))
  return <Clock left={left} total={total} label={over ? '연장전' : '전투 중'} />
}

/** 이번 스테이지의 라운드를 차례로 보여 준다. 올리면 설명이 뜨고, 누르면 설명이 고정된다. */
function Track({ match }: { match: MatchState }) {
  const { round, players } = match
  const { stage, step, size } = stageOf(round)
  const [over, setOver] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const shown = over ?? pinned
  useEscape(shown !== null, () => {
    setOver(null)
    setPinned(null)
  })
  return (
    <ol className="track-rounds" aria-label={`${stage} 스테이지`}>
      {Array.from({ length: size }, (_, i) => {
        const at = round - step + 1 + i
        const kind = KIND[roundKind(at)]
        const past = players[0].history?.find((h) => h.round === at)
        const foe = past && (past.foe === null ? '야생 포켓몬' : nameOf(players[past.foe]))
        const result = past ? (past.won ? '승리' : '패배') : at < round ? '끝남' : at === round ? '지금' : '예정'
        return (
          <li key={at}>
            <button
              data-state={past ? (past.won ? 'won' : 'lost') : at < round ? 'done' : at === round ? 'now' : 'next'}
              aria-label={`${stage}-${i + 1} ${kind.name}, ${result}`}
              aria-current={at === round ? 'step' : undefined}
              aria-expanded={shown === at}
              aria-describedby={shown === at ? 'round-tip' : undefined}
              onMouseEnter={() => setOver(at)}
              onMouseLeave={() => setOver(null)}
              onFocus={() => setOver(at)}
              onBlur={() => {
                setOver(null)
                setPinned(null)
              }}
              onClick={() => {
                setPinned(pinned === at ? null : at)
                // 마우스가 위에 있어도 다시 누르면 닫힌다.
                setOver(pinned === at ? null : at)
              }}
            >
              <PixelIcon name={kind.icon} />
            </button>
            {shown === at && (
              <div className="round-tip" id="round-tip" role="tooltip">
                <h3>
                  {stage}-{i + 1} {kind.name} <span data-won={past?.won}>{result}</span>
                </h3>
                <p>{foe ? `상대: ${foe}` : kind.text}</p>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

interface Props {
  match: MatchState
  /** 로딩 화면이 가리고 있거나 보드가 아직 없다. 준비 시간은 그 뒤부터 센다. */
  waiting: boolean
  log: BattleLog | null
  speed: 1 | 2
  onSpeed: () => void
  onBegin: () => void
  onNext: () => void
  onPlan: () => void
  onSettings: () => void
}

export function TopBar({ match, waiting, log, speed, onSpeed, onBegin, onNext, onPlan, onSettings }: Props) {
  const { round, phase } = match
  const kind = roundKind(round)
  const { stage, step } = stageOf(round)
  const watching = match.players[0].place !== null
  return (
    <header className="topbar">
      <div className="progress">
        <p className="round" aria-label={`${stage} 스테이지 ${step}라운드`}>
          {stage}-{step}
        </p>
        <Track key={`stage${stage}`} match={match} />
        {phase === 'battle' ? <BattleClock log={log} /> : (watching || kind !== 'item') && !waiting && <Countdown key={round} total={watching ? WATCH_SECONDS : prepSeconds(round)} onZero={kind === 'item' ? onNext : onBegin} />}
      </div>
      <div className="action">
        {phase === 'battle' ? TOOLS && (
          <button key="speed" className="btn" onClick={onSpeed} aria-label={`전투 속도 ${speed}배, 바꾸기`}>
            속도 {speed}배
          </button>
        ) : watching ? null : kind === 'item' ? (
          <button className="btn primary" onClick={onNext}>
            다음
          </button>
        ) : TOOLS && (
          <button key="begin" className="btn primary" onClick={onBegin}>
            전투 시작
          </button>
        )}
      </div>
      {TOOLS && <TestPause round={`${stage}-${step}`} />}
      <button className="btn" onClick={onPlan}>
        팀 짜기 <Kbd of="plan" />
      </button>
      <button className="btn square" onClick={onSettings} aria-label="설정">
        <Icon name="gear" />
      </button>
    </header>
  )
}
