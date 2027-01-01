import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { DEFAULT_KEYS } from '../ui/keys'
import { PASS } from '../data/pass'
import { GOODS } from '../data/shop'
import { newTally } from '../game/tally'
import type { Tally } from '../game/types'
import { type Game, NO_CAREER } from '../save/career'
import { NO_PASS, addPass, passXp } from '../save/pass'
import { NO_SHOP, NO_WEAR, type Shop, balance, scales } from '../save/shop'
import { type Api, type Data, SESSION, type Saved, cleanId, cleanNickname, createAccount } from './account'

const saved = (reroll: string, team: string[] = []): Saved => ({ keys: { ...DEFAULT_KEYS, reroll }, plans: { active: 0, teams: [team, [], []] }, trainer: 'girl', wear: NO_WEAR })
/** 서버에 보내는 것. 판을 하지 않았으면 전적은 비어 있다. */
const sent = (reroll: string, games: Game[] = []): Data => ({ ...saved(reroll), career: games.length ? expect.objectContaining({ recent: games }) : NO_CAREER, pass: NO_PASS, shop: NO_SHOP, rev: expect.any(String) })
const flush = () => vi.advanceTimersByTimeAsync(0)

/** 서버와 브라우저를 흉내 낸다. */
function setup({ row = null as { nickname: string; data: unknown } | null, uid = 'u1' as string | null, cache = null as object | null, local = saved('KeyZ'), session = true, returning = false, failed = null as string | null } = {}) {
  const items = new Map<string, string>(cache ? [['pft:account', JSON.stringify(cache)]] : [])
  if (session) items.set(SESSION, '{}')
  let reloads = 0
  const store = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) }
  const server = { row, down: false, saves: [] as Data[], taken: [] as string[], removed: false, out: 0, left: 0, google: false, users: new Map<string, string>() }
  const browser = { now: local }
  const up = () => { if (server.down) throw new Error('fetch failed') }
  const api: Api = {
    session: async () => { up(); return uid },
    alive: async () => up(),
    signIn: async () => void server.left++,
    link: async () => void server.left++,
    google: async () => server.google,
    async enter(id, password, join) {
      up()
      if (join ? server.users.has(id) : server.users.get(id) !== password) return join ? 'taken' : 'wrong'
      server.users.set(id, password)
      uid = 'u1'
      return 'ok'
    },
    signOut: async () => void server.out++,
    load: async () => { up(); return server.row },
    create: async (_, nickname, data) => { up(); if (server.row) return 'exists'; if (server.taken.includes(nickname)) return 'taken'; server.row = { nickname, data }; return 'ok' },
    save: async (_, data, rev) => { up(); if (!server.row) return 'gone'; if (((server.row.data as Partial<Data>).rev ?? null) !== rev) return 'late'; server.saves.push(data); server.row = { ...server.row, data }; return 'ok' },
    remove: async () => { up(); server.removed = true },
  }
  const tab = (session: boolean) => createAccount({ enabled: true, session, returning, failed, api: async () => api, store, local: { read: () => browser.now, write: (s) => (browser.now = s) }, reload: () => void reloads++ })
  const account = tab(session)
  return { account, tab, server, browser, api, items, store, reloads: () => reloads, view: () => account.view(), cached: () => JSON.parse(items.get('pft:account') ?? 'null') }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('로그인한 적이 없으면 서버를 부르지 않고 시작 화면을 보인다', async () => {
  const t = setup({ uid: null, session: false })
  await t.account.start()
  expect(t.view()).toMatchObject({ state: 'guest', ask: true })
  t.account.skip()
  expect(t.view().ask).toBe(false)
  expect(t.items.get('pft:guest')).toBe('1')
})

test('주소와 키가 비어 있으면 로그인이 없는 게임이다', async () => {
  const t = setup()
  const off = createAccount({ enabled: false, session: false, returning: false, failed: null, api: async () => t.api, store: { getItem: () => null, setItem() {}, removeItem() {} }, local: { read: () => saved('KeyZ'), write() {} }, reload() {} })
  await off.start()
  expect(off.view()).toMatchObject({ state: 'off', ask: false })
})

test('처음 로그인하면 닉네임을 묻고 브라우저의 설정을 옮긴다', async () => {
  const t = setup({ returning: true })
  void t.account.start()
  expect(t.view().state).toBe('loading')
  await flush()
  expect(t.view().state).toBe('new')
  await t.account.create('새벽산책')
  expect(t.server.row).toEqual({ nickname: '새벽산책', data: { ...saved('KeyZ'), trainer: null, career: NO_CAREER, pass: NO_PASS, shop: NO_SHOP, rev: expect.any(String) } })
  // 손님으로 고른 트레이너는 물려받지 않고 가입할 때 새로 고른다.
  expect(t.browser.now.trainer).toBeNull()
  expect(t.view()).toMatchObject({ state: 'in', nickname: '새벽산책', error: null })
})

test('닉네임 규칙에 맞지 않거나 겹치면 이유를 알리고 다시 묻는다', async () => {
  const t = setup()
  await t.account.start()
  t.server.taken.push('밤톨이')
  await t.account.create('a')
  expect(t.view()).toMatchObject({ state: 'new', error: expect.stringContaining('2~12자') })
  await t.account.create('밤톨이')
  expect(t.view()).toMatchObject({ state: 'new', error: expect.stringContaining('이미') })
  t.server.down = true
  await t.account.create('초록모자')
  expect(t.view()).toMatchObject({ state: 'new', error: expect.stringContaining('연결') })
})

test('닉네임은 한글, 영문, 숫자 2~12자다', () => {
  expect(cleanNickname(' 초록모자 ')).toBe('초록모자')
  expect(cleanNickname('초록모자'.normalize('NFD'))).toBe('초록모자')
  for (const bad of ['', '가', '가'.repeat(13), 'a b', '<b>', 'ㅋㅋ', '이름!']) expect(cleanNickname(bad), bad).toBeNull()
})

test('다시 로그인하면 계정 값이 브라우저 값을 이긴다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  expect(t.browser.now.keys.reroll).toBe('KeyX')
  expect(t.server.saves).toEqual([])
})

test('못 보낸 변경이 있으면 브라우저 값이 이기고 다시 보낸다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, cache: { uid: 'u1', nickname: '밤톨이', unsent: true } })
  await t.account.start()
  await flush()
  expect(t.browser.now.keys.reroll).toBe('KeyZ')
  expect(t.server.saves).toEqual([sent('KeyZ')])
  expect(t.cached()).toMatchObject({ unsent: false })
})

test('다른 계정이 못 보낸 변경은 무시한다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, cache: { uid: 'other', nickname: '도토리', unsent: true } })
  await t.account.start()
  expect(t.browser.now.keys.reroll).toBe('KeyX')
  expect(t.server.saves).toEqual([])
})

test('계정의 값이 망가졌으면 기본값으로 읽는다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: { keys: { reroll: 7 }, plans: 'x', trainer: 'x' } } })
  await t.account.start()
  expect(t.browser.now).toEqual({ keys: DEFAULT_KEYS, plans: { active: 0, teams: [[], [], []] }, trainer: null, wear: NO_WEAR })
})

test('바꾸고 1초 뒤에 한 번만 보낸다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  for (const k of ['KeyA', 'KeyB']) { t.browser.now = saved(k); t.account.changed(); await vi.advanceTimersByTimeAsync(500) }
  expect(t.server.saves).toEqual([])
  expect(t.cached()).toMatchObject({ unsent: true })
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.server.saves).toEqual([sent('KeyB')])
  expect(t.view().unsent).toBe(false)
})

