import { type ReactNode, Suspense, lazy, useEffect, useState } from 'react'
import { Credits } from './Credits'
import type { AccountView } from '../account/account'
import type { TrainerId } from '../data/trainers'
import { account } from '../account/useAccount'
import { Friends } from './Friends'
import { LobbyIcon, type LobbyIconName } from './LobbyIcon'
import { Login } from './Login'
import logo from './logo-wide.png'
import { Locker } from './Locker'
import { Market, marketHead } from './Market'
import { Pass, SEASON_PASS, PassCard, PassHead } from './Pass'
import { PickTrainer, Profile } from './Profile'
import { Recover } from './Recover'
import { Room } from './Room'
import type { Plans } from '../save/save'
import { type Wear, worn } from '../save/shop'

// 배경을 받지 못해도 메뉴는 그대로 쓸 수 있어야 한다.
const StartTown = lazy(() => import('../board/StartTown').catch(() => ({ default: () => <></> })))

interface TitleProps {
  user: AccountView
  /** 아직 고르지 않았으면 null */
  trainer: TrainerId | null
  onTrainer: (id: TrainerId) => void
  /** 상점에서 산 것 가운데 쓰는 것 */
  wear: Wear
  onWear: (w: Wear) => void
  message: string | null
  /** 판을 마치고 로비로 돌아왔다. */
  inRoom: boolean
  plans: Plans
  plan: (p: Plans) => void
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

export function Title({ user, trainer, onTrainer, wear, onWear, message, inRoom, plans, plan, onNew, onSettings }: TitleProps) {
  const [page, setPage] = useState<'pick' | 'room' | 'pass' | 'passShop' | 'shop' | null>(inRoom ? 'room' : null)
  // 메인 화면으로 돌아오면 들어갈 때 누른 단추에 초점을 돌려준다.
  const [last, setLast] = useState<'pick' | 'pass' | 'shop' | null>(inRoom ? 'pick' : null)
  const [credits, setCredits] = useState(false)
  const [locker, setLocker] = useState(false)
  const go = (to: 'pick' | 'pass' | 'shop') => {
    setPage(to)
    setLast(to)
  }
  const back = () => setPage(null)
  /** 게임 로비의 꾸미기에서 상점에 갔으면 게임 로비로 돌아온다. */
  const [fromRoom, setFromRoom] = useState(false)
  const now = worn(user.shop, wear, trainer)
  const notice = message ?? (user.state === 'in' ? user.error : null)
  const login = user.state === 'new' || user.ask
  // 계정을 아직 읽지 못했으면 이미 골랐는지 모르므로 묻지 않는다.
  const pick = trainer === null && user.state !== 'loading' && user.state !== 'offline'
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
        ) : pick ? (
          <PickTrainer onPick={onTrainer} />
        ) : page === 'pick' ? (
          <Page title="게임 선택" onBack={back}>
            <PickMode onPick={() => setPage('room')} />
          </Page>
        ) : page === 'room' ? (
          <Page key="room" title="AI 대전 로비" onBack={() => go('pick')}>
            <Room user={user} trainer={now.trainer} plans={plans} plan={plan} onStart={onNew} onLocker={() => setLocker(true)} onClose={back} />
          </Page>
        ) : page === 'pass' ? (
          <Page key="pass" title={SEASON_PASS} action={<PassHead user={user} onShop={() => setPage('passShop')} />} onBack={back} autoFocus>
            <Pass pass={user.pass} />
          </Page>
        ) : page === 'passShop' ? (
          <Page key="passShop" {...marketHead(user, 'scale')} onBack={() => setPage('pass')} autoFocus>
            <Market user={user} coin="scale" first={trainer} wear={wear} onWear={onWear} />
          </Page>
        ) : page === 'shop' ? (
          <Page key="shop" {...marketHead(user, 'dust')} onBack={() => setPage(fromRoom ? 'room' : null)} autoFocus>
            <Market user={user} coin="dust" first={trainer} wear={wear} onWear={onWear} />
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
              {user.state === 'guest' && (
                <button className="tag" onClick={account.open}>
                  <span>
                    <b>로그인</b>
                  </span>
                </button>
              )}
              <button className="tag" onClick={() => setLocker(true)}>
                <span>
                  <b>꾸미기</b>
                </span>
              </button>
              <button className="tag" onClick={() => (setFromRoom(false), go('shop'))} autoFocus={last === 'shop'}>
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
            <Profile user={user} now={now} />
            <Friends />
            <PassCard pass={user.pass} onOpen={() => go('pass')} autoFocus={last === 'pass'} />
            {notice && <p role="status">{notice}</p>}
          </div>
        )}
        <footer>
          이 게임은 비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지
          않았습니다.
        </footer>
      </div>
      {locker && (
        <Locker
          user={user}
          first={trainer}
          wear={wear}
          onWear={onWear}
          onShop={() => {
            setLocker(false)
            setFromRoom(page === 'room')
            go('shop')
          }}
          onClose={() => setLocker(false)}
        />
      )}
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
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onBack()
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

function PickMode({ onPick }: { onPick: () => void }) {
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
                <button className="start-match" onClick={onPick} autoFocus aria-label={`${m.name} 선택`}>
                  선택
                </button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
