import { type TrainerId, checkTrainer } from '../data/trainers'
import { type Career, type Done, addGames, checkCareer, checkDone } from '../save/career'
import { type Gain, type Pass, addPass, checkPass, gainOf } from '../save/pass'
import { type Plans, checkPlans } from '../save/save'
import { type Keys, loadKeys } from '../ui/keys'

/** 계정에 묶는 값. 화질은 컴퓨터마다 달라 브라우저에만 둔다. */
export interface Saved {
  keys: Keys
  plans: Plans
  /** 가입할 때 한 번 고른다. 아직이면 null */
  trainer: TrainerId | null
}
/** 계정에 저장하는 전부 */
export interface Data extends Saved {
  career: Career
  pass: Pass
}
/** 아이디로 들어가려 한 결과. wrong 은 아이디나 비밀번호가 틀림, weak 는 서버가 약하다고 본 비밀번호, busy 는 너무 자주 시도함 */
export type Entered = 'ok' | 'taken' | 'wrong' | 'weak' | 'busy'

/** 로그인 서버가 하는 일. 닿지 못하면 모두 예외를 던진다. */
export interface Api {
  /** 로그인한 계정 번호. 로그인하지 않았거나 만료됐으면 null */
  session(): Promise<string | null>
  /** 서버가 살아 있지 않으면 예외. 게임을 떠나 오류 화면에 갇히지 않게 먼저 묻는다. */
  alive(): Promise<void>
  /** Google 로그인 창으로 떠난다. */
  signIn(): Promise<void>
  /** 아이디로 들어간다. join 이면 가입한다. */
  enter(id: string, password: string, join: boolean): Promise<Entered>
  /** 지금 계정에 Google을 연결하러 떠난다. */
  link(): Promise<void>
  /** 지금 계정에 Google이 연결돼 있나 */
  google(): Promise<boolean>
  signOut(): Promise<void>
  load(uid: string): Promise<{ nickname: string; data: unknown } | null>
  /** taken 은 남이 쓰는 이름, exists 는 이 계정이 이미 이름을 정한 것, gone 은 다른 곳에서 지운 계정 */
  create(uid: string, nickname: string, data: Data): Promise<'ok' | 'taken' | 'exists' | 'gone'>
  /** gone 은 고칠 줄이 없는 것. 다른 곳에서 계정을 지웠거나 다른 탭이 계정을 바꿨다. */
  save(uid: string, data: Data): Promise<'ok' | 'gone'>
  remove(): Promise<void>
}

export interface AccountView {
  /** new 는 로그인했지만 닉네임이 없는 상태, offline 은 로그인했지만 서버에 닿지 못한 상태 */
  state: 'off' | 'guest' | 'loading' | 'offline' | 'new' | 'in'
  nickname: string | null
  /** 아직 계정에 보내지 못한 변경이 있다. */
  unsent: boolean
  error: string | null
  /** Google이 연결돼 있다. */
  google: boolean
  /** 시작 화면을 보여야 한다. */
  ask: boolean
  /** 아직 보내지 못한 판까지 더한 전적과 시즌 패스 */
  career: Career
  pass: Pass
}

interface Options {
  enabled: boolean
  /** 이 브라우저에 로그인한 흔적이 있다. */
  session: boolean
  /** 로그인 창에서 막 돌아왔다. */
  returning: boolean
  /** 돌아왔지만 실패했으면 그 이유의 이름 */
  failed: string | null
  api: () => Promise<Api>
  store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  local: { read: () => Saved; write: (s: Saved) => void }
  reload: () => void
}

/** Supabase 가 로그인 정보를 두는 이름 */
export const SESSION = 'pft:session'
const [CACHE, GUEST, CAREER, PASS] = ['pft:account', 'pft:guest', 'pft:career', 'pft:pass']
/** 서버를 기다리는 한도와, 바꾼 뒤 보내기까지 기다리는 시간(ms) */
const [GIVE_UP, SETTLE] = [5000, 1000]
const LOST = '서버에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.'

/** 쓸 수 없는 이름이면 null. 데이터베이스의 규칙과 맞춘다 (supabase/schema.sql). */
export function cleanNickname(raw: string): string | null {
  const name = raw.normalize('NFC').trim()
  return /^[가-힣A-Za-z0-9]{2,12}$/.test(name) ? name : null
}

/** 쓸 수 없는 아이디면 null. 데이터베이스의 규칙과 맞춘다 (supabase/password.sql). */
export function cleanId(raw: string): string | null {
  const id = raw.trim().toLowerCase()
  return /^[a-z0-9_]{4,16}$/.test(id) ? id : null
}