test('계정을 읽는 동안 바꾼 것은 잃지 않는다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, cache: { uid: 'u1', nickname: '밤톨이', unsent: false } })
  const going = t.account.start()
  expect(t.view()).toMatchObject({ state: 'loading', nickname: '밤톨이' })
  t.browser.now = saved('KeyN')
  t.account.changed()
  await going
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.browser.now.keys.reroll).toBe('KeyN')
  expect(t.server.saves.at(-1)).toEqual(sent('KeyN'))
})

test('보내는 동안 또 바꾸면 나중 것까지 보내야 다 보낸 것이다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  let free = () => {}
  const save = t.api.save
  t.api.save = (u, d, v) => new Promise((done) => (free = () => done(save(u, d, v))))
  t.browser.now = saved('KeyA'); t.account.changed(); await vi.advanceTimersByTimeAsync(1000)
  t.browser.now = saved('KeyB'); t.account.changed(); free(); await flush()
  expect(t.view().unsent).toBe(true)
  await vi.advanceTimersByTimeAsync(1000); free(); await flush()
  expect(t.server.saves).toEqual([sent('KeyA'), sent('KeyB')])
  expect(t.view().unsent).toBe(false)
})

test('서버가 멈춰도 게임은 되고, 돌아오면 보낸다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, cache: { uid: 'u1', nickname: '밤톨이', unsent: false } })
  t.server.down = true
  await t.account.start()
  expect(t.view()).toMatchObject({ state: 'offline', nickname: '밤톨이', ask: false })
  t.browser.now = saved('KeyN'); t.account.changed(); await vi.advanceTimersByTimeAsync(1000)
  t.server.down = false
  await t.account.retry()
  await flush()
  expect(t.view()).toMatchObject({ state: 'in', unsent: false })
  expect(t.server.saves).toEqual([sent('KeyN')])
})

test('서버가 답하지 않으면 5초 뒤에 놓아주고, 늦은 답도 받는다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, returning: true })
  let free = () => {}
  t.api.session = () => new Promise((done) => (free = () => done('u1')))
  void t.account.start()
  await vi.advanceTimersByTimeAsync(4900)
  expect(t.view().state).toBe('loading')
  await vi.advanceTimersByTimeAsync(200)
  expect(t.view().state).toBe('offline')
  free(); await flush()
  expect(t.view().state).toBe('in')
})

test('로그인 창에서 취소하고 돌아오면 이유를 보인다', async () => {
  const t = setup({ uid: null, session: false, returning: true })
  await t.account.start()
  expect(t.view()).toMatchObject({ state: 'guest', ask: true, error: '로그인하지 못했습니다. 다시 해 주세요.' })
})

test('로그인이 만료됐으면 조용히 손님으로 돌아간다', async () => {
  const t = setup({ uid: null, session: true, cache: { uid: 'u1', nickname: '밤톨이', unsent: false } })
  await t.account.start()
  expect(t.view()).toMatchObject({ state: 'guest', nickname: null })
})

test('로그아웃은 못 보낸 것을 먼저 보내고, 안 되면 묻는다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  t.browser.now = saved('KeyN'); t.account.changed()
  t.server.down = true
  expect(await t.account.signOut()).toBe('unsent')
  expect(t.view().state).toBe('in')
  t.server.down = false
  expect(await t.account.signOut()).toBe('ok')
  expect(t.server.saves).toEqual([sent('KeyN')])
  expect(t.view()).toMatchObject({ state: 'guest', nickname: null })
  expect(t.browser.now).toEqual(saved('KeyN'))
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.server.saves).toHaveLength(1)
})

test('로그인 정보를 다 지운 뒤에야 손님이 된다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  let free = () => {}
  t.api.signOut = () => new Promise((done) => (free = done))
  const going = t.account.signOut()
  await flush()
  expect(t.view().state).toBe('in')
  free()
  await going
  expect(t.view().state).toBe('guest')
})

test('계정 삭제에 실패하면 로그인한 채로 남는다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') } })
  await t.account.start()
  t.server.down = true
  expect(await t.account.remove()).toBe(false)
  expect(t.view().state).toBe('in')
  t.server.down = false
  expect(await t.account.remove()).toBe(true)
  expect(t.server.removed).toBe(true)
  expect(t.view().state).toBe('guest')
})

const mine = { uid: 'u1', nickname: '밤톨이' }
const row = () => ({ nickname: '밤톨이', data: saved('KeyX') })

test('지난번에 못 보낸 것이 있으면 연결이 안 된 채 로그아웃할 때도 묻는다', async () => {
  const t = setup({ row: row(), cache: { ...mine, unsent: true } })
  t.server.down = true
  await t.account.start()
  expect(await t.account.signOut()).toBe('unsent')
  expect(t.cached()).toMatchObject({ unsent: true })
})

test('로그인이 만료돼도 못 보낸 변경은 다시 로그인했을 때 살아난다', async () => {
  const t = setup({ row: row(), uid: null, cache: { ...mine, unsent: true } })
  await t.account.start()
  expect(t.view().state).toBe('guest')
  t.api.session = async () => 'u1'
  await t.account.retry()
  await flush()
  expect(t.server.saves).toEqual([sent('KeyZ')])
})

test('이 브라우저에서 처음 여는 계정은, 읽기 전에 바꾼 것이 계정을 덮지 않는다', async () => {
  const t = setup({ row: row() })
  t.server.down = true
  await t.account.start()
  t.browser.now = saved('KeyN'); t.account.changed()
  t.server.down = false
  await t.account.retry()
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.server.saves).toEqual([])
  expect(t.browser.now.keys.reroll).toBe('KeyX')
})

test('브라우저가 저장을 못 해도 끊긴 동안 바꾼 것을 보낸다', async () => {
  const t = setup({ row: row(), cache: { ...mine, unsent: false } })
  t.server.down = true
  await t.account.start()
  t.store.setItem = () => { throw new Error('quota') }
  t.browser.now = saved('KeyN'); t.account.changed()
  t.server.down = false
  await t.account.retry()
  await flush()
  expect(t.server.saves).toEqual([sent('KeyN')])
})

test('로그인용 파일을 못 받아도 로그아웃하면 로그인 정보가 남지 않는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.api.signOut = async () => { throw new Error('chunk') }
  await t.account.signOut()
  expect(t.items.has(SESSION)).toBe(false)
})

test('다른 탭에서 계정을 바꾸면 그 계정으로 따라가고, 앞 계정의 변경을 섞지 않는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.browser.now = saved('KeyA'); t.account.changed()
  t.api.session = async () => 'u2'
  t.server.row = { nickname: '도토리', data: saved('KeyD') }
  t.items.set('pft:account', JSON.stringify({ uid: 'u2', nickname: '도토리', unsent: false }))
  t.account.sessionChanged('u1')
  expect(t.view().state).toBe('in')
  t.account.sessionChanged('u2')
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.view()).toMatchObject({ state: 'in', nickname: '도토리' })
  expect(t.server.saves).toEqual([])
  expect(t.browser.now.keys.reroll).toBe('KeyD')
})

test('다른 곳에서 지운 계정이면 저장했다고 하지 않고 다시 확인한다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.server.row = null
  t.browser.now = saved('KeyA'); t.account.changed()
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.view().state).toBe('new')
})

test('노는 동안 로그인이 만료되면 손님으로 바꾸고 변경은 남긴다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.api.save = async () => { throw new Error('jwt expired') }
  t.api.session = async () => null
  t.browser.now = saved('KeyA'); t.account.changed()
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.view().state).toBe('guest')
  expect(t.cached()).toMatchObject({ uid: 'u1', unsent: true })
})

