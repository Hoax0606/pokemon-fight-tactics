import { useEffect, useState } from 'react'
import type { AccountView } from '../account/account'
import { account } from '../account/useAccount'
import logo from './logo-wide.png'

/** 가입할 때 한 번 묻는다. 만 14세 미만은 보호자의 동의 없이 개인정보를 받을 수 없어 가입을 받지 않는다 (docs/DECISIONS.md 2027-01-02). */
const Age = () => (
  <label className="age">
    <input type="checkbox" required />
    만 14세 이상입니다
  </label>
)

/** 시작 화면. 로그인 방법을 고르고, 처음 로그인했으면 닉네임을 정한다. */
export function Login({ view, onSkip }: { view: AccountView; onSkip: () => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  /** 가입하는 중인지, 로그인하는 중인지 */
  const [join, setJoin] = useState(false)
  const turn = () => {
    setJoin(!join)
    account.open()
  }
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    await f()
    setBusy(false)
  }
  const naming = view.state === 'new'
  const title = view.state === 'loading' ? '로그인하는 중' : naming ? '닉네임 정하기' : join ? '회원가입' : '로그인'
  const error = (
    <p id="login-error" className="login-error" role="alert">
      {view.error}
    </p>
  )
  return (
    <section className="login" aria-labelledby="login-title">
      {/* 가입 칸은 길어서 로고까지 두면 720p 화면을 넘친다. */}
      {!(join && view.state === 'guest') && <img src={logo} alt="Pokemon Fight Tactics" />}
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
              {/* 아이디로 가입한 사람은 앞 화면에서 이미 체크했다. */}
              {view.google && <Age />}
              {error}
              <button className="wide main" disabled={busy}>
                이 이름으로 시작
              </button>
              <button type="button" className="wide" disabled={busy} onClick={() => run(account.cancel)}>
                가입 그만두기
              </button>
            </form>
          ) : (
            <form
              key={String(join)}
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                const text = (k: string) => String(f.get(k) ?? '')
                if (!busy) void run(() => account.enter(text('id'), text('password'), join ? text('again') : undefined))
              }}
            >
              <label>
                아이디{join && <small>영문, 숫자, 밑줄 4~16자</small>}
                <input name="id" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus required aria-describedby="login-error" />
              </label>
              <label>
                비밀번호{join && <small>8자 이상</small>}
                <input name="password" type="password" autoComplete={join ? 'new-password' : 'current-password'} required aria-describedby="login-error" />
              </label>
              {join && (
                <label>
                  비밀번호 확인
                  <input name="again" type="password" autoComplete="new-password" required aria-describedby="login-error" />
                </label>
              )}
              {join && <Age />}
              {error}
              {join && <p>비밀번호를 잊으면 찾을 수 없습니다. 가입한 뒤 프로필에서 Google을 연결해 두면 Google로 들어올 수 있습니다.</p>}
              {join ? (
                <nav>
                  <button type="button" className="wide" disabled={busy} onClick={turn}>
                    뒤로
                  </button>
                  <button className="wide main" disabled={busy}>
                    가입하기
                  </button>
                </nav>
              ) : (
                <>
                  <button className="wide main" disabled={busy}>
                    로그인
                  </button>
                  <button type="button" className="wide" disabled={busy} onClick={() => run(account.signIn)}>
                    Google로 시작
                  </button>
                  <nav>
                    <button type="button" className="wide" disabled={busy} onClick={turn}>
                      회원가입
                    </button>
                    <button type="button" className="wide" onClick={onSkip}>
                      로그인 없이 하기
                    </button>
                  </nav>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

/** 프로필 창의 계정 칸. 로비에서만 열려서 연결하러 게임을 떠나도 판을 잃지 않는다. */
export function AccountPanel({ view }: { view: AccountView }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  // 로그아웃하면 누른 단추가 없어진다. 키보드 초점을 창에 남긴다.
  useEffect(() => () => document.querySelector<HTMLElement>('.profile-dialog[open] .close')?.focus(), [])
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    setFailed(null)
    await f()
    setBusy(false)
  }
  const leave = async () => {
    if ((await account.signOut()) === 'unsent' && confirm('아직 계정에 저장하지 못한 변경이 있습니다. 그래도 로그아웃할까요?')) await account.signOut(true)
  }
  const remove = async () => {
    if (!confirm('계정을 삭제하면 닉네임, 전적, 계정에 저장한 단축키와 팀이 지워지고 되돌릴 수 없습니다. 삭제할까요?')) return
    if (!(await account.remove())) setFailed('삭제하지 못했습니다. 잠시 뒤에 다시 해 주세요.')
  }
  const link = async () => {
    if (!(await account.link())) setFailed('Google에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.')
  }
  const offline = view.state === 'offline'
  return (
    <fieldset className="account">
      <legend className="sr">계정</legend>
      <p>
        <span role="status">
          {failed ?? (offline ? `서버에 연결하지 못했습니다.${view.nickname ? ' 바꾼 내용은 연결되면 저장합니다.' : ''}` : view.unsent ? '계정에 저장하는 중' : view.google ? 'Google 연결됨' : '')}
        </span>
      </p>
      {view.state === 'in' && !view.google && (
        <p>Google을 연결해 두면 비밀번호를 잊어도 Google로 들어올 수 있습니다.</p>
      )}
      <nav>
        {view.state === 'in' && !view.google && (
          <button disabled={busy} onClick={() => run(link)}>
            Google 연결
          </button>
        )}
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
