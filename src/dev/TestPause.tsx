/**
 * 시험용 일시정지와 메모. `npm run dev` 와 자동 검사에서만 보이고 배포용 빌드에는 들어가지 않는다.
 * 지울 때: 이 폴더와 e2e/pause.mjs 를 지우고, 타입 검사가 알려 주는 곳(TopBar, Board)에서 testPause 와 TestPause 를 뺀다.
 */
import { useEffect, useState } from 'react'

export const testPause = { on: false }
const NOTES = 'pft:test-notes'

export function TestPause({ round }: { round: string }) {
  const [on, setOn] = useState(false)
  const [notes, setNotes] = useState(() => localStorage.getItem(NOTES) ?? '')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    testPause.on = on
    return () => void (testPause.on = false)
  }, [on])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' && !e.repeat && !e.metaKey && !e.ctrlKey && !document.querySelector('dialog[open]')) setOn((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const write = (text: string) => {
    setNotes(text)
    setCopied(false)
    localStorage.setItem(NOTES, text)
  }
  return (
    <div style={{ position: 'relative' }}>
      <button className="btn" aria-pressed={on} onClick={() => setOn(!on)}>
        {on ? '계속하기' : '일시정지'} <kbd>P</kbd>
      </button>
      {on && (
        <div
          // 메모에 쓴 글자가 게임 단축키로 가지 않게 한다.
          onKeyDown={(e) => e.stopPropagation()}
          style={{ position: 'absolute', zIndex: 9, top: 44, right: 0, width: 300, padding: 10, color: '#14312c', background: '#ffc93c', borderRadius: 6 }}
        >
          <textarea
            aria-label="시험 메모"
            placeholder="찾은 문제를 적으세요. 닫아도 남습니다."
            value={notes}
            onChange={(e) => write(e.target.value)}
            style={{ display: 'block', width: '100%', height: 130, marginBottom: 6, font: 'inherit' }}
          />
          <button className="btn" onClick={() => write(`${notes}${notes && !notes.endsWith('\n') ? '\n' : ''}[${round}] `)}>
            {round} 줄 추가
          </button>{' '}
          <button className="btn" onClick={() => navigator.clipboard.writeText(notes).then(() => setCopied(true), () => {})}>
            {copied ? '복사됨' : '모두 복사'}
          </button>
        </div>
      )}
    </div>
  )
}