test('닉네임을 이미 정한 계정이면 다시 묻지 않고 들어간다', async () => {
  const t = setup()
  await t.account.start()
  t.server.row = row()
  await t.account.create('초록모자')
  await flush()
  expect(t.view()).toMatchObject({ state: 'in', nickname: '밤톨이' })
})

test('기다리다가 로그인 없이 하기를 고르면 나중에 로그인 창으로 끌려가지 않는다', async () => {
  const t = setup({ uid: null, session: false })
  let free = () => {}
  t.api.alive = () => new Promise((done) => (free = done))
  const going = t.account.signIn()
  await flush()
  t.account.skip()
  free()
  await going
  expect(t.server.left).toBe(0)
})

test('로그인하고 돌아오는 길에 끊겼으면 다시 연결할 때 화면을 새로 연다', async () => {
  const t = setup({ returning: true })
  t.server.down = true
  await t.account.start()
  await t.account.retry()
  expect(t.reloads()).toBe(0)
  t.server.down = false
  await t.account.retry()
  expect(t.reloads()).toBe(1)
})

test('만료된 채 로그아웃을 눌러도 못 보낸 변경의 표시는 남는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.api.save = async () => { throw new Error('jwt expired') }
  t.api.session = async () => null
  t.browser.now = saved('KeyA'); t.account.changed()
  expect(await t.account.signOut()).toBe('ok')
  expect(t.view().state).toBe('guest')
  expect(t.cached()).toMatchObject({ uid: 'u1', unsent: true })
})

test('끊긴 채 시작한 탭의 변경이 다른 탭에서 로그인한 계정에 섞이지 않는다', async () => {
  const t = setup({ row: row(), cache: { ...mine, unsent: false } })
  t.server.down = true
  await t.account.start()
  t.items.set('pft:account', JSON.stringify({ uid: 'u2', nickname: '도토리', unsent: false }))
  t.browser.now = saved('KeyA'); t.account.changed()
  expect(t.cached()).toMatchObject({ uid: 'u2', unsent: false })
  t.server.down = false
  t.api.session = async () => 'u2'
  t.server.row = { nickname: '도토리', data: saved('KeyD') }
  await t.account.retry()
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.server.saves).toEqual([])
  expect(t.browser.now.keys.reroll).toBe('KeyD')
})

test('저장할 줄이 없다는 답이 이어져도 끝없이 되풀이하지 않는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  let tries = 0
  t.api.save = async () => { if (++tries > 20) throw new Error('loop'); return 'gone' }
  t.browser.now = saved('KeyA'); t.account.changed()
  await vi.advanceTimersByTimeAsync(5000)
  expect(tries).toBeLessThan(4)
})

test('다른 곳에서 지운 계정으로 닉네임을 정하면 시작 화면으로 돌아간다', async () => {
  const t = setup()
  await t.account.start()
  t.api.create = async () => 'gone'
  await t.account.create('초록모자')
  expect(t.view()).toMatchObject({ state: 'guest', ask: true })
  expect(t.items.has(SESSION)).toBe(false)
})

test('아이디는 영문 소문자, 숫자, 밑줄 4~16자이고 대문자는 소문자로 본다', () => {
  expect(cleanId(' Bam_Tol1 ')).toBe('bam_tol1')
  for (const bad of ['', 'abc', 'a'.repeat(17), '밤톨이네', 'a b c d', 'a@b.com', 'a+bcd']) expect(cleanId(bad), bad).toBeNull()
})

test('아이디로 가입하면 화면을 떠나지 않고 닉네임을 묻는다', async () => {
  const t = setup({ uid: null, session: false })
  await t.account.enter('Bamtol', 'chorokmoja', 'chorokmoja')
  expect(t.server.users.get('bamtol')).toBe('chorokmoja')
  expect(t.view()).toMatchObject({ state: 'new', error: null })
})

test('가입할 때 아이디, 비밀번호 길이, 두 번 쓴 비밀번호를 먼저 확인한다', async () => {
  const t = setup({ uid: null, session: false })
  const cases = [['a', 'chorokmoja', 'chorokmoja', '4~16자'], ['bamtol', '1234567', '1234567', '8자'], ['bamtol', '가'.repeat(25), '가'.repeat(25), '너무 깁니다'], ['bamtol', 'chorokmoja', 'chorokmojo', '서로 다릅니다']]
  for (const [id, pw, again, why] of cases) {
    await t.account.enter(id, pw, again)
    expect(t.view()).toMatchObject({ state: 'guest', error: expect.stringContaining(why) })
  }
  expect(t.server.users.size).toBe(0)
})

test('이미 있는 아이디, 틀린 비밀번호, 서버 멈춤을 알린다', async () => {
  const t = setup({ uid: null, session: false })
  t.server.users.set('bamtol', 'chorokmoja')
  await t.account.enter('bamtol', 'chorokmoja', 'chorokmoja')
  expect(t.view().error).toContain('이미')
  await t.account.enter('bamtol', 'x')
  expect(t.view().error).toContain('맞지 않습니다')
  t.server.down = true
  await t.account.enter('bamtol', 'chorokmoja')
  expect(t.view()).toMatchObject({ state: 'guest', error: expect.stringContaining('연결') })
})

test('아이디로 로그인하면 계정 값을 읽고, 로그아웃하면 로비로 간다', async () => {
  const t = setup({ uid: null, session: false, row: row() })
  t.server.users.set('bamtol', 'chorokmoja')
  t.account.open()
  await t.account.enter('bamtol', 'chorokmoja')
  expect(t.view()).toMatchObject({ state: 'in', nickname: '밤톨이', ask: false })
  expect(t.browser.now.keys.reroll).toBe('KeyX')
  await t.account.signOut()
  expect(t.view()).toMatchObject({ state: 'guest', ask: false })
})

test('로그인하는 동안 로그인 없이 하기를 고르면 로그인 정보를 남기지 않는다', async () => {
  const t = setup({ uid: null, session: false })
  let free = () => {}
  t.api.enter = () => new Promise((done) => (free = () => done('ok')))
  const going = t.account.enter('bamtol', 'chorokmoja')
  await flush()
  t.account.skip()
  free()
  await going
  expect(t.view()).toMatchObject({ state: 'guest', ask: false })
  expect(t.server.out).toBe(1)
})

test('Google을 연결했는지 알고, 연결하지 못하고 돌아오면 로그인한 채로 이유를 보인다', async () => {
  const ok = setup({ row: row(), returning: true })
  ok.server.google = true
  await ok.account.start()
  expect(ok.view()).toMatchObject({ state: 'in', google: true, error: null })
  const no = setup({ row: row(), returning: true, failed: 'access_denied' })
  await no.account.start()
  expect(no.view()).toMatchObject({ state: 'in', google: false, error: 'Google을 연결하지 못했습니다.' })
  await vi.advanceTimersByTimeAsync(10_000)
  expect(no.view().error).toBeNull()
  const used = setup({ row: row(), returning: true, failed: 'identity_already_exists' })
  await used.account.start()
  expect(used.view().error).toContain('이미')
})

test('닉네임을 정하다 그만두면 빈 계정을 남기지 않는다', async () => {
  const t = setup()
  await t.account.start()
  await t.account.cancel()
  expect(t.server.removed).toBe(true)
  expect(t.view()).toMatchObject({ state: 'guest', ask: true })
  const off = setup()
  await off.account.start()
  off.server.down = true
  await off.account.cancel()
  expect(off.view().state).toBe('guest')
})

