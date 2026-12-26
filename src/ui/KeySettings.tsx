import { useRef, useState } from 'react'
import { DEFAULT_KEYS, KEY_ACTIONS, KEY_LABELS, type KeyAction, type Keys, bind, keyName } from './keys'

/** 단추를 누른 뒤 새 키를 누르면 바뀐다. Esc 는 바꾸기를 그만둔다. */
export function KeySettings({ keys, onChange }: { keys: Keys; onChange: (k: Keys) => void }) {
  const [waiting, setWaiting] = useState<KeyAction | null>(null)
  const [said, setSaid] = useState('')
  /** 방금 Space 를 키로 정했다. Firefox 는 Space 를 뗄 때 단추를 또 누른 것으로 친다. */
  const took = useRef(false)
  const press = (action: KeyAction, e: React.KeyboardEvent) => {
    if (waiting !== action || e.key === 'Tab') return
    // 창이 닫히거나 단추가 다시 눌리지 않게 한다.
    e.preventDefault()
    took.current = e.code === 'Space'
    if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
    if (e.key === 'Escape') return setWaiting(null)
    const made = e.ctrlKey || e.metaKey || e.altKey ? null : bind(keys, action, e.code)
    if (!made) return setSaid('글자, 숫자, 기호, Space 만 쓸 수 있습니다.')
    const other = KEY_ACTIONS.find((a) => a !== action && made[a] !== keys[a])
    onChange(made)
    setWaiting(null)
    setSaid(`${KEY_LABELS[action]}: ${keyName(made[action])}${other ? `, ${KEY_LABELS[other]}: ${keyName(made[other])} 로 서로 바꿨습니다.` : ' 로 바꿨습니다.'}`)
  }
  return (
    <fieldset className="keys">
      <legend>단축키</legend>
      <ul>
        {KEY_ACTIONS.map((a) => (
          <li key={a}>
            <span>{KEY_LABELS[a]}</span>
            <button
              aria-label={waiting === a ? `${KEY_LABELS[a]}, 새 키를 누르세요` : `${KEY_LABELS[a]}, 지금 키 ${keyName(keys[a])}, 바꾸기`}
              data-waiting={waiting === a}
              onClick={(e) => {
                // Safari 는 누른 단추에 초점을 주지 않아 키 입력이 오지 않는다.
                e.currentTarget.focus()
                setWaiting(waiting === a ? null : a)
                setSaid('')
              }}
              onKeyDown={(e) => press(a, e)}
              onKeyUp={(e) => {
                if (took.current) e.preventDefault()
                took.current = false
              }}
              onBlur={() => setWaiting((w) => (w === a ? null : w))}
            >
              {waiting === a ? '키 입력' : keyName(keys[a])}
            </button>
          </li>
        ))}
        <li>
          <button
            className="reset"
            onClick={() => {
              onChange(DEFAULT_KEYS)
              setSaid('기본 키로 되돌렸습니다.')
            }}
          >
            기본 키로
          </button>
        </li>
      </ul>
      <p role="status">{said || '바꿀 키를 누른 뒤 새 키를 누르세요.'}</p>
    </fieldset>
  )
}
