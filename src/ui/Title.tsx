import { Suspense, lazy, useEffect, useState } from 'react'
import { Credits } from './Credits'
import { Friends } from './Friends'
import logo from './logo.png'
import { type IconName, PixelIcon } from './PixelIcon'
import { Recover } from './Recover'

// 배경을 받지 못해도 메뉴는 그대로 쓸 수 있어야 한다.
const StartTown = lazy(() => import('../board/StartTown').catch(() => ({ default: () => <></> })))

interface TitleProps {
  /** 이어할 판의 라운드. 없으면 null */
  savedRound: number | null
  message: string | null
  onNew: () => void
  onLoad: () => void
  onSettings: () => void
}

interface Mode {
  name: string
  text: string
  icon: IconName
  /** 온라인 서버가 있어야 열리는 모드 */
  locked?: boolean
}

const MODES: Mode[] = [
  { name: 'AI 대전', text: 'AI 7명과 혼자 겨룹니다.', icon: 'robot' },
  { name: '일반전', text: '다른 사람들과 등급 걱정 없이 겨룹니다.', icon: 'bolt', locked: true },
  { name: '랭크전', text: '다른 사람들과 등급을 걸고 겨룹니다.', icon: 'trophy', locked: true },
]

export function Title({ savedRound, message, onNew, onLoad, onSettings }: TitleProps) {
  const [picking, setPicking] = useState(false)
  const [returned, setReturned] = useState(false)
  const [credits, setCredits] = useState(false)
  const resume = savedRound !== null
  const back = () => {
    setPicking(false)
    setReturned(true)
  }
  return (
    // Enter 를 누르고 있으면 다음 화면의 단추까지 눌리므로 반복 입력은 버린다.
    <main className="title" onKeyDown={(e) => e.repeat && e.key === 'Enter' && e.preventDefault()}>
      <div className="town" aria-hidden="true">
        <Recover fallback={null}>
          <Suspense>
            <StartTown />
          </Suspense>
        </Recover>
      </div>
      {picking ? (
        <PickMode onStart={onNew} onBack={back} />
      ) : (
        <>
          <header className="lobby-top">
            <h1>
              <img src={logo} alt="Pokemon Fight Tactics" />
            </h1>
            <button onClick={() => setCredits(true)}>제작자</button>
            <button onClick={onSettings}>설정</button>
          </header>
          <div className="lobby">
            {message && <p role="status">{message}</p>}
            {resume && (
              <button className="resume main" onClick={onLoad} autoFocus={!returned}>
                <PixelIcon name="swords" />
                이어하기 <small>{savedRound}라운드부터</small>
              </button>
            )}
            <button className={resume ? 'play' : 'play main'} onClick={() => setPicking(true)} autoFocus={!resume || returned}>
              {!resume && <PixelIcon name="swords" />}
              플레이 {!resume && <small>게임 모드 고르기</small>}
            </button>
          </div>
          <Friends />
        </>
      )}
      {credits && <Credits onClose={() => setCredits(false)} />}
      <footer>
        이 게임은 비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지
        않았습니다.
      </footer>
    </main>
  )
}

function PickMode({ onStart, onBack }: { onStart: () => void; onBack: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onBack()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onBack])
  return (
    <section className="pick" aria-labelledby="pick-title">
      <header>
        <button onClick={onBack}>뒤로</button>
        <h1 id="pick-title">게임 선택</h1>
      </header>
      <ul>
        {MODES.map((m) => (
          <li key={m.name}>
            <button disabled={m.locked} onClick={onStart} autoFocus={!m.locked}>
              <PixelIcon name={m.icon} />
              <b>{m.name}</b>
              <span>{m.text}</span>
              <strong>{m.locked ? '개발 중' : '시작'}</strong>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