test('로그인 창에서 돌아왔으면 계정을 다 읽을 때까지 기다리게 한다', async () => {
  const t = setup({ row: row(), returning: true })
  let free = () => {}
  t.api.session = () => new Promise((done) => (free = () => done('u1')))
  void t.account.start()
  let ready = false
  void t.account.settled().then(() => (ready = true))
  await flush()
  expect(ready).toBe(false)
  free()
  await flush()
  expect(ready).toBe(true)
  expect(t.view().state).toBe('in')
  // 돌아온 것이 아니면 서버를 기다리지 않는다.
  const slow = setup({ row: row() })
  slow.api.session = () => new Promise(() => {})
  void slow.account.start()
  await slow.account.settled()
  expect(slow.view().state).toBe('loading')
})

test('한 번 고른 트레이너는 다른 컴퓨터의 변경이 덮지 못한다', async () => {
  const none = { ...saved('KeyX'), trainer: null }
  // 두 곳에서 고르기 전에 열어 두었고, 다른 곳에서 먼저 골랐다.
  const t = setup({ row: { nickname: '밤톨이', data: none } })
  await t.account.start()
  t.server.row = { nickname: '밤톨이', data: saved('KeyX') }
  t.browser.now = { ...saved('KeyA'), trainer: 'boy' }
  t.account.changed()
  await vi.advanceTimersByTimeAsync(1500)
  expect(t.server.row!.data).toEqual(sent('KeyA'))
  expect(t.browser.now.trainer).toBe('girl')
})

test('못 보낸 변경이 이겨도 계정의 트레이너는 그대로다', async () => {
  const t = setup({ row: { nickname: '밤톨이', data: saved('KeyX') }, cache: { uid: 'u1', nickname: '밤톨이', unsent: true }, local: { ...saved('KeyZ'), trainer: 'boy' } })
  await t.account.start()
  await flush()
  expect(t.server.row!.data).toEqual(sent('KeyZ'))
  expect(t.browser.now.trainer).toBe('girl')
})

const end = (place: number) => ({ place, team: [] })
const counts = (...places: number[]) => Array.from({ length: 8 }, (_, i) => places.filter((p) => p === i + 1).length)
const withGames = (...games: Game[]) => ({ nickname: '밤톨이', data: { ...saved('KeyX'), career: { places: counts(...games.map((g) => g.place)), recent: games } } })

test('손님의 전적은 브라우저에 남고, 가입하면 계정으로 옮긴다', async () => {
  const t = setup({ uid: null, session: false })
  t.account.finish(end(3))
  expect(t.view().career.places).toEqual(counts(3))
  const again = setup()
  again.items.set('pft:career', t.items.get('pft:career')!)
  await again.account.start()
  expect(again.view()).toMatchObject({ state: 'new', career: { places: counts(3) } })
  await again.account.create('새벽산책')
  expect((again.server.row!.data as Data).career.places).toEqual(counts(3))
  expect(again.view().career.places).toEqual(counts(3))
  expect(again.items.has('pft:career')).toBe(false)
})

test('판을 마치면 계정에 더하고, 로그아웃하면 보이지 않는다', async () => {
  const t = setup({ row: withGames({ at: 1, place: 1, team: [] }) })
  await t.account.start()
  expect(t.view().career.places).toEqual(counts(1))
  t.account.finish(end(4))
  expect(t.view().career.places).toEqual(counts(1, 4))
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.server.saves).toHaveLength(1)
  expect(t.server.saves[0].career.places).toEqual(counts(1, 4))
  expect(t.view()).toMatchObject({ unsent: false, career: { places: counts(1, 4) } })
  await t.account.signOut()
  expect(t.view().career).toEqual(NO_CAREER)
})

test('그사이 다른 컴퓨터에서 한 판과 바꾼 단축키를 덮지 않는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.server.row = { ...withGames({ at: 5, place: 2, team: [] }), data: { ...withGames({ at: 5, place: 2, team: [] }).data, keys: saved('KeyB').keys } }
  t.account.finish(end(7))
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.server.saves).toHaveLength(1)
  expect(t.server.saves[0].career.places).toEqual(counts(2, 7))
  expect(t.server.saves[0].keys.reroll).toBe('KeyB')
  expect(t.view().career.places).toEqual(counts(2, 7))
})

test('끊긴 동안 한 판은 다시 켜도 남아 있다가 한 번만 더해진다', async () => {
  const t = setup({ row: row(), cache: { ...mine, unsent: false } })
  t.server.down = true
  await t.account.start()
  t.account.finish(end(2))
  expect(t.cached().games).toHaveLength(1)
  const again = setup({ row: row(), cache: t.cached() })
  // 저장은 됐는데 답을 받지 못한 경우
  const save = again.api.save
  let lost = true
  again.api.save = async (u, d, v) => { const r = await save(u, d, v); if (lost) { lost = false; throw new Error('lost') } return r }
  await again.account.start()
  await flush()
  expect(again.view()).toMatchObject({ unsent: true, career: { places: counts(2) } })
  again.account.online()
  await flush()
  expect(again.view()).toMatchObject({ unsent: false, career: { places: counts(2) } })
  expect((again.server.row!.data as Data).career.places).toEqual(counts(2))
  expect(again.browser.now.keys.reroll).toBe('KeyX')
})

test('다른 계정으로 바뀌면 앞 계정의 판을 섞지 않는다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.account.finish(end(1))
  t.api.session = async () => 'u2'
  t.server.row = { nickname: '도토리', data: saved('KeyD') }
  t.account.sessionChanged('u2')
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.server.saves).toEqual([])
  expect(t.view().career).toEqual(NO_CAREER)
})

test('손님이 두 탭에서 한 판은 모두 남고, 계정으로 옮긴 판이 되살아나지 않는다', () => {
  const t = setup({ uid: null, session: false })
  const other = t.tab(false)
  other.finish(end(2))
  vi.advanceTimersByTime(1)
  t.account.finish(end(5))
  expect(t.view().career.places).toEqual(counts(2, 5))
  t.items.delete('pft:career')
  vi.advanceTimersByTime(1)
  other.finish(end(8))
  expect(other.view().career.places).toEqual(counts(8))
})

test('가입한 답을 받지 못했어도 옮긴 판을 다음에 가입하는 사람에게 또 더하지 않는다', async () => {
  const t = setup()
  t.items.set('pft:career', JSON.stringify(withGames({ at: 1, place: 3, team: [] }).data.career))
  await t.account.start()
  const create = t.api.create
  t.api.create = async (...a) => { await create(...a); throw new Error('lost') }
  await t.account.create('새벽산책')
  t.api.create = create
  await t.account.create('새벽산책')
  await flush()
  expect(t.view()).toMatchObject({ state: 'in', career: { places: counts(3) } })
  expect(t.items.has('pft:career')).toBe(false)
})

test('처음 로그인하다 끊긴 채 한 판도 다시 켜면 계정에 더해진다', async () => {
  const t = setup({ row: row() })
  const { load } = t.api
  t.api.load = async () => { throw new Error('fetch failed') }
  await t.account.start()
  expect(t.view()).toMatchObject({ state: 'offline', nickname: null })
  t.account.finish(end(2))
  t.api.load = load
  const again = t.tab(true)
  await again.start()
  await flush()
  expect((t.server.row!.data as Data).career.places).toEqual(counts(2))
})

test('끊긴 동안 두 탭에서 한 판은 서로 지우지 않는다', async () => {
  const t = setup({ row: row() })
  const other = t.tab(true)
  await t.account.start()
  await other.start()
  t.server.down = true
  t.account.finish(end(1))
  vi.advanceTimersByTime(1)
  other.finish(end(4))
  other.changed()
  expect(t.cached().games).toHaveLength(2)
  t.server.down = false
  const again = t.tab(true)
  await again.start()
  await flush()
  expect((t.server.row!.data as Data).career.places).toEqual(counts(1, 4))
  expect(t.cached().games).toEqual([])
})

