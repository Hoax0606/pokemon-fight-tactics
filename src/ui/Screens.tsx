import { KeySettings } from './KeySettings'
import type { Settings } from '../save/save'
import { LobbyDialog } from './LobbyDialog'

const SHORTCUTS = { on: '켬', off: '끔' } as const
const QUALITY = { auto: '자동', high: '높음', low: '낮음' } as const

/** 이름은 왼쪽, 고를 것은 오른쪽에 나란히 있는 한 줄 */
function Choice<T extends string>({ name, of, value, onPick }: { name: string; of: Record<T, string>; value: string; onPick: (v: T) => void }) {
  return (
    <div className="option" role="radiogroup" aria-label={name}>
      <h3>{name}</h3>
      <div className="segments">
        {(Object.keys(of) as T[]).map((v) => (
          <label key={v}>
            <input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} />
            {of[v]}
          </label>
        ))}
      </div>
    </div>
  )
}

interface SettingsProps {
  saveFailed: boolean
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
  onQuit?: () => void
}

function Volume({ name, value, onPick }: { name: string; value: number; onPick: (v: number) => void }) {
  return (
    <div className="option volume">
      <h3>{name}</h3>
      <input type="range" aria-label={name} aria-valuetext={value ? undefined : '끔'} min={0} max={100} step={5} value={value} onChange={(e) => onPick(e.target.valueAsNumber)} />
      <span aria-hidden="true">{value || '끔'}</span>
    </div>
  )
}

export function SettingsDialog({ settings, saveFailed, onChange, onClose, onQuit }: SettingsProps) {
  return (
    <LobbyDialog title="설정" className="options" onClose={onClose}>
      <Choice name="화질" of={QUALITY} value={settings.quality} onPick={(quality) => onChange({ ...settings, quality })} />
      <Volume name="음악" value={settings.music} onPick={(music) => onChange({ ...settings, music })} />
      <Volume name="효과음" value={settings.effects} onPick={(effects) => onChange({ ...settings, effects })} />
      <Choice name="단축키" of={SHORTCUTS} value={settings.shortcuts ? 'on' : 'off'} onPick={(v) => onChange({ ...settings, shortcuts: v === 'on' })} />
      {settings.shortcuts && <KeySettings keys={settings.keys} onChange={(keys) => onChange({ ...settings, keys })} />}
      {onQuit && (
        <div className="leave-match">
          <p>{saveFailed ? '브라우저가 저장을 막아, 튕기면 이 판에 다시 접속할 수 없습니다.' : '튕기거나 창을 닫아도, 다시 접속하면 하던 판으로 돌아옵니다.'}</p>
          <button onClick={() => confirm('기권하면 이 판은 끝나고 되돌릴 수 없습니다. 기권할까요?') && onQuit()}>기권하고 나가기</button>
        </div>
      )}
    </LobbyDialog>
  )
}
