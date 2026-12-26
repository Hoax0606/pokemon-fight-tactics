import { type Plans, checkPlans } from '../save/save'
import { type Keys, loadKeys } from '../ui/keys'

/** 계정에 묶는 값. 화질은 컴퓨터마다 달라 브라우저에만 둔다. */
export interface Saved {
  keys: Keys
  plans: Plans
}
export type Provider = 'google' | 'discord'

/** 로그인 서버가 하는 일. 닿지 못하면 모두 예외를 던진다. */
export interface Api {
  /** 로그인한 계정 번호. 로그인하지 않았거나 만료됐으면 null */
  session(): Promise<string | null>
  /** 서버가 살아 있지 않으면 예외. 게임을 떠나 오류 화면에 갇히지 않게 먼저 묻는다. */
  alive(): Promise<void>
  /** 로그인 창으로 떠난다. */
  signIn(by: Provider): Promise<void>
  signOut(): Promise<void>
  load(uid: string): Promise<{ nickname: string; data: unknown } | null>
  /** taken 은 남이 쓰는 이름, exists 는 이 계정이 이미 이름을 정한 것, gone 은 다른 곳에서 지운 계정 */
  create(uid: string, nickname: string, data: Saved): Promise<'ok' | 'taken' | 'exists' | 'gone'>
  /** gone 은 고칠 줄이 없는 것. 다른 곳에서 계정을 지웠거나 다른 탭이 계정을 바꿨다. */
  save(uid: string, data: Saved): Promise<'ok' | 'gone'>
  remove(): Promise<void>
}

export interface AccountView {
  /** new 는 로그인했지만 닉네임이 없는 상태, offline 은 로그인했지만 서버에 닿지 못한 상태 */
  state: 'off' | 'guest' | 'loading' | 'offline' | 'new' | 'in'
  nickname: string | null
  /** 아직 계정에 보내지 못한 변경이 있다. */
  unsent: boolean
  error: string | null
  /** 시작 화면을 보여야 한다. */
  ask: boolean
}

interface Options {
  enabled: boolean
  /** 이 브라우저에 로그인한 흔적이 있다. */
  session: boolean
  /** 로그인 창에서 막 돌아왔다. */
  returning: boolean
  api: () => Promise<Api>
  store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  local: { read: () => Saved; write: (s: Saved) => void }
  reload: () => void
}

/** Supabase 가 로그인 정보를 두는 이름 */
export const SESSION = 'pft:session'
const [CACHE, GUEST] = ['pft:account', 'pft:guest']
/** 서버를 기다리는 한도와, 바꾼 뒤 보내기까지 기다리는 시간(ms) */
const [GIVE_UP, SETTLE] = [5000, 1000]
const LOST = '서버에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.'

/** 쓸 수 없는 이름이면 null. 데이터베이스의 규칙과 맞춘다 (supabase/schema.sql). */
export function cleanNickname(raw: string): string | null {
  const name = raw.normalize('NFC').trim()
  return /^[가-힣A-Za-z0-9]{2,12}$/.test(name) ? name : null
}

export type Account = ReturnType<typeof createAccount>