test('끊긴 동안 목록보다 많이 한 판도 한 번씩만 더해진다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  t.server.down = true
  for (let i = 0; i < 25; i++) {
    t.account.finish(end(1))
    vi.advanceTimersByTime(1)
  }
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(3000)
  t.account.changed()
  await vi.advanceTimersByTimeAsync(3000)
  expect((t.server.row!.data as Data).career.places[0]).toBe(25)
  expect(t.view().career.places[0]).toBe(25)
})

test('계정을 다 읽기 전에 바꾼 단축키가 계정의 팀을 덮지 않는다', async () => {
  const data = saved('KeyX', ['palkia'])
  const t = setup({ row: { nickname: '밤톨이', data } })
  const { load } = t.api
  t.api.load = async () => { throw new Error('fetch failed') }
  await t.account.start()
  t.account.changed()
  t.account.finish(end(2))
  t.api.load = load
  const again = t.tab(true)
  await again.start()
  await vi.advanceTimersByTimeAsync(2000)
  expect(t.server.row!.data).toMatchObject({ plans: data.plans, keys: data.keys, career: { places: counts(2) } })
  expect(t.browser.now.plans).toEqual(data.plans)
})

test('다른 탭에서 마친 판이 못 보낸 단축키의 표시를 지우지 않는다', async () => {
  const t = setup({ row: row() })
  const other = t.tab(true)
  await t.account.start()
  await other.start()
  t.server.down = true
  t.browser.now = saved('KeyB')
  t.account.changed()
  other.finish(end(3))
  t.server.down = false
  await t.tab(true).start()
  await vi.advanceTimersByTimeAsync(2000)
  expect((t.server.row!.data as Data).keys.reroll).toBe('KeyB')
  expect(t.cached().unsent).toBe(false)
})

/** 기권하지 않고 마친 판 */
const played = (place: number, did: Partial<Tally> = {}) => ({ ...end(place), did: { ...newTally(), ...did } })
const inSeason = () => vi.setSystemTime(PASS.opened + 1000)
const passOn = (t: ReturnType<typeof setup>) => (t.server.row!.data as Data).pass

test('마친 판의 경험치가 계정에 더해지고, 다른 컴퓨터에서 얻은 것을 덮지 않는다', async () => {
  inSeason()
  const t = setup({ row: row() })
  await t.account.start()
  expect(t.view().pass).toEqual(NO_PASS)
  const there = { at: Date.now() - 500, place: 1, team: [] }
  t.server.row = { nickname: '밤톨이', data: { ...withGames(there).data, pass: addPass(NO_PASS, [{ ...there, did: newTally() }]) } }
  expect(t.account.finish(played(8, { orbs: 2 }))).toEqual({ xp: 100, missions: [], from: 0, to: 0, dust: 20 })
  expect(t.view().pass.xp).toBe(100)
  await vi.advanceTimersByTimeAsync(1000)
  expect(passOn(t)).toMatchObject({ xp: 400, counts: { games: 2, orbs: 2 } })
  expect(t.view().pass).toEqual(passOn(t))
  expect((t.server.row!.data as Data).career.recent.every((g) => !('did' in g))).toBe(true)
})

test('기권한 판은 전적에만 남는다', async () => {
  inSeason()
  const t = setup({ row: row() })
  await t.account.start()
  expect(t.account.finish(end(8))).toBeNull()
  await vi.advanceTimersByTimeAsync(1000)
  expect((t.server.row!.data as Data).career.places).toEqual(counts(8))
  expect(passOn(t)).toEqual(NO_PASS)
})

test('끊긴 동안 얻은 경험치는 다시 켜도 보이고, 답을 못 받고 다시 보내도 한 번만 더해진다', async () => {
  inSeason()
  const t = setup({ row: row(), cache: { ...mine, unsent: false } })
  t.server.down = true
  await t.account.start()
  t.account.finish(played(1, { fought: ['palkia'] }))
  const once = t.view().pass
  expect(once).toMatchObject({ xp: 300, units: ['palkia'] })
  const again = setup({ row: row(), cache: t.cached() })
  expect(again.view().pass).toEqual(once)
  const save = again.api.save
  let lost = true
  again.api.save = async (u, d, v) => { const r = await save(u, d, v); if (lost) { lost = false; throw new Error('lost') } return r }
  await again.account.start()
  await flush()
  expect(again.view()).toMatchObject({ unsent: true, pass: once })
  // 서버에는 이미 들어갔다. 다시 켜서 읽어도 두 번 더해 보이지 않는다.
  const third = again.tab(true)
  await third.start()
  expect(third.view().pass).toEqual(once)
  await flush()
  expect(third.view()).toMatchObject({ unsent: false, pass: once })
  expect(passOn(again)).toEqual(once)
})

test('손님의 경험치는 두 탭에서 해도 모두 남고, 가입하면 계정으로 옮긴다', async () => {
  inSeason()
  const t = setup({ uid: null, session: false })
  const other = t.tab(false)
  other.finish(played(2))
  vi.advanceTimersByTime(1)
  expect(t.account.finish(played(1))!.xp).toBe(300)
  // 4위 안에 드는 임무는 둘째 주에 열린다.
  expect(t.view().pass).toMatchObject({ xp: 570, counts: { games: 2, firsts: 1 } })
  expect(t.view().pass.counts).not.toHaveProperty('top4')
  const again = setup()
  for (const k of ['pft:career', 'pft:pass']) again.items.set(k, t.items.get(k)!)
  await again.account.start()
  expect(again.view()).toMatchObject({ state: 'new', pass: { xp: 570 } })
  await again.account.create('새벽산책')
  expect(passOn(again)).toEqual(t.view().pass)
  expect(again.view().pass).toEqual(t.view().pass)
  expect(again.items.has('pft:pass')).toBe(false)
})

test('이미 있는 계정으로 로그인하면 손님의 경험치가 섞이지 않고, 나가면 손님의 것이 보인다', async () => {
  inSeason()
  const guest = setup({ uid: null, session: false })
  guest.account.finish(played(3))
  const t = setup({ row: row() })
  for (const k of ['pft:career', 'pft:pass']) t.items.set(k, guest.items.get(k)!)
  await t.account.start()
  expect(t.view().pass).toEqual(NO_PASS)
  t.account.finish(played(1))
  await vi.advanceTimersByTimeAsync(1000)
  expect(passOn(t).xp).toBe(300)
  await t.account.signOut()
  expect(t.view().pass.xp).toBe(240)
})

test('가입한 답을 받지 못했어도 옮긴 경험치를 남겨 두지 않는다', async () => {
  inSeason()
  const guest = setup({ uid: null, session: false })
  guest.account.finish(played(3))
  const t = setup()
  for (const k of ['pft:career', 'pft:pass']) t.items.set(k, guest.items.get(k)!)
  await t.account.start()
  const create = t.api.create
  t.api.create = async (...a) => { await create(...a); throw new Error('lost') }
  await t.account.create('새벽산책')
  t.api.create = create
  await t.account.create('새벽산책')
  await flush()
  expect(t.view()).toMatchObject({ state: 'in', pass: { xp: 240 } })
  expect(t.items.has('pft:pass')).toBe(false)
})