const REFUSED: Record<Exclude<Entered, 'ok'>, string> = {
  taken: '이미 있는 아이디입니다. 내 아이디라면 로그인해 주세요.',
  wrong: '아이디나 비밀번호가 맞지 않습니다.',
  weak: '너무 쉬운 비밀번호입니다. 다른 비밀번호로 정해 주세요.',
  busy: '너무 여러 번 시도했습니다. 잠시 뒤에 다시 해 주세요.',
}

/** 전적과 패스는 늘 함께 저장하므로, 전적에 이미 있는 판은 패스에도 들어 있다. 답을 못 받고 다시 보낼 때 두 번 더하지 않는다. */
const addDone = ({ career, pass }: Kept, games: Done[]): Kept => ({
  career: addGames(career, games),
  pass: addPass(pass, games.filter((g) => !career.recent.some((old) => old.at === g.at)), Date.now()),
})
type Kept = Pick<Data, 'career' | 'pass'>

export type Account = ReturnType<typeof createAccount>

export function createAccount({ enabled, session, returning, failed, api, store, local, reload }: Options) {
  const quiet = <T>(f: () => T): T | null => {
    try {
      return f()
    } catch {
      return null // 브라우저가 저장을 막아도 게임은 된다.
    }
  }
  /** unsent 는 못 보낸 단축키나 팀이 있다는 표시, games 는 못 보낸 판 */
  type Cache = { uid: string; nickname: string | null; unsent: boolean; career?: unknown; pass?: unknown; games?: unknown }
  const cache = () => quiet(() => JSON.parse(store.getItem(CACHE) ?? 'null') as Cache | null)
  const remember = (c: Cache | null) => void quiet(() => (c ? store.setItem(CACHE, JSON.stringify(c)) : store.removeItem(CACHE)))

  /** 로그인하지 않고 한 판. 계정의 것과 섞이지 않게 따로 둔다. */
  const guestKept = (): Kept => ({
    career: checkCareer(quiet(() => JSON.parse(store.getItem(CAREER) ?? 'null'))),
    pass: checkPass(quiet(() => JSON.parse(store.getItem(PASS) ?? 'null'))),
  })
  const dropGuest = () => [CAREER, PASS].forEach((key) => quiet(() => store.removeItem(key)))

  const waiting = enabled && (session || returning)
  const keptIn = (raw: unknown): Kept => {
    const data = raw as Partial<Data> | null | undefined
    return { career: checkCareer(data?.career), pass: checkPass(data?.pass) }
  }
  /** 서버에 있는 전적과 패스, 그리고 아직 보내지 못한 판 */
  let kept = waiting ? keptIn(cache()) : guestKept()
  let games: Done[] = waiting ? checkDone(cache()?.games) : []
  /** 보내지 못한 단축키나 팀이 있다. */
  let dirty = waiting && !!cache()?.unsent
  let view: AccountView = {
    state: !enabled ? 'off' : waiting ? 'loading' : 'guest',
    nickname: waiting ? (cache()?.nickname ?? null) : null,
    unsent: dirty || games.length > 0,
    error: null,
    google: false,
    ask: enabled && (returning || (!session && quiet(() => store.getItem(GUEST)) !== '1')),
    ...addDone(kept, games),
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
  /** 바꾸거나 판을 마칠 때마다 올리는 번호 */
  let version = 0
  /** gone 을 받고 이미 다시 읽어 본 번호 */
  let checked = -1
  let timer: ReturnType<typeof setTimeout> | undefined
  let sending: Promise<unknown> = Promise.resolve()

  /** 이 탭이 보낸 판. 전적의 목록은 짧아서, 밀려난 판은 거기서 찾을 수 없다. */
  const told = new Set<number>()
  /** 다른 탭이 남긴, 같은 계정의 못 보낸 판을 넘겨받는다. 이미 보낸 판은 빼놓는다. */
  const adopt = () => {
    const old = cache()
    if (old?.uid !== owner) return
    games = [...games, ...checkDone(old?.games).filter((g) => !told.has(g.at) && ![...games, ...kept.career.recent].some((x) => x.at === g.at))]
  }

  /** 바뀐 것을 브라우저에 남기고 화면에 알린다. settled 는 단축키와 팀을 방금 보냈다는 뜻이다. 아니면 다른 탭이 남긴 못 보낸 표시를 지우지 않는다. */
  const keep = (settled = false) => {
    adopt()
    // 끊긴 동안 다른 탭에서 다른 계정으로 들어갔으면 그 계정의 것을 덮지 않는다. 처음 로그인하다 끊겼으면 아직 아무것도 없다.
    const old = cache()
    if (owner && (view.state === 'in' || old?.uid === owner || (!old && !view.nickname))) remember({ uid: owner, nickname: view.nickname, unsent: dirty || (!settled && old?.uid === owner && !!old.unsent), ...kept, games })
    set({ unsent: dirty || games.length > 0, ...addDone(kept, games) })
  }

  const savedIn = (raw: unknown): Saved => {
    const data = raw as Partial<Saved> | null | undefined
    return { keys: loadKeys(data?.keys), plans: checkPlans(data?.plans), trainer: checkTrainer(data?.trainer) }
  }

  /** 트레이너는 한 번만 고른다. 계정에 있으면 이 브라우저의 것보다 먼저다. */
  const keepTrainer = (data: unknown) => {
    const { trainer } = savedIn(data)
    if (trainer && trainer !== local.read().trainer) local.write({ ...local.read(), trainer })
  }

  const send = () => {
    clearTimeout(timer)
    const mine = turn
    const run = async () => {
      if (mine !== turn || !uid || view.state !== 'in' || !view.unsent) return
      try {
        const server = await api()
        // 다른 컴퓨터에서 그사이 한 판과 고른 트레이너, 바꾼 단축키를 덮지 않게 먼저 읽는다.
        const row = await server.load(uid)
        if (mine !== turn) return
        if (row) keepTrainer(row.data)
        const [sent, going] = [version, games]
        const now = local.read()
        const whole = dirty
        const data: Data = {
          ...(whole ? now : { ...savedIn(row?.data), trainer: now.trainer }),
          ...addDone(keptIn(row?.data), going),
        }
        const r = row ? await server.save(uid, data) : 'gone'
        if (mine !== turn) return
        if (r === 'gone') {
          if (checked !== sent) void read(false)
          checked = sent
          return
        }
        kept = { career: data.career, pass: data.pass }
        for (const g of going) told.add(g.at)
        games = games.filter((g) => !going.includes(g))
        if (sent === version) dirty = false
        keep(whole && !dirty)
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
    dirty = false
    kept = guestKept()
    games = []
    clearTimeout(timer)
    set({ state: 'guest', nickname: null, unsent: false, google: false, error, ask, ...kept })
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
      // 계정을 읽다가 끊겨도 그사이 마친 판은 이 계정의 것이다.
      owner ??= who
      const [row, google] = await Promise.all([server.load(who), server.google()])
      if (mine !== turn) return
      const old = cache()
      const known = old?.uid === who ? old : null
      // 이 브라우저에서 처음 여는 계정이면, 여기 있던 값은 이 계정의 것이 아니다.
      dirty = (owner === who && !!view.nickname && dirty) || !!known?.unsent
      // 누구인지 알기 전에 마친 판은 지금 들어온 사람의 것이다.
      const played = owner && owner !== who ? [] : games
      games = [...played, ...checkDone(known?.games).filter((g) => !played.some((p) => p.at === g.at))]
      uid = owner = who
      if (!row) {
        kept = guestKept()
        return set({ state: 'new', nickname: null, google, ...addDone(kept, games) })
      }
      kept = keptIn(row.data)
      // 가입한 답을 받지 못했을 때, 이미 옮긴 손님의 판을 지운다.
      const moved = guestKept().career.recent
      if (moved.length && moved.every((g) => kept.career.recent.some((x) => x.at === g.at))) dropGuest()
      set({ state: 'in', nickname: row.nickname, google, ask: false })
      if (dirty) keepTrainer(row.data)
      else local.write(savedIn(row.data))
      keep()
      if (view.unsent) void send()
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
      keep()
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

  async function remove(): Promise<boolean> {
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
  }

  /** 계정에 저장하지 않는 상태 */
  const away = () => view.state === 'off' || view.state === 'guest' || view.state === 'new'
  const soon = () => {
    version++
    keep()
    if (view.state !== 'in') return
    clearTimeout(timer)
    timer = setTimeout(() => void send(), SETTLE)
  }

  return {
    view: () => view,
    subscribe(f: () => void) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    /** 로그인 창에서 돌아왔으면 계정을 다 읽었거나 기다리기를 그만뒀을 때 끝난다. 아니면 바로 끝난다. */
    settled: () =>
      new Promise<void>((done) => {
        const look = () => {
          if (view.ask && view.state === 'loading') return
          listeners.delete(look)
          done()
        }
        listeners.add(look)
        look()
      }),
    start: async () => {
      if (waiting) await read(returning)
      if (!failed || view.state !== 'in') return
      const error = failed === 'identity_already_exists' ? '이미 연결된 Google입니다. 다른 계정에서 쓰고 있을 수 있습니다.' : 'Google을 연결하지 못했습니다.'
      set({ error })
      setTimeout(() => view.error === error && set({ error: null }), 10_000)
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
    /** 로비에서 로그인을 누름 */
    open: () => set({ ask: true, error: null }),
    /** 로그인 없이 하기 */
    skip() {
      turn++
      quiet(() => store.setItem(GUEST, '1'))
      set({ ask: false, error: null })
    },
    async signIn() {
      const mine = ++turn
      set({ error: null })
      try {
        const server = await api()
        await server.alive()
        if (mine === turn) await server.signIn()
      } catch {
        if (mine === turn) set({ error: LOST })
      }
    },
    /** 아이디로 로그인한다. again 이 있으면 가입한다. */
    async enter(raw: string, password: string, again?: string) {
      const join = again !== undefined
      const id = cleanId(raw)
      if (!id) return set({ error: '아이디는 영문, 숫자, 밑줄 4~16자입니다.' })
      if (join && [...password].length < 8) return set({ error: '비밀번호는 8자 이상으로 정해 주세요.' })
      // 서버가 받는 한도. 한글은 한 글자가 3바이트다.
      if (join && new TextEncoder().encode(password).length > 72) return set({ error: '비밀번호가 너무 깁니다.' })
      if (join && password !== again) return set({ error: '두 비밀번호가 서로 다릅니다.' })
      const mine = ++turn
      set({ error: null })
      try {
        const server = await api()
        const r = await server.enter(id, password, join)
        if (mine !== turn) return void (r === 'ok' && (await server.signOut()))
        if (r !== 'ok') return set({ error: REFUSED[r] })
      } catch {
        if (mine === turn) set({ error: LOST })
        return
      }
      set({ ask: true })
      await read(true)
    },
    /** 연결하러 떠나지 못했으면 false */
    async link(): Promise<boolean> {
      try {
        const server = await api()
        await server.alive()
        await server.link()
        return true
      } catch {
        return false
      }
    },
    async create(raw: string) {
      const nickname = cleanNickname(raw)
      if (!nickname) return set({ error: '닉네임은 한글, 영문, 숫자 2~12자로 정해 주세요.' })
      if (!uid) return
      const mine = turn
      set({ error: null })
      // 트레이너는 계정마다 가입할 때 고른다. 손님으로 고른 것을 물려받지 않는다.
      const fresh: Data = { ...local.read(), trainer: null, career: view.career, pass: view.pass }
      try {
        const r = await (await api()).create(uid, nickname, fresh)
        if (mine !== turn) return
        if (r === 'gone') return void (await signOut(true, true))
        if (r === 'exists') return void read(false)
        if (r === 'taken') return set({ error: '이미 다른 사람이 쓰는 닉네임입니다.' })
        local.write({ keys: fresh.keys, plans: fresh.plans, trainer: null })
        // 계정으로 옮겼다. 남겨 두면 다음에 가입하는 사람에게 또 더해진다.
        dropGuest()
        kept = { career: fresh.career, pass: fresh.pass }
        games = []
        dirty = false
        set({ state: 'in', nickname, ask: false })
        keep(true)
      } catch {
        if (mine === turn) set({ error: LOST })
      }
    },
    /** 단축키나 팀을 브라우저에 저장한 뒤 부른다. */
    changed() {
      // 계정을 아직 모르면 여기 있는 값은 그 계정의 것이 아니다. 표시해 두면 계정의 팀까지 덮는다.
      if (away() || !view.nickname) return
      dirty = true
      soon()
    },
    /** 판을 마쳤다. 시즌 패스에서 얻은 것을 돌려준다. 기권했으면 null */
    finish(end: Omit<Done, 'at'>): Gain | null {
      const game = { ...end, at: Date.now() }
      // 다른 탭에서 얻은 것을 먼저 읽어, 이번 판의 것으로 세지 않는다.
      if (!away()) adopt()
      let before = addDone(kept, games).pass
      if (!away()) {
        games = [...games, game]
        soon()
      } else {
        // 다른 탭에서 한 판이 있을 수 있어 다시 읽고 더한다. 브라우저가 저장을 막았으면 이 탭의 것에 더한다.
        quiet(() => (kept = { ...kept, career: checkCareer(JSON.parse(store.getItem(CAREER) ?? 'null')) }))
        quiet(() => (kept = { ...kept, pass: checkPass(JSON.parse(store.getItem(PASS) ?? 'null')) }))
        before = addDone(kept, games).pass
        kept = addDone(kept, [game])
        quiet(() => store.setItem(CAREER, JSON.stringify(kept.career)))
        quiet(() => store.setItem(PASS, JSON.stringify(kept.pass)))
        set(addDone(kept, games))
      }
      return end.did ? gainOf(before, view.pass) : null
    },
    /** 인터넷이 돌아왔다. */
    online() {
      if (view.state === 'offline') void read(false)
      else void send()
    },
    signOut,
    remove,
    /** 닉네임을 정하다 그만둔다. 빈 계정을 남기면 그 Google을 다른 계정에 연결할 수 없다. */
    async cancel() {
      if (!(await remove())) await signOut(true, true)
    },
  }
}