export function createAccount({ enabled, session, returning, api, store, local, reload }: Options) {
  const quiet = <T>(f: () => T): T | null => {
    try {
      return f()
    } catch {
      return null // 브라우저가 저장을 막아도 게임은 된다.
    }
  }
  type Cache = { uid: string; nickname: string; unsent: boolean }
  const cache = () => quiet(() => JSON.parse(store.getItem(CACHE) ?? 'null') as Cache | null)
  const remember = (c: Cache | null) => void quiet(() => (c ? store.setItem(CACHE, JSON.stringify(c)) : store.removeItem(CACHE)))

  const waiting = enabled && (session || returning)
  let view: AccountView = {
    state: !enabled ? 'off' : waiting ? 'loading' : 'guest',
    nickname: waiting ? (cache()?.nickname ?? null) : null,
    unsent: waiting && !!cache()?.unsent,
    error: null,
    ask: enabled && (returning || (!session && quiet(() => store.getItem(GUEST)) !== '1')),
  }
  const listeners = new Set<() => void>()
  const set = (next: Partial<AccountView>) => {
    view = { ...view, ...next }
    listeners.forEach((f) => f())
  }

  let uid: string | null = null
  /** 이 탭의 변경이 속한 계정. 서버에 닿기 전에도 안다. */
  let owner = waiting ? (cache()?.uid ?? null) : null
  /** 로그인, 로그아웃마다 올린다. 그 전에 보낸 요청의 늦은 답을 버린다. */
  let turn = 0
  /** 바꿀 때마다 올리는 번호와, 그 가운데 보낸 데까지 */
  let version = 0
  let done = 0
  /** gone 을 받고 이미 다시 읽어 본 번호 */
  let checked = -1
  let timer: ReturnType<typeof setTimeout> | undefined
  let sending: Promise<unknown> = Promise.resolve()

  const mark = (unsent: boolean) => {
    if (uid && view.nickname) remember({ uid, nickname: view.nickname, unsent })
    set({ unsent })
  }

  const send = () => {
    clearTimeout(timer)
    const mine = turn
    const run = async () => {
      if (mine !== turn || !uid || view.state !== 'in' || !view.unsent) return
      const sent = version
      try {
        const r = await (await api()).save(uid, local.read())
        if (mine !== turn) return
        if (r === 'gone') {
          if (checked !== sent) void read(false)
          checked = sent
          return
        }
        done = sent
        if (sent === version) mark(false)
      } catch {
        // unsent 가 남아 다음에 바꾸거나 켤 때, 인터넷이 돌아올 때 다시 보낸다. 만료된 것이면 다시 로그인해야 한다.
        const who = await api().then((a) => a.session()).catch(() => undefined)
        if (mine === turn && who === null) leave(null, false)
      }
    }
    // 먼저 보낸 것이 나중 것을 덮지 않게 차례로 보낸다.
    return (sending = sending.then(run))
  }

  /** 손님이 된다. 못 보낸 변경의 표시는 남겨, 같은 계정으로 다시 로그인하면 보낸다. */
  const leave = (error: string | null, ask: boolean) => {
    turn++
    uid = null
    owner = null
    done = version
    clearTimeout(timer)
    set({ state: 'guest', nickname: null, unsent: false, error, ask })
  }

  /** 서버나 로그인용 파일에 닿지 못해도 이 브라우저에는 아무것도 남기지 않는다. */
  const forget = () => {
    remember(null)
    quiet(() => store.removeItem(SESSION))
  }

  async function read(back: boolean) {
    const mine = ++turn
    set({ state: 'loading', error: null })
    const late = setTimeout(() => mine === turn && view.state === 'loading' && set({ state: 'offline', ask: false }), GIVE_UP)
    try {
      const server = await api()
      const who = await server.session()
      if (mine !== turn) return
      if (!who) return leave(back ? '로그인하지 못했습니다. 다시 해 주세요.' : null, back)
      const row = await server.load(who)
      if (mine !== turn) return
      if (owner !== who) done = version
      uid = owner = who
      if (!row) return set({ state: 'new', nickname: null })
      const old = cache()
      // 이 브라우저에서 처음 여는 계정이면, 여기 있던 값은 이 계정의 것이 아니다.
      const mineWins = old?.uid === who && (old.unsent || done !== version)
      set({ state: 'in', nickname: row.nickname, ask: false })
      if (!mineWins) {
        done = version
        const data = row.data as Partial<Saved> | null
        local.write({ keys: loadKeys(data?.keys), plans: checkPlans(data?.plans) })
      }
      mark(mineWins)
      if (mineWins) void send()
    } catch {
      if (mine === turn) set({ state: 'offline', ask: false })
    } finally {
      clearTimeout(late)
    }
  }

  /** 보내지 못한 변경이 있으면 로그아웃하지 않고 알린다. force 면 버리고 나간다. */
  async function signOut(force = false, ask = false): Promise<'ok' | 'unsent'> {
    if (!force) {
      const mine = turn
      await send()
      // 보내다가 만료된 것을 알았으면 이미 손님이다. 못 보낸 표시를 지우지 않는다.
      if (mine !== turn && !uid) return 'ok'
      if (view.unsent) return 'unsent'
    }
    // 다 지우기 전에 다시 로그인하면 새 로그인 정보까지 지워진다.
    await api().then((a) => a.signOut()).catch(() => {})
    forget()
    leave(null, ask)
    if (!ask) quiet(() => store.setItem(GUEST, '1'))
    return 'ok'
  }

  return {
    view: () => view,
    subscribe(f: () => void) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    start: async () => {
      if (waiting) await read(returning)
    },
    async retry() {
      // 로그인하고 돌아오다 끊겼으면 주소에 남은 값으로 처음부터 다시 해야 한다.
      if (returning && !uid) return api().then((a) => a.alive()).then(reload).catch(() => {})
      await read(false)
    },
    /** 다른 탭에서 로그인한 계정이 바뀌었다. */
    sessionChanged(who: string | null) {
      if (owner && who !== owner) void read(false)
    },
    /** 로그인 없이 하기 */
    skip() {
      turn++
      quiet(() => store.setItem(GUEST, '1'))
      set({ ask: false, error: null })
    },
    async signIn(by: Provider) {
      const mine = ++turn
      set({ error: null })
      try {
        const server = await api()
        await server.alive()
        if (mine === turn) await server.signIn(by)
      } catch {
        if (mine === turn) set({ error: LOST })
      }
    },
    async create(raw: string) {
      const nickname = cleanNickname(raw)
      if (!nickname) return set({ error: '닉네임은 한글, 영문, 숫자 2~12자로 정해 주세요.' })
      if (!uid) return
      const mine = turn
      set({ error: null })
      try {
        const r = await (await api()).create(uid, nickname, local.read())
        if (mine !== turn) return
        if (r === 'gone') return void (await signOut(true, true))
        if (r === 'exists') return void read(false)
        if (r === 'taken') return set({ error: '이미 다른 사람이 쓰는 닉네임입니다.' })
        set({ state: 'in', nickname, ask: false })
        mark(false)
      } catch {
        if (mine === turn) set({ error: LOST })
      }
    },
    /** 단축키나 팀을 브라우저에 저장한 뒤 부른다. */
    changed() {
      if (view.state === 'off' || view.state === 'guest' || view.state === 'new') return
      version++
      const old = cache()
      if (view.state !== 'in') {
        if (old && old.uid === owner) remember({ ...old, unsent: true })
        return set({ unsent: true })
      }
      mark(true)
      clearTimeout(timer)
      timer = setTimeout(() => void send(), SETTLE)
    },
    /** 인터넷이 돌아왔다. */
    online() {
      if (view.state === 'offline') void read(false)
      else void send()
    },
    signOut,
    async remove(): Promise<boolean> {
      try {
        const server = await api()
        await server.remove()
        await server.signOut().catch(() => {})
        forget()
        leave(null, true)
        return true
      } catch {
        return false
      }
    },
  }
}