test('끊긴 동안 많이 한 판의 경험치도 한 번씩만 더해진다', async () => {
  inSeason()
  const t = setup({ row: row() })
  await t.account.start()
  t.server.down = true
  for (let i = 0; i < 25; i++) {
    t.account.finish(played(8))
    vi.advanceTimersByTime(1)
  }
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(3000)
  t.account.changed()
  await vi.advanceTimersByTimeAsync(3000)
  expect(passOn(t).xp).toBe(2500)
  expect(passXp(t.view().pass)).toBe(4500)
})

test('지난주에 끊긴 채 한 판을 다른 컴퓨터보다 늦게 보내도 임무에 센다', async () => {
  inSeason()
  const t = setup({ row: row() })
  await t.account.start()
  t.server.down = true
  for (let i = 0; i < 4; i++) {
    t.account.finish(played(8))
    vi.advanceTimersByTime(1)
  }
  vi.setSystemTime(PASS.opened + 8 * 86_400_000)
  const there = Array.from({ length: 4 }, (_, i) => ({ at: Date.now() - 9 + i, place: 8, team: [] }))
  t.server.row = { nickname: '밤톨이', data: { ...withGames(...there).data, pass: addPass(NO_PASS, there.map((g) => ({ ...g, did: newTally() }))) } }
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(3000)
  expect(passOn(t)).toMatchObject({ xp: 800, counts: { games: 8 } })
})

test('다른 탭에서 끝낸 판의 경험치를 이번 판의 것으로 보이지 않는다', async () => {
  inSeason()
  const t = setup({ row: row(), cache: { ...mine, unsent: false } })
  const other = t.tab(true)
  await t.account.start()
  await other.start()
  t.server.down = true
  other.finish(played(1))
  vi.advanceTimersByTime(1)
  expect(t.account.finish(played(8))!.xp).toBe(100)
  expect(t.view().pass.xp).toBe(400)
})

test('시계가 늦은 컴퓨터에서 답을 못 받고 다시 보내도 한 번만 더해진다', async () => {
  inSeason()
  const old = Array.from({ length: 20 }, (_, i) => ({ at: PASS.opened + 5 * 86_400_000 + i, place: 8, team: [] }))
  const t = setup({ row: { nickname: '밤톨이', data: withGames(...old).data } })
  await t.account.start()
  const save = t.api.save
  let lost = true
  t.api.save = async (u, d, v) => { const r = await save(u, d, v); if (lost) { lost = false; throw new Error('lost') } return r }
  t.account.finish(played(1))
  await vi.advanceTimersByTimeAsync(2000)
  t.account.online()
  await vi.advanceTimersByTimeAsync(2000)
  expect(passOn(t)).toMatchObject({ xp: 300, counts: { games: 1 } })
  expect((t.server.row!.data as Data).career.places[0]).toBe(1)
})

/** 두 탭이 함께 읽은 뒤에 차례로 저장하게 한다. */
function together(t: ReturnType<typeof setup>, n = 2) {
  const { load } = t.api
  const held: (() => void)[] = []
  let left = n
  t.api.load = async (u) => {
    const row = await load(u)
    if (left <= 0) return row
    left--
    await new Promise<void>((go) => { held.push(go); if (!left) held.forEach((f) => f()) })
    return row
  }
}

test('두 탭이 함께 읽고 차례로 저장해도 두 판이 모두 남는다', async () => {
  inSeason()
  const t = setup({ row: row() })
  const other = t.tab(true)
  await t.account.start()
  await other.start()
  // 서로 다른 컴퓨터처럼 못 보낸 판을 나누지 않는다.
  t.store.setItem = () => {}
  together(t)
  t.account.finish(played(1))
  vi.advanceTimersByTime(1)
  other.finish(played(4))
  await vi.advanceTimersByTimeAsync(3000)
  expect((t.server.row!.data as Data).career.places).toEqual(counts(1, 4))
  expect(passOn(t).xp).toBe(300 + 215)
  expect([t.view().unsent, other.view().unsent]).toEqual([false, false])
})

test('계속 늦으면 세 번만 하고 못 보낸 것으로 남겼다가 다음에 보낸다', async () => {
  const t = setup({ row: row() })
  await t.account.start()
  const { save } = t.api
  let tries = 0
  t.api.save = async () => { tries++; return 'late' }
  t.account.finish(end(2))
  await vi.advanceTimersByTimeAsync(10_000)
  expect(tries).toBe(3)
  expect(t.view().unsent).toBe(true)
  t.api.save = save
  t.account.online()
  await flush()
  expect((t.server.row!.data as Data).career.places).toEqual(counts(2))
  expect(t.view().unsent).toBe(false)
})

test('이 버전이 모르는 칸과 더 새로운 시즌의 패스는 그대로 둔다', async () => {
  const next = { season: PASS.season + 1, xp: 500, later: [1] }
  const t = setup({ row: { nickname: '밤톨이', data: { ...saved('KeyX'), later: { a: 1 }, pass: next } } })
  await t.account.start()
  t.browser.now = saved('KeyA'); t.account.changed()
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.server.row!.data).toMatchObject({ later: { a: 1 }, pass: next, keys: { reroll: 'KeyA' } })
})

const shopOn = (t: ReturnType<typeof setup>) => (t.server.row!.data as Data).shop
const richRow = (dust: number, owned: Shop['owned'] = {}) => ({ nickname: '밤톨이', data: { ...saved('KeyX'), shop: { dust, owned } } })

test('마친 판의 별의모래가 계정에 더해지고, 답을 잃어도 한 번만 더해진다', async () => {
  const t = setup({ row: richRow(40) })
  await t.account.start()
  const { save } = t.api
  let lost = true
  t.api.save = async (...a) => { const r = await save(...a); if (lost) { lost = false; throw new Error('lost') } return r }
  expect(t.account.finish(played(3))).toMatchObject({ dust: 70 })
  expect(t.view().shop.dust).toBe(110)
  await vi.advanceTimersByTimeAsync(1000)
  t.account.online()
  await flush()
  expect(shopOn(t)).toEqual({ dust: 110, owned: {} })
  expect(t.view()).toMatchObject({ unsent: false, shop: { dust: 110 } })
  t.account.finish(end(8))
  await vi.advanceTimersByTimeAsync(1000)
  expect(shopOn(t).dust).toBe(110)
})

test('손님도 모으고 사며, 가입하면 한 번만 옮긴다', async () => {
  const guest = setup({ uid: null, session: false })
  for (let i = 0; i < 6; i++) { guest.account.finish(played(1)); vi.advanceTimersByTime(1) }
  expect(await guest.account.buy('trainer:florist')).toBe('ok')
  expect(await guest.account.buy('trainer:florist')).toBe('owned')
  expect(await guest.account.buy('trainer:heroine')).toBe('poor')
  expect(balance(guest.tab(false).view().shop, NO_PASS)).toBe(100)
  const t = setup()
  for (const k of ['pft:career', 'pft:pass', 'pft:shop']) t.items.set(k, guest.items.get(k)!)
  await t.account.start()
  await t.account.create('새벽산책')
  expect(shopOn(t)).toEqual({ dust: 600, owned: { 'trainer:florist': [500, 'dust'] } })
  expect(t.items.has('pft:shop')).toBe(false)
  expect(t.tab(false).view().shop).toEqual(NO_SHOP)
})

test('이미 있는 계정으로 로그인하면 손님이 산 것이 섞이지 않는다', async () => {
  const t = setup({ row: richRow(10) })
  t.items.set('pft:shop', JSON.stringify({ dust: 900, owned: { 'trainer:florist': [500, 'dust'] } }))
  await t.account.start()
  expect(t.view().shop).toEqual({ dust: 10, owned: {} })
  await t.account.signOut()
  expect(t.view().shop.dust).toBe(900)
})

