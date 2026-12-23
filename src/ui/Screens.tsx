import { useEffect, useRef } from 'react'
import { UNITS } from '../data/units'
import type { Player } from '../game/types'
import type { Settings } from '../save/save'
import { Icon, Portrait } from './bits'
import { nameOf } from './Players'

interface StartProps {
  canLoad: boolean
  message: string | null
  onNew: () => void
  onLoad: () => void
  onSettings: () => void
}

export function StartScreen({ canLoad, message, onNew, onLoad, onSettings }: StartProps) {
  return (
    <main className="start">
      <div className="lineup" aria-hidden="true">
        {[2, 7, 0, 14, 9].map((i, n) => (
          <Portrait key={i} defId={UNITS[i].id} star={n === 2 ? 3 : n % 2 ? 2 : 1} />
        ))}
      </div>
      <h1>Pokemon Fight Tactics</h1>
      <p>상대 7명과 겨뤄 마지막까지 살아남으세요.</p>
      {message && (
        <p className="message" role="alert">
          {message}
        </p>
      )}
      <nav>
        {canLoad && (
          <button className="btn primary" onClick={onLoad}>
            이어하기
          </button>
        )}
        <button className={canLoad ? 'btn' : 'btn primary'} onClick={onNew}>
          새 게임
        </button>
        <button className="btn" onClick={onSettings}>
          설정
        </button>
      </nav>
      <footer>
        이 게임은 비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지
        않았습니다.
      </footer>
    </main>
  )
}

export function ResultScreen({ players, onNew, onQuit }: { players: Player[]; onNew: () => void; onQuit: () => void }) {
  const rows = [...players].sort((a, b) => a.place! - b.place!)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  const mine = players.find((p) => p.human)!.place!
  return (
    <main className="start result">
      <h1 ref={title} tabIndex={-1}>
        {mine === 1 ? '우승했습니다!' : `${mine}위로 마쳤습니다`}
      </h1>
      <ol>
        {rows.map((p) => (
          <li key={p.id} data-me={p.human}>
            <b>{p.place}위</b>
            <span>{nameOf(p)}</span>
            <span>레벨 {p.level}</span>
            <span>체력 {p.hp}</span>
          </li>
        ))}
      </ol>
      <nav>
        <button className="btn primary" onClick={onNew}>
          새 게임
        </button>
        <button className="btn" onClick={onQuit}>
          처음 화면
        </button>
      </nav>
    </main>
  )
}

const QUALITY = { auto: '자동', high: '높음', low: '낮음' } as const

interface SettingsProps {
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
  onQuit?: () => void
}

export function SettingsDialog({ settings, onChange, onClose, onQuit }: SettingsProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} className="settings" onClose={onClose} aria-labelledby="settings-title">
      <header>
        <h2 id="settings-title">설정</h2>
        <button className="btn square" onClick={() => ref.current?.close()} aria-label="닫기">
          <Icon name="close" />
        </button>
      </header>
      <fieldset>
        <legend>화질</legend>
        {(Object.keys(QUALITY) as (keyof typeof QUALITY)[]).map((q) => (
          <label key={q}>
            <input
              type="radio"
              name="quality"
              checked={settings.quality === q}
              onChange={() => onChange({ ...settings, quality: q })}
            />
            {QUALITY[q]}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>전투 속도</legend>
        {([1, 2] as const).map((v) => (
          <label key={v}>
            <input
              type="radio"
              name="speed"
              checked={settings.battleSpeed === v}
              onChange={() => onChange({ ...settings, battleSpeed: v })}
            />
            {v}배
          </label>
        ))}
      </fieldset>
      {onQuit && (
        <>
          <p className="hint">나가도 이번 라운드 준비 단계부터 이어할 수 있습니다.</p>
          <button className="btn" onClick={onQuit}>
            처음 화면으로 나가기
          </button>
        </>
      )}
    </dialog>
  )
}
