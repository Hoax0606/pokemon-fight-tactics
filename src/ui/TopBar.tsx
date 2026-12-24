import { useEffect, useRef, useState } from 'react'
import { CONFIG, roundKind } from '../data/config'
import { TestPause, testPause } from '../dev/TestPause'
import type { MatchState, RoundKind } from '../game/types'
import { Icon } from './bits'

const KIND: Record<RoundKind, string> = { wild: '야생', pvp: '대전', item: '아이템' }

/** 탭을 숨기거나 설정 창을 연 동안에는 멈춘다. */
function Countdown({ onZero }: { onZero: () => void }) {
  const [left, setLeft] = useState(CONFIG.prepSeconds)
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
  return (
    <span className="timer" data-soon={left <= 5} role="timer" aria-label="남은 준비 시간">
      {left}초
    </span>
  )
}

interface Props {
  match: MatchState
  speed: 1 | 2
  onSpeed: () => void
  onBegin: () => void
  onNext: () => void
  onSettings: () => void
}

export function TopBar({ match, speed, onSpeed, onBegin, onNext, onSettings }: Props) {
  const { round, phase } = match
  const kind = roundKind(round)
  return (
    <header className="topbar">
      <p className="round">
        <b>{round}라운드</b> {KIND[kind]}
      </p>
      <ol className="ahead" aria-label="다음 라운드">
        {[1, 2, 3].map((n) => (
          <li key={n}>{KIND[roundKind(round + n)]}</li>
        ))}
      </ol>
      <div className="action">
        {phase === 'battle' ? (
          <>
            <b>전투 중</b>
            <button key="speed" className="btn" onClick={onSpeed} aria-label={`전투 속도 ${speed}배, 바꾸기`}>
              속도 {speed}배
            </button>
          </>
        ) : kind === 'item' ? (
          <button className="btn primary" onClick={onNext}>
            다음
          </button>
        ) : (
          <>
            <Countdown key={round} onZero={onBegin} />
            <button key="begin" className="btn primary" onClick={onBegin}>
              전투 시작
            </button>
          </>
        )}
      </div>
      {import.meta.env.DEV && <TestPause round={round} />}
      <button className="btn square" onClick={onSettings} aria-label="설정">
        <Icon name="gear" />
      </button>
    </header>
  )
}