test('손님이 한 탭에서 산 것을 다른 탭에서 마친 판이 덮지 않는다', async () => {
  const t = setup({ uid: null, session: false })
  t.items.set('pft:shop', JSON.stringify({ dust: 500, owned: {} }))
  const [a, b] = [t.tab(false), t.tab(false)]
  await a.buy('trainer:florist')
  b.finish(played(1))
  expect(b.view().shop).toEqual({ dust: 600, owned: { 'trainer:florist': [500, 'dust'] } })
})

test('못 보낸 판의 별의모래까지 합쳐 사고, 저장된 뒤에만 가진 것이 된다', async () => {
  const t = setup({ row: richRow(450) })
  await t.account.start()
  t.account.finish(played(5))
  let free = () => {}
  const { save } = t.api
  t.api.save = (...a) => new Promise((done) => (free = () => done(save(...a))))
  const buying = t.account.buy('trainer:florist')
  await flush()
  expect(t.view().shop.owned).toEqual({})
  free()
  expect(await buying).toBe('ok')
  expect(shopOn(t)).toEqual({ dust: 500, owned: { 'trainer:florist': [500, 'dust'] } })
  expect(t.view()).toMatchObject({ unsent: false, shop: shopOn(t), career: { places: counts(5) } })
  expect(t.server.saves).toHaveLength(1)
})

test('다른 컴퓨터에서 먼저 썼으면 사지 못하고 진짜 잔액을 보인다', async () => {
  const t = setup({ row: richRow(600) })
  await t.account.start()
  t.server.row = richRow(600, { 'trainer:heroine': [500, 'dust'] })
  expect(await t.account.buy('trainer:florist')).toBe('poor')
  expect(t.server.saves).toEqual([])
  expect(balance(t.view().shop, NO_PASS)).toBe(100)
  expect(await t.account.buy('trainer:heroine')).toBe('owned')
})

test('두 탭이 함께 사면 돈만큼만 사진다', async () => {
  for (const [dust, results] of [[1000, ['ok', 'ok']], [700, ['ok', 'poor']]] as const) {
    const t = setup({ row: richRow(dust) })
    const other = t.tab(true)
    await t.account.start()
    await other.start()
    together(t)
    const got = await Promise.all([t.account.buy('trainer:florist'), other.buy('trainer:heroine')])
    expect(got.sort()).toEqual(results)
    expect(Object.keys(shopOn(t).owned)).toHaveLength(results.filter((r) => r === 'ok').length)
  }
})

test('저장됐는데 답을 잃으면 산 것으로 알고 값은 한 번만 낸다', async () => {
  const t = setup({ row: richRow(1200) })
  await t.account.start()
  t.account.finish(played(1))
  const { save } = t.api
  let lost = true
  t.api.save = async (...a) => { const r = await save(...a); if (lost) { lost = false; throw new Error('lost') } return r }
  expect(await t.account.buy('trainer:florist')).toBe('ok')
  expect(balance(t.view().shop, NO_PASS)).toBe(800)
  await vi.advanceTimersByTimeAsync(3000)
  expect(shopOn(t)).toEqual({ dust: 1300, owned: { 'trainer:florist': [500, 'dust'] } })
  expect(t.view().unsent).toBe(false)
})

test('끊겨 있으면 사지 못하고, 나중에 저절로 사지지 않는다', async () => {
  const t = setup({ row: richRow(900) })
  await t.account.start()
  t.server.down = true
  expect(await t.account.buy('trainer:florist')).toBe('off')
  // 저장을 보낸 뒤에 끊기면 샀는지 모른다.
  t.server.down = false
  t.api.save = async () => { t.server.down = true; throw new Error('fetch failed') }
  expect(await t.account.buy('trainer:florist')).toBe('lost')
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(3000)
  expect(shopOn(t).owned).toEqual({})
  const off = setup({ row: richRow(900), cache: { ...mine, unsent: false } })
  off.server.down = true
  await off.account.start()
  expect(await off.account.buy('trainer:florist')).toBe('off')
})

test('사는 중에 로그아웃하면 다음 사람에게 들어가지 않는다', async () => {
  const t = setup({ row: richRow(900) })
  await t.account.start()
  let free = () => {}
  const { save } = t.api
  t.api.save = (...a) => new Promise((done) => (free = () => done(save(...a))))
  const buying = t.account.buy('trainer:florist')
  await flush()
  await t.account.signOut(true)
  free()
  expect(await buying).toBe('lost')
  expect(t.view().shop).toEqual(NO_SHOP)
  expect(t.items.has('pft:shop')).toBe(false)
})

test('쓰는 것을 바꾸면 계정에 저장되고, 처음 고른 트레이너는 그대로다', async () => {
  const t = setup({ row: richRow(0, { 'trainer:florist': [500, 'dust'] }) })
  await t.account.start()
  t.browser.now = { ...t.browser.now, wear: { ...NO_WEAR, trainer: 'florist' } }
  t.account.changed()
  await vi.advanceTimersByTimeAsync(1000)
  expect(t.server.row!.data).toMatchObject({ trainer: 'girl', wear: { trainer: 'florist' } })
  const there = setup({ row: t.server.row })
  await there.account.start()
  expect(there.browser.now).toMatchObject({ trainer: 'girl', wear: { trainer: 'florist' } })
})

const guestShop = (dust: number) => JSON.stringify({ dust, owned: {} })

test('가입하는 동안 다른 탭에서 손님으로 산 것도 계정으로 옮겨진다', async () => {
  const t = setup()
  t.items.set('pft:shop', guestShop(600))
  await t.account.start()
  expect(t.view().state).toBe('new')
  const other = t.tab(false)
  await other.start()
  expect(await other.buy('trainer:florist')).toBe('ok')
  await t.account.create('새벽산책')
  expect((t.server.row!.data as Data).shop.owned).toHaveProperty('trainer:florist')
  expect(t.view().shop.owned).toHaveProperty('trainer:florist')
})

test('브라우저에 읽히기만 하고 적히지 않으면 이 탭의 것을 잃지 않는다', async () => {
  const t = setup({ uid: null, session: false })
  t.items.set('pft:shop', guestShop(600))
  await t.account.start()
  t.store.setItem = () => { throw new Error('QuotaExceededError') }
  expect(await t.account.buy('trainer:florist')).toBe('ok')
  t.account.give(100)
  expect(t.view().shop).toMatchObject({ dust: 700, owned: { 'trainer:florist': [500, 'dust'] } })
})

test('손님이 다른 탭에서 써서 못 사면 남은 것을 바로 보인다', async () => {
  const t = setup({ uid: null, session: false })
  t.items.set('pft:shop', guestShop(600))
  const other = t.tab(false)
  await t.account.start()
  await other.start()
  await t.account.buy('trainer:florist')
  expect(await other.buy('trainer:professor')).toBe('poor')
  expect(other.view().shop.owned).toHaveProperty('trainer:florist')
})

test('지워진 계정에서 사면 보내지 않았으니 사지 못했다고 알린다', async () => {
  const t = setup({ row: richRow(600) })
  await t.account.start()
  t.server.row = null
  expect(await t.account.buy('trainer:florist')).toBe('off')
})

const climbed = (xp: number, got = 0) => ({ ...NO_PASS, xp, got })
const passRow = (xp: number, got = 0, shop: Shop = NO_SHOP) => ({ nickname: '밤톨이', data: { ...saved('KeyX'), pass: climbed(xp, got), shop } })
const dataOn = (t: ReturnType<typeof setup>) => t.server.row!.data as Data

