import { useState } from 'react'
import type { AccountView } from '../account/account'
import { account } from '../account/useAccount'
import logo from './logo-wide.png'

/** 시작 화면. 로그인 방법을 고르고, 처음 로그인했으면 닉네임을 정한다. */
export function Login({ view, onSkip }: { view: AccountView; onSkip: () => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    await f()
    setBusy(false)
  }
  const naming = view.state === 'new'
  const title = view.state === 'loading' ? '로그인하는 중' : naming ? '닉네임 정하기' : '시작하기'
  const error = (
    <p id="login-error" className="login-error" role="alert">
      {view.error}
    </p>
  )
  return (
    <section className="login" aria-labelledby="login-title">
      <img src={logo} alt="Pokemon Fight Tactics" />
      <div className="px">
        <div className="px2">
          <header>
            <h1 id="login-title">{title}</h1>
          </header>
          {view.state === 'loading' ? (
            <p role="status">계정을 불러오고 있습니다.</p>
          ) : naming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!busy) void run(() => account.create(name))
              }}
            >
              <label htmlFor="nickname">다른 사람에게 보일 이름입니다. 한글, 영문, 숫자 2~12자이고 나중에 바꿀 수 없습니다.</label>
              <input
                id="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                autoFocus
                aria-invalid={!!view.error}
                aria-describedby="login-error"
              />
              {error}
              <button className="wide main" disabled={busy}>
                이 이름으로 시작
              </button>
              <button type="button" className="wide" disabled={busy} onClick={() => run(() => account.signOut(true))}>
                로그아웃
              </button>
            </form>
          ) : (
            <div>
              {error}
              <button className="wide main" disabled={busy} onClick={() => run(() => account.signIn('google'))}>
                Google로 시작
              </button>
              <button className="wide main" disabled={busy} onClick={() => run(() => account.signIn('discord'))}>
                Discord로 시작
              </button>
              <button className="wide" onClick={onSkip}>
                로그인 없이 하기
              </button>
              <p>로그인하면 단축키와 짜 둔 팀을 어느 컴퓨터에서나 그대로 씁니다. 로그인하지 않아도 AI 대전을 할 수 있습니다.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** 설정 창의 계정 칸 */
export function AccountSettings({ view }: { view: AccountView }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    setFailed(false)
    await f()
    setBusy(false)
  }
  const leave = async () => {
    if ((await account.signOut()) === 'unsent' && confirm('아직 계정에 저장하지 못한 변경이 있습니다. 그래도 로그아웃할까요?')) await account.signOut(true)
  }
  const remove = async () => {
    if (!confirm('계정을 삭제하면 닉네임, 계정에 저장한 단축키와 팀이 지워지고 되돌릴 수 없습니다. 삭제할까요?')) return
    if (!(await account.remove())) setFailed(true)
  }
  const offline = view.state === 'offline'
  return (
    <fieldset className="account">
      <legend>계정</legend>
      <p>
        <b>{view.nickname ?? '닉네임 없음'}</b>
        <span role="status">
          {failed ? '삭제하지 못했습니다. 잠시 뒤에 다시 해 주세요.' : offline ? `서버에 연결하지 못했습니다.${view.nickname ? ' 바꾼 내용은 연결되면 저장합니다.' : ''}` : view.unsent ? '계정에 저장하는 중' : ''}
        </span>
      </p>
      <nav>
        {offline && (
          <button disabled={busy} onClick={() => run(account.retry)}>
            다시 연결
          </button>
        )}
        <button disabled={busy} onClick={() => run(leave)}>
          로그아웃
        </button>
        {!offline && (
          <button disabled={busy} onClick={() => run(remove)}>
            계정 삭제
          </button>
        )}
      </nav>
    </fieldset>
  )
}
