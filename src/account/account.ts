import { PASS as SEASON_PASS } from '../data/pass'
import { GOODS } from '../data/shop'
import { type TrainerId, checkTrainer } from '../data/trainers'
import { type Career, type Done, addGames, checkCareer, checkDone } from '../save/career'
import { type Gain, type Pass, addPass, checkPass, gainOf, waiting as unclaimed } from '../save/pass'
import { type Plans, checkPlans } from '../save/save'
import { type Shop, type Wear, addDust, buy, checkShop, checkWear, claim, owns } from '../save/shop'
import { type Keys, loadKeys } from '../ui/keys'
import { TOOLS } from '../dev/tools'

/** 계정에 묶는 값. 화질은 컴퓨터마다 달라 브라우저에만 둔다. */
export interface Saved {
  keys: Keys
  plans: Plans
  /** 가입할 때 한 번 고른다. 아직이면 null */
  trainer: TrainerId | null
  /** 상점에서 산 것 가운데 쓰는 것 */
  wear: Wear
}
/** 계정에 저장하는 전부 */
export interface Data extends Saved {
  career: Career
  pass: Pass
  shop: Shop
  /** 저장할 때마다 새로 만드는 표식. 읽은 뒤에 다른 곳에서 저장했는지 안다. */
  rev: string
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
  /**
   * rev 는 읽었을 때의 표식이고, 없던 계정은 null 이다.
   * gone 은 고칠 줄이 없는 것(다른 곳에서 계정을 지웠거나 다른 탭이 계정을 바꿨다), late 는 그사이 다른 곳에서 저장한 것
   */
  save(uid: string, data: Data, rev: string | null): Promise<'ok' | 'gone' | 'late'>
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
  /** 아직 보내지 못한 판까지 더한 전적, 시즌 패스, 별의모래와 산 것 */
  career: Career
  pass: Pass
  shop: Shop
}
/** 이번 판으로 얻은 것 */
export type Earned = Gain & { dust: number }
/** 사려고 한 결과. off 는 사지 못한 것, lost 는 답을 받지 못해 샀는지 모르는 것 */
export type Bought = 'ok' | 'poor' | 'owned' | 'off' | 'lost'
/** 보상을 받으려 한 결과. 이미 받았으면 ok 다. */
export type Claimed = Exclude<Bought, 'poor' | 'owned'>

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
const [CACHE, GUEST, CAREER, PASS, SHOP] = ['pft:account', 'pft:guest', 'pft:career', 'pft:pass', 'pft:shop']
/** 서버를 기다리는 한도와, 바꾼 뒤 보내기까지 기다리는 시간(ms) */
const [GIVE_UP, SETTLE] = [5000, 1000]
/** 다른 곳과 겹쳤을 때 다시 해 보는 횟수 */
const TRIES = 3
const newRev = () => Math.random().toString(36).slice(2)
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

/** 전적, 패스, 별의모래는 늘 함께 저장하므로, 전적에 이미 있는 판은 다른 것에도 들어 있다. 답을 못 받고 다시 보낼 때 두 번 더하지 않는다. */
function addDone({ career, pass, shop }: Kept, games: Done[]): Kept {
  const fresh = games.filter((g) => !career.recent.some((old) => old.at === g.at))
  return { career: addGames(career, games), pass: addPass(pass, fresh, Date.now()), shop: addDust(shop, fresh) }
}
type Kept = Pick<Data, 'career' | 'pass' | 'shop'>
/** newer 는 계정의 패스가 이 버전보다 새로운 시즌의 것이라는 뜻이다. */
type Want = (now: Kept, newer: boolean) => Kept | null