test('보상을 받으면 계정에 저장되고, 저장된 뒤에만 받은 것이 된다', async () => {
  const t = setup({ row: passRow(10_000) })
  await t.account.start()
  let free = () => {}
  const { save } = t.api
  t.api.save = (...a) => new Promise((done) => (free = () => done(save(...a))))
  const claiming = t.account.claim()
  await flush()
  expect(t.view().pass.got).toBe(0)
  free()
  expect(await claiming).toBe('ok')
  expect(dataOn(t).pass.got).toBe(10)
  expect(Object.keys(dataOn(t).shop.owned).sort()).toEqual(['face:raichu-2', 'face:sylveon-1', 'shiny:charizard', 'title:sprout'])
  expect(t.view()).toMatchObject({ pass: dataOn(t).pass, shop: dataOn(t).shop })
  expect([scales(t.view().shop, t.view().pass), balance(t.view().shop, t.view().pass)]).toEqual([60, 90])
  const there = setup({ row: t.server.row })
  await there.account.start()
  expect(there.view().pass.got).toBe(10)
})

test('두 컴퓨터가 함께 받아도 한 번만 받는다', async () => {
  const t = setup({ row: passRow(9000) })
  const other = t.tab(true)
  await t.account.start()
  await other.start()
  together(t)
  expect(await Promise.all([t.account.claim(), other.claim()])).toEqual(['ok', 'ok'])
  for (const v of [t.view(), other.view()]) expect([v.pass.got, scales(v.shop, v.pass), balance(v.shop, v.pass)]).toEqual([9, 60, 90])
})

test('저장됐는데 답을 잃어도 받은 것으로 알고 한 번만 받는다', async () => {
  const t = setup({ row: passRow(9000) })
  await t.account.start()
  const { save } = t.api
  let lost = true
  t.api.save = async (...a) => { const r = await save(...a); if (lost) { lost = false; throw new Error('lost') } return r }
  expect(await t.account.claim()).toBe('ok')
  expect(t.view().pass.got).toBe(9)
  expect(t.server.saves).toHaveLength(1)
})

test('못 보낸 판의 경험치까지 더해 받는다', async () => {
  const t = setup({ row: passRow(900) })
  await t.account.start()
  t.account.finish(played(1))
  expect(passXp(t.view().pass)).toBeGreaterThanOrEqual(1000)
  expect(await t.account.claim()).toBe('ok')
  expect(t.view()).toMatchObject({ unsent: false, pass: { got: 1 } })
  expect(dataOn(t).pass).toEqual(t.view().pass)
})

test('끊겨 있으면 받지 못하고, 나중에 저절로 받아지지 않는다', async () => {
  const t = setup({ row: passRow(9000) })
  await t.account.start()
  t.server.down = true
  expect(await t.account.claim()).toBe('off')
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(3000)
  expect([dataOn(t).pass.got, t.view().pass.got]).toEqual([0, 0])
})

test('받는 중에 로그아웃하면 다음 사람에게 들어가지 않는다', async () => {
  const t = setup({ row: passRow(9000) })
  await t.account.start()
  let free = () => {}
  const { save } = t.api
  t.api.save = (...a) => new Promise((done) => (free = () => done(save(...a))))
  const claiming = t.account.claim()
  await flush()
  await t.account.signOut(true)
  free()
  expect(await claiming).toBe('lost')
  expect(t.view()).toMatchObject({ pass: NO_PASS, shop: NO_SHOP })
  expect(t.items.has('pft:pass')).toBe(false)
})

test('손님이 받고 하트비늘로 산 것은 가입할 때 한 번만 옮겨진다', async () => {
  const t = setup()
  t.items.set('pft:pass', JSON.stringify(climbed(9000)))
  const guest = t.tab(false)
  expect(await guest.claim()).toBe('ok')
  expect(await guest.buy('face:mimikyu-1')).toBe('ok')
  // 이미 받았으면 그대로다.
  expect(await guest.claim()).toBe('ok')
  await t.account.start()
  await t.account.create('새벽산책')
  const { shop, pass } = dataOn(t)
  expect([pass.got, scales(shop, pass), balance(shop, pass)]).toEqual([9, 40, 90])
  expect(shop.owned).toMatchObject({ 'face:raichu-2': [0, 1], 'face:mimikyu-1': [20, 1] })
  expect(t.tab(false).view()).toMatchObject({ pass: NO_PASS, shop: NO_SHOP })
})

test('더 새로운 시즌의 패스가 있는 계정에서는 받지 않는다', async () => {
  const later = { season: PASS.season + 1, xp: 5000, got: 2, more: 1 }
  const t = setup({ row: { nickname: '밤톨이', data: { ...saved('KeyX'), pass: later } } })
  await t.account.start()
  for (let i = 0; i < 5; i++) { t.account.finish(played(1)); vi.advanceTimersByTime(1) }
  expect(await t.account.claim()).toBe('off')
  expect(dataOn(t)).not.toHaveProperty('shop.owned.face:raichu-2')
  await vi.advanceTimersByTimeAsync(3000)
  expect(dataOn(t).pass).toEqual(later)
  expect(dataOn(t).shop.owned).toEqual({})
})

test('시험 도구로 로그인한 계정에 모든 물건을 넣고, 이미 산 것은 낸 값이 남는다', async () => {
  const t = setup({ row: richRow(900, { 'trainer:florist': [500, 'dust'] }) })
  await t.account.start()
  expect(await t.account.ownAll()).toBe('ok')
  expect(Object.keys(shopOn(t).owned).sort()).toEqual(GOODS.map((g) => g.id).sort())
  expect(shopOn(t).owned['trainer:florist']).toEqual([500, 'dust'])
  expect(balance(t.view().shop, t.view().pass)).toBe(400)
  expect(new TextEncoder().encode(JSON.stringify(dataOn(t))).length).toBeLessThan(16384)
})

test('손님이 받는 중에 브라우저가 물건을 저장하지 못하면, 다시 켰을 때 다시 받을 수 있다', async () => {
  const t = setup({ uid: null, session: false })
  t.items.set('pft:pass', JSON.stringify({ ...NO_PASS, xp: 9_200 }))
  await t.account.start()
  t.account.skip()
  const write = t.store.setItem
  t.store.setItem = (k, v) => { if (k === 'pft:shop') throw new Error('QuotaExceededError'); write(k, v) }
  await t.account.claim()
  t.store.setItem = write
  const again = t.tab(false)
  await again.start()
  await again.claim()
  expect(Object.keys(again.view().shop.owned)).toContain('face:raichu-2')
})

test('끊긴 동안 스무 판 넘게 하고 첫 저장의 답을 잃어도 한 번만 더해진다', async () => {
  const t = setup({ row: richRow(0) })
  await t.account.start()
  t.server.down = true
  for (let i = 0; i < 25; i++) { t.account.finish(played(1)); await vi.advanceTimersByTimeAsync(1) }
  const save = t.api.save
  t.api.save = async (...a) => { await save(...a); t.api.save = save; throw new Error('답을 잃음') }
  t.server.down = false
  t.account.online()
  await vi.advanceTimersByTimeAsync(5000)
  t.account.online()
  await vi.advanceTimersByTimeAsync(5000)
  expect(shopOn(t).dust).toBe(2500)
})

test('손님의 패스가 더 새로운 시즌의 것이면 옛 탭이 덮지 않는다', async () => {
  const t = setup({ uid: null, session: false })
  const later = JSON.stringify({ season: PASS.season + 1, xp: 9000, got: 2 })
  t.items.set('pft:pass', later)
  await t.account.start()
  t.account.skip()
  t.account.finish(played(1))
  expect(t.items.get('pft:pass')).toBe(later)
  expect(JSON.parse(t.items.get('pft:shop')!).dust).toBe(100)
})
