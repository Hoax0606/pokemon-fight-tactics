import { createClient, isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { type Api, type Data, type Entered, SESSION } from './account'
import { PROJECT } from './config'

/** Supabase 는 이메일로만 가입을 받아 아이디를 주소 모양으로 바꾼다. .invalid 는 아무도 가질 수 없는 주소다 (supabase/password.sql). */
const address = (id: string) => `${id}@id.pft.invalid`
const REFUSED: Record<string, Entered> = {
  user_already_exists: 'taken',
  email_exists: 'taken',
  invalid_credentials: 'wrong',
  weak_password: 'weak',
  over_request_rate_limit: 'busy',
}
const google = () => ({ provider: 'google' as const, options: { redirectTo: `${location.origin}/`, queryParams: { prompt: 'select_account' } } })

/** 답이 없는 요청을 끊는 시간(ms) */
const TIMEOUT = 10_000
const limited: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(TIMEOUT)]) : AbortSignal.timeout(TIMEOUT) })

const db = createClient(PROJECT.url, PROJECT.key, {
  auth: { flowType: 'pkce', detectSessionInUrl: true, storageKey: SESSION },
  global: { fetch: limited },
})

/** 로그인 창이 주소에 남긴 값을 지운다. 남겨 두면 새로고침할 때 또 로그인하려 한다. */
function tidy() {
  const url = new URL(location.href)
  for (const k of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(k)
  if (url.hash.includes('error=')) url.hash = ''
  history.replaceState(history.state, '', url)
}

const must = ({ error }: { error: unknown }) => {
  if (error) throw error
}

export const client: Api = {
  async session() {
    const first = await db.auth.initialize()
    const { data, error } = await db.auth.getSession()
    if (data.session) {
      tidy()
      return data.session.user.id
    }
    for (const e of [first.error, error]) if (isAuthRetryableFetchError(e)) throw e
    tidy()
    return null
  },
  async alive() {
    const r = await limited(`${PROJECT.url}/auth/v1/settings`, { headers: { apikey: PROJECT.key } })
    if (!r.ok) throw new Error(`auth ${r.status}`)
  },
  async signIn() {
    must(await db.auth.signInWithOAuth(google()))
  },
  async enter(id, password, join) {
    const who = { email: address(id), password }
    const { data, error } = join ? await db.auth.signUp(who) : await db.auth.signInWithPassword(who)
    const refused = isAuthError(error) && REFUSED[error.code ?? '']
    if (refused) return refused
    must({ error })
    // 이메일 확인이 켜져 있으면 가입만 되고 들어가지 못한다. Supabase 설정이 잘못된 것이다.
    if (!data.session) throw new Error('no session')
    return 'ok'
  },
  async link() {
    must(await db.auth.linkIdentity(google()))
  },
  async google() {
    const { data } = await db.auth.getSession()
    return !!data.session?.user.app_metadata.providers?.includes('google')
  },
  async signOut() {
    must(await db.auth.signOut({ scope: 'local' }))
  },
  async load(uid) {
    const r = await db.from('profiles').select('nickname, data').eq('id', uid).maybeSingle()
    must(r)
    return r.data
  },
  async create(id, nickname, data) {
    const { error } = await db.from('profiles').insert({ id, nickname, data })
    if (error?.code === '23505') return error.message.includes('profiles_nickname') ? 'taken' : 'exists'
    if (error?.code === '23503') return 'gone'
    must({ error })
    return 'ok'
  },
  async save(uid, data: Data, rev) {
    const mine = db.from('profiles').update({ data }).eq('id', uid)
    // 권한에 막히거나 그사이 다른 곳에서 저장했으면 오류 없이 0줄이 바뀐다. 바뀐 줄을 돌려받아 확인한다.
    const r = await (rev === null ? mine.is('data->>rev', null) : mine.eq('data->>rev', rev)).select('id')
    must(r)
    if (r.data?.length) return 'ok'
    const now = await db.from('profiles').select('rev:data->>rev').eq('id', uid).maybeSingle()
    must(now)
    return !now.data ? 'gone' : now.data.rev === data.rev ? 'ok' : 'late'
  },
  async remove() {
    must(await db.rpc('delete_me'))
  },
}
