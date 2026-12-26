import type { AccountView } from '../account/account'
import { AccountSettings } from './Login'
import { TOOLS } from '../dev/tools'
import { KeySettings } from './KeySettings'
import { useEffect, useRef } from 'react'
import type { Player } from '../game/types'
import type { Settings } from '../save/save'
import { LobbyDialog } from './LobbyDialog'
import { nameOf } from './Players'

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
  user: AccountView
  saveFailed: boolean
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
  onQuit?: () => void
}

export function SettingsDialog({ user, settings, saveFailed, onChange, onClose, onQuit }: SettingsProps) {
  return (
    <LobbyDialog title="설정" onClose={onClose}>
      {user.state !== 'off' && user.state !== 'guest' && <AccountSettings view={user} playing={!!onQuit} />}
      <fieldset>
        <legend>화질</legend>
        <div>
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
        </div>
      </fieldset>
      <KeySettings keys={settings.keys} onChange={(keys) => onChange({ ...settings, keys })} />
      {TOOLS && <fieldset>
        <legend>전투 속도</legend>
        <div>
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
        </div>
      </fieldset>}
      {onQuit && (
        <>
          <p className="hint">
            {saveFailed ? '브라우저가 저장을 막아, 튕기면 이 판에 다시 접속할 수 없습니다.' : '튕기거나 창을 닫아도, 다시 접속하면 이번 라운드 준비 단계로 돌아옵니다.'}
          </p>
          <button className="give-up" onClick={() => confirm('기권하면 이 판은 끝나고 되돌릴 수 없습니다. 기권할까요?') && onQuit()}>
            기권하고 나가기
          </button>
        </>
      )}
    </LobbyDialog>
  )
}
