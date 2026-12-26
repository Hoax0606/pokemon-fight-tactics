import { type ReactNode, Suspense, lazy, useEffect, useState } from 'react'
import { Credits } from './Credits'
import type { AccountView } from '../account/account'
import { account } from '../account/useAccount'
import { Friends } from './Friends'
import { LobbyIcon, type LobbyIconName } from './LobbyIcon'
import { Login } from './Login'
import logo from './logo-wide.png'
import { Pass, PassCard, passHead } from './Pass'
import { Recover } from './Recover'

// 배경을 받지 못해도 메뉴는 그대로 쓸 수 있어야 한다.
const StartTown = lazy(() => import('../board/StartTown').catch(() => ({ default: () => <></> })))

interface TitleProps {
  user: AccountView
  message: string | null
  onNew: () => void
  onSettings: () => void
}

interface Mode {
  name: string
  text: string
  icon: LobbyIconName
  /** 온라인 서버가 있어야 열리는 모드 */
  locked?: boolean
}

const MODES: Mode[] = [
  { name: 'AI 대전', text: 'AI 7명과 혼자 겨룹니다.', icon: 'robot' },
  { name: '일반전', text: '다른 사람들과 등급 걱정 없이 겨룹니다.', icon: 'bolt', locked: true },
  { name: '랭크전', text: '다른 사람들과 등급을 걸고 겨룹니다.', icon: 'trophy', locked: true },
]

export function Title({ user, message, onNew, onSettings }: TitleProps) {
  const [page, setPage] = useState<'pick' | 'pass' | 'login' | null>(null)
  // 로비로 돌아오면 들어갈 때 누른 단추에 초점을 돌려준다.
  const [last, setLast] = useState<'pick' | 'pass' | null>(null)
  const [credits, setCredits] = useState(false)
  const go = (to: 'pick' | 'pass') => {
    setPage(to)
    setLast(to)
  }
  const back = () => setPage(null)
  const login = user.state === 'new' || user.ask || (page === 'login' && user.state === 'guest')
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
      <div className="hud">
        {login ? (
          <Login
            view={user}
            onSkip={() => {
              account.skip()
              back()
            }}
          />
        ) : page === 'pick' ? (
          <Page title="게임 선택" onBack={back}>
            <PickMode onStart={onNew} />
          </Page>
        ) : page === 'pass' ? (
          <Page {...passHead} onBack={back} autoFocus>
            <Pass />
          </Page>
        ) : (
          <div className="lobby">
            <h1>
              <img src={logo} alt="Pokemon Fight Tactics" />
              <i style={{ maskImage: `url("${logo}")` }} aria-hidden="true" />
            </h1>
            <button className="play" onClick={() => go('pick')} autoFocus={last === 'pick'}>
              <span>
                <span>
                  <span>플레이</span>
                </span>
              </span>
            </button>
            <nav aria-label="메뉴">
              {user.state !== 'off' && (
                <button className="tag user" onClick={user.state === 'guest' ? () => setPage('login') : onSettings}>
                  <span>
                    <b>{user.state === 'guest' ? '로그인' : (user.nickname ?? (user.state === 'loading' ? '연결 중' : '연결 안 됨'))}</b>
                  </span>
                </button>
              )}
              <button className="tag" disabled aria-label="상점 (준비 중)" title="준비 중">
                <span>
                  <b>상점</b>
                </span>
              </button>
              <button className="tag" onClick={() => setCredits(true)}>
                <span>
                  <b>제작자</b>
                </span>
              </button>
              <button className="tag" onClick={onSettings}>
                <span>
                  <b>설정</b>
                </span>
              </button>
            </nav>
            <Friends />
            <PassCard onOpen={() => go('pass')} autoFocus={last === 'pass'} />
            {message && <p role="status">{message}</p>}
          </div>
        )}
        <footer>
          이 게임은 비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지
          않았습니다.
        </footer>
      </div>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </main>
  )
}

interface PageProps {
  title: string
  note?: string
  action?: ReactNode
  onBack: () => void
  /** 화면에 누를 것이 없으면 뒤로 단추에 초점을 준다 */
  autoFocus?: boolean
  children: ReactNode
}

/** 로비에서 들어가는 화면. 마을을 어둡게 깔고, Esc 로 돌아간다. */
function Page({ title, note, action, onBack, autoFocus, children }: PageProps) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onBack()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onBack])
  return (
    <section className="page" aria-labelledby="page-title">
      <header>
        <button className="tag" onClick={onBack} autoFocus={autoFocus}>
          <span>
            <b>뒤로</b>
          </span>
        </button>
        <h1 id="page-title">{title}</h1>
        {note && <span>{note}</span>}
        {action}
      </header>
      <div>{children}</div>
    </section>
  )
}

function PickMode({ onStart }: { onStart: () => void }) {
  return (
    <ul className="modes">
      {MODES.map((m) => (
        <li key={m.name} data-locked={m.locked}>
          <div className="px">
            <div className="px2">
              <h2>{m.name}</h2>
              <div>
                <LobbyIcon name={m.icon} width={80} />
              </div>
              <p>{m.text}</p>
              {m.locked ? (
                <button className="soon px2" disabled aria-label={`${m.name} 개발 중`}>
                  개발 중
                </button>
              ) : (
                <button className="start-match" onClick={onStart} autoFocus aria-label={`${m.name} 시작`}>
                  시작
                </button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
