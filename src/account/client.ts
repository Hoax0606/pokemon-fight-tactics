import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { type Api, SESSION, type Saved } from './account'
import { PROJECT } from './config'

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
  async signIn(provider) {
    must(
      await db.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${location.origin}/`, ...(provider === 'google' && { queryParams: { prompt: 'select_account' } }) },
      }),
    )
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
  async save(uid, data: Saved) {
    // 권한에 막히면 오류 없이 0줄이 바뀐다. 바뀐 줄을 돌려받아 확인한다.
    const r = await db.from('profiles').update({ data }).eq('id', uid).select('id')
    must(r)
    return r.data?.length ? 'ok' : 'gone'
  },
  async remove() {
    must(await db.rpc('delete_me'))
  },
}