const buying = (id: string): Want => (now) => {
  const shop = buy(now.shop, now.pass, id)
  return shop && { ...now, shop }
}
const claiming: Want = (now, newer) => {
  const got = newer ? null : claim(now.shop, now.pass)
  return got && { ...now, ...got }
}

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
  type Cache = { uid: string; nickname: string | null; unsent: boolean; career?: unknown; pass?: unknown; shop?: unknown; games?: unknown }
  const cache = () => quiet(() => JSON.parse(store.getItem(CACHE) ?? 'null') as Cache | null)
  const remember = (c: Cache | null) => void quiet(() => (c ? store.setItem(CACHE, JSON.stringify(c)) : store.removeItem(CACHE)))

  /** 로그인하지 않고 한 판. 계정의 것과 섞이지 않게 따로 둔다. */
  const guestKept = (): Kept => ({
    career: checkCareer(quiet(() => JSON.parse(store.getItem(CAREER) ?? 'null'))),
    pass: checkPass(quiet(() => JSON.parse(store.getItem(PASS) ?? 'null'))),
    shop: checkShop(quiet(() => JSON.parse(store.getItem(SHOP) ?? 'null'))),
  })
  const dropGuest = () => [CAREER, PASS, SHOP].forEach((key) => quiet(() => store.removeItem(key)))

  const waiting = enabled && (session || returning)
  const keptIn = (raw: unknown): Kept => {
    const data = raw as Partial<Data> | null | undefined
    return { career: checkCareer(data?.career), pass: checkPass(data?.pass), shop: checkShop(data?.shop) }
  }
  /** 서버에 있는 것, 그리고 아직 보내지 못한 판 */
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
    return { keys: loadKeys(data?.keys), plans: checkPlans(data?.plans), trainer: checkTrainer(data?.trainer), wear: checkWear(data?.wear) }
  }

  /** 트레이너는 한 번만 고른다. 계정에 있으면 이 브라우저의 것보다 먼저다. */
  const keepTrainer = (data: unknown) => {
    const { trainer } = savedIn(data)
    if (trainer && trainer !== local.read().trainer) local.write({ ...local.read(), trainer })
  }

  /**
   * 서버의 것을 읽어 합친 뒤 저장한다. 그사이 다른 곳에서 저장했으면 다시 읽고 한다. left 는 그만둔 것이다.
   * want 는 사거나 받아서 바뀐 것을 돌려준다. 그것을 함께 저장하고, 보내기 직전에 onSave 를 부른다. 바꿀 것이 없으면 null 이고 no 로 끝난다.
   */
  const push = async (mine: number, want?: Want, onSave?: () => void): Promise<'ok' | 'no' | 'late' | 'left'> => {
    const server = await api()
    for (let n = 0; n < TRIES; n++) {
      // 다른 컴퓨터에서 그사이 한 판과 고른 트레이너, 바꾼 단축키를 덮지 않게 먼저 읽는다.
      const row = await server.load(uid!)
      if (mine !== turn) return 'left'
      if (row) keepTrainer(row.data)
      const [sent, going] = [version, games]
      const now = local.read()
      const whole = dirty
      const old = row?.data as Partial<Data> | null | undefined
      const newer = !!old?.pass && old.pass.season > SEASON_PASS.season
      let done = addDone(keptIn(old), going)
      if (want && row) {
        // 이 버전이 모르는 시즌의 패스에서는 받을 수 없다.
        const next = want(done, newer)
        if (!next) {
          // 다른 곳에서 샀거나 썼거나 받았다. 진짜로 가진 것을 보인다.
          kept = keptIn(old)
          keep()
          return 'no'
        }
        done = next
      }
      const data: Data = {
        // 이 버전이 모르는 칸은 그대로 둔다.
        ...old,
        ...(whole ? now : { ...savedIn(old), trainer: now.trainer }),
        ...done,
        ...(newer && { pass: old!.pass }),
        rev: newRev(),
      }
      if (row) onSave?.()
      const r = row ? await server.save(uid!, data, old?.rev ?? null) : 'gone'
      if (mine !== turn) return 'left'
      if (r === 'late') continue
      if (r === 'gone') {
        if (checked !== sent) void read(false)
        checked = sent
        return 'left'
      }
      kept = done
      for (const g of going) told.add(g.at)
      games = games.filter((g) => !going.includes(g))
      if (sent === version) dirty = false
      keep(whole && !dirty)
      return 'ok'
    }
    return 'late'
  }

  const send = () => {
    clearTimeout(timer)
    const mine = turn
    const run = async () => {
      if (mine !== turn || !uid || view.state !== 'in' || !view.unsent) return
      try {
        await push(mine)
      } catch {
        // unsent 가 남아 다음에 바꾸거나 켤 때, 인터넷이 돌아올 때 다시 보낸다.
        await expired(mine)
      }
    }
    // 먼저 보낸 것이 나중 것을 덮지 않게 차례로 보낸다.
    return (sending = sending.then(run))
  }

  /** 로그인이 만료돼서 보내지 못했으면 다시 로그인해야 한다. */
  const expired = async (mine: number) => {
    const who = await api().then((a) => a.session()).catch(() => undefined)
    if (mine === turn && who === null) leave(null, false)
  }

  /** 로그인한 사람이 사거나 받는다. 못 보낸 판과 함께 저장하고, 저장된 것을 확인한 뒤에 알린다. has 는 이미 그렇게 되어 있는지 본다. */
  const order = (want: Want, has: () => boolean): Promise<Claimed | 'no'> => {
    const mine = turn
    const run = async (): Promise<Claimed | 'no'> => {
      if (mine !== turn || !uid || view.state !== 'in') return 'off'
      let asked = false
      const go = () => push(mine, want, () => (asked = true))
      try {
        const r = await go().catch(async (e) => {
          if (!asked) throw e
          // 저장됐는데 답만 잃었을 수 있다. 그러면 이미 되어 있어 값을 두 번 내지 않는다.
          const again = await go()
          return again === 'no' && has() ? 'ok' : again
        })
        return r === 'late' ? 'off' : r === 'left' ? (asked ? 'lost' : 'off') : r
      } catch {
        await expired(mine)
        // 연결되면 산 것이 저절로 보이게 처음부터 다시 읽는다.
        if (asked && mine === turn) void read(false)
        return asked ? 'lost' : 'off'
      } finally {
        // 산 것을 확인하느라 미룬 판이 있으면 보낸다.
        if (mine === turn && view.unsent) soon()
      }
    }
    const done = sending.then(run)
    sending = done
    return done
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
  /** 손님이 다른 탭에서 한 판과 산 것이 있을 수 있어 다시 읽는다. 브라우저가 저장을 막았거나 자리가 없으면(stuck) 이 탭의 것을 쓴다. */
  let stuck = false
  const reread = () => {
    if (stuck) return
    quiet(() => (kept = { ...kept, career: checkCareer(JSON.parse(store.getItem(CAREER) ?? 'null')) }))
    quiet(() => (kept = { ...kept, pass: checkPass(JSON.parse(store.getItem(PASS) ?? 'null')) }))
    quiet(() => (kept = { ...kept, shop: checkShop(JSON.parse(store.getItem(SHOP) ?? 'null')) }))
  }
  const keepGuest = (now: Kept) => {
    kept = now
    try {
      store.setItem(CAREER, JSON.stringify(kept.career))
      // 물건을 먼저 적는다. 받은 단계만 적히고 끊기면 그 물건을 다시 받을 수 없다.
      store.setItem(SHOP, JSON.stringify(kept.shop))
      // 더 새로운 시즌의 패스는 옛 탭이 덮지 않는다.
      const old = quiet(() => JSON.parse(store.getItem(PASS) ?? 'null') as Partial<Pass> | null)
      if (!(Number(old?.season) > SEASON_PASS.season)) store.setItem(PASS, JSON.stringify(kept.pass))
      stuck = false
    } catch {
      stuck = true
    }
    set(addDone(kept, games))
  }
  /** 손님이 이 브라우저에서 사거나 받는다. */
  const here = (want: Want): 'ok' | 'no' => {
    reread()
    const next = want(kept, false)
    if (next) keepGuest(next)
    else set(addDone(kept, games))
    return next ? 'ok' : 'no'
  }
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
      // 닉네임을 정하는 동안 다른 탭에서 한 판과 산 것까지 옮긴다.
      reread()
      // 트레이너는 계정마다 가입할 때 고른다. 손님으로 고른 것을 물려받지 않는다.
      const fresh: Data = { ...local.read(), trainer: null, ...addDone(kept, games), rev: newRev() }
      try {
        const r = await (await api()).create(uid, nickname, fresh)
        if (mine !== turn) return
        if (r === 'gone') return void (await signOut(true, true))
        if (r === 'exists') return void read(false)
        if (r === 'taken') return set({ error: '이미 다른 사람이 쓰는 닉네임입니다.' })
        local.write({ keys: fresh.keys, plans: fresh.plans, trainer: null, wear: fresh.wear })
        // 계정으로 옮겼다. 남겨 두면 다음에 가입하는 사람에게 또 더해진다.
        dropGuest()
        kept = { career: fresh.career, pass: fresh.pass, shop: fresh.shop }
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
    finish(end: Omit<Done, 'at'>): Earned | null {
      const game = { ...end, at: Date.now() }
      // 다른 탭에서 얻은 것을 먼저 읽어, 이번 판의 것으로 세지 않는다.
      if (!away()) adopt()
      let before = addDone(kept, games)
      if (!away()) {
        games = [...games, game]
        soon()
      } else {
        reread()
        before = addDone(kept, games)
        keepGuest(addDone(kept, [game]))
      }
      return end.did ? { ...gainOf(before.pass, view.pass), dust: view.shop.dust - before.shop.dust } : null
    },
    async buy(id: string): Promise<Bought> {
      const has = () => owns(kept.shop, id)
      const r = away() ? here(buying(id)) : await order(buying(id), has)
      return r !== 'no' ? r : has() ? 'owned' : 'poor'
    },
    /** 오른 단계까지의 보상을 모두 받는다. */
    async claim(): Promise<Claimed> {
      const r = away() ? here(claiming) : await order(claiming, () => true)
      // 받을 것이 보이는데 못 받았으면 계정의 패스가 더 새로운 시즌의 것이다.
      return r !== 'no' ? r : unclaimed(view.pass) ? 'off' : 'ok'
    },
    /** 시험용. 손님에게 별의모래를 준다. */
    give(dust: number) {
      if (!away()) return
      reread()
      keepGuest({ ...kept, shop: { ...kept.shop, dust: kept.shop.dust + dust } })
    },
    /** 시험용. 모든 물건을 가진다. 로그인한 계정이면 계정에 저장한다. 배포하는 파일에서는 아무 일도 하지 않는다. */
    async ownAll(): Promise<Claimed> {
      if (!TOOLS) return 'off'
      const all: Want = (now) => ({ ...now, shop: { ...now.shop, owned: { ...Object.fromEntries(GOODS.map((g) => [g.id, [0, SEASON_PASS.season]])), ...now.shop.owned } } })
      const r = away() ? here(all) : await order(all, () => true)
      return r === 'no' ? 'ok' : r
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
