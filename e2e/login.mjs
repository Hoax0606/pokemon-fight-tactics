// 로그인: 가짜 서버 응답으로 처음부터 끝까지. 진짜 Google 창은 사람이 확인한다.
import { chromium } from 'playwright-core'
import { lobby, menu, ok, reconnect, shot } from './common.mjs'

const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] })
const errs = new Set()
const UID = '11111111-1111-4111-8111-111111111111'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'x@example.com', app_metadata: { providers: ['email'] }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const session = (google) => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated' })}.sig`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: { ...user, app_metadata: { providers: google ? ['email', 'google'] : ['email'] } } }
}

/** 새 브라우저 하나와 그 서버. db 를 넘기면 다른 컴퓨터에서 같은 계정을 쓰는 것과 같다. */
async function visitor(db = { row: null, taken: [], saves: 0, down: false, cancel: false, calls: 0, google: false, users: {} }) {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } })
  await c.addInitScript(() => { localStorage.setItem('pft:e2e-login', '1'); const wait = setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 2800 ? 0 : ms, ...a) })
  await c.route('https://account.invalid/**', async (r) => {
    const q = r.request(), url = new URL(q.url()), path = url.pathname
    db.calls++
    if (db.down) return r.abort()
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    const json = (body, status = 200) => r.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) })
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    if (path === '/auth/v1/authorize') {
      db.provider = url.searchParams.get('provider'); if (!db.cancel) db.google = true
      const to = `${url.searchParams.get('redirect_to')}?${db.cancel ? 'error=access_denied&error_description=no' : 'code=abc'}`
      return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` })
    }
    if (path === '/auth/v1/user/identities/authorize') return json({ url: `https://account.invalid/auth/v1/authorize?${url.searchParams}` })
    if (path === '/auth/v1/signup') {
      const { email, password } = q.postDataJSON()
      if (db.users[email]) return json({ error_code: 'user_already_exists', msg: 'User already registered' }, 422)
      db.users[email] = password
      return json(session(db.google))
    }
    if (path === '/auth/v1/token') {
      const { email, password } = q.postDataJSON()
      if (url.searchParams.get('grant_type') === 'password' && db.users[email] !== password) return json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
      return json(session(db.google))
    }
    if (path === '/auth/v1/logout') return r.fulfill({ status: 204, headers })
    if (path === '/auth/v1/settings') return json({})
    if (path === '/auth/v1/user') return json(user)
    if (path === '/rest/v1/rpc/delete_me') { db.row = null; db.deleted = true; return r.fulfill({ status: 204, headers }) }
    if (path === '/rest/v1/profiles') {
      if (db.slow) await new Promise((f) => setTimeout(f, 3500))
      if (q.method() === 'GET') return json(db.row ? [db.row] : [])
      const body = q.postDataJSON()
      if (q.method() === 'POST') {
        if (db.taken.includes(body.nickname)) return json({ code: '23505', message: 'duplicate key value violates unique constraint "profiles_nickname"' }, 409)
        db.row = { nickname: body.nickname, data: body.data }
        return r.fulfill({ status: 201, headers })
      }
      const { rev } = db.row.data
      if (url.searchParams.get('data->>rev') !== (rev ? `eq.${rev}` : 'is.null')) return json([])
      db.saves++; db.row.data = body.data
      return json([{ id: UID }])
    }
    return json({ message: path }, 404)
  })
  const p = await c.newPage()
  p.on('pageerror', (e) => errs.add(`PAGE ${e.message}`))
  await p.goto(process.env.URL)
  await p.locator('.boot').waitFor({ state: 'detached' })
  return { c, p, db, read: (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k) }
}
const step = async (name, f) => { try { await f() } catch (e) { ok(`${name}: ${e.message.split('\n')[0]}`, false) } }
const button = (p, name) => p.getByRole('button', { name, exact: true })
const age = (p) => p.getByLabel('만 14세 이상입니다')
const profile = (p) => p.getByRole('button', { name: /^프로필/ }).click()
const rebind = async (p, label, key) => { await p.locator('.settings').getByRole('button', { name: new RegExp(label) }).click(); await p.keyboard.press(key) }

await step('로그인 없이', async () => {
  const { c, p, db } = await visitor()
  await p.locator('.login').waitFor(); await shot(p, 'login-start')
  ok('첫 화면은 로그인 방법 고르기', (await button(p, 'Google로 시작').isVisible()) && (await p.getByLabel('비밀번호', { exact: true }).isVisible()))
  await button(p, '로그인 없이 하기').click(); await p.locator('.pick-trainer').waitFor(); await shot(p, 'login-pick')
  ok('트레이너를 고르기 전에는 시작할 수 없음', await p.locator('.pick-trainer button').isDisabled()); await lobby(p)
  ok('로그인 없이 하면 서버를 부르지 않음', db.calls === 0)
  await p.reload(); await p.locator('.boot').waitFor({ state: 'detached' })
  ok('다음에는 바로 로비', await p.locator('.lobby').isVisible()); await shot(p, 'login-guest')
  await button(p, '로그인').click(); ok('로비에서 로그인할 수 있음', await button(p, 'Google로 시작').isVisible())
  db.down = true; await button(p, 'Google로 시작').click(); await p.locator('.login-error:not(:empty)').waitFor()
  ok('서버가 멈췄으면 게임을 떠나지 않고 알림', p.url() === process.env.URL); await shot(p, 'login-down')
  db.down = false; db.cancel = true; await button(p, 'Google로 시작').click(); await p.getByText('로그인하지 못했습니다').waitFor()
  ok('취소하고 돌아오면 이유를 알리고 주소를 정리', p.url() === process.env.URL && db.provider === 'google')
  await p.locator('.boot').waitFor({ state: 'detached' }); await button(p, '로그인 없이 하기').click(); await menu(p, 'AI 대전')
  ok('손님도 AI 대전', await p.locator('.game').isVisible()); await c.close()
})

await step('처음 로그인', async () => {
  const one = await visitor(); const { p, db } = one
  await button(p, '로그인 없이 하기').click(); await lobby(p); await profile(p)
  ok('손님의 프로필에는 계정 칸이 없음', (await p.locator('.profile-dialog').isVisible()) && !(await p.locator('.account').count())); await p.keyboard.press('Escape'); await button(p, '설정').click()
  await rebind(p, '상점 새로고침', 'z'); await p.keyboard.press('Escape')
  await button(p, '로그인').click(); await button(p, 'Google로 시작').click(); await p.getByLabel(/다른 사람에게/).waitFor(); await p.locator('.boot').waitFor({ state: 'detached' })
  ok('주소에 로그인 값이 남지 않음', p.url() === process.env.URL); await shot(p, 'login-name')
  await p.getByLabel(/다른 사람에게/).fill('초록모자'); await button(p, '이 이름으로 시작').click(); ok('Google로 처음 오면 만 14세 이상에 체크해야 가입됨', !db.row && (await age(p).evaluate((e) => e.validity.valueMissing && e === document.activeElement))); await age(p).check()
  await p.getByLabel(/다른 사람에게/).fill('a!'); await button(p, '이 이름으로 시작').click(); await p.getByText('2~12자로 정해').waitFor()
  db.taken = ['밤톨이']; await p.getByLabel(/다른 사람에게/).fill('밤톨이'); await button(p, '이 이름으로 시작').click(); await p.getByText('이미 다른 사람이').waitFor()
  ok('겹치면 쓴 이름을 남겨 둠', (await p.getByLabel(/다른 사람에게/).inputValue()) === '밤톨이')
  await p.setViewportSize({ width: 1920, height: 1080 }); await shot(p, 'login-taken'); await p.setViewportSize({ width: 1280, height: 720 })
  await p.getByLabel(/다른 사람에게/).fill('새벽에걷는초록모자들아'); await p.keyboard.press('Enter'); await p.locator('.pick-trainer').waitFor(); ok('손님 때 골랐어도 계정은 새로 고름', true)
  await lobby(p); await p.waitForTimeout(1500); ok('고른 트레이너가 계정에 저장됨', db.row.data.trainer === 'boy'); db.saves = 0
  ok('쓰던 단축키가 계정으로 옮겨짐', db.row.data.keys.reroll === 'KeyZ' && db.row.nickname === '새벽에걷는초록모자들아'); await shot(p, 'login-lobby')

  const two = await visitor(db); await button(two.p, 'Google로 시작').click(); await two.p.locator('.lobby').waitFor(); ok('다른 컴퓨터에서는 다시 묻지 않음', true); await two.p.locator('.boot').waitFor({ state: 'detached' })
  ok('다른 컴퓨터에서도 같은 단축키', (await two.read('pft:settings')).keys.reroll === 'KeyZ')
  await button(two.p, '설정').click(); await shot(two.p, 'login-settings'); await rebind(two.p, '상점 새로고침', 'x'); await two.p.waitForTimeout(1500)
  ok('바꾸면 계정에 한 번 저장', db.row.data.keys.reroll === 'KeyX' && db.saves === 1); await two.c.close()

  await p.reload(); await p.locator('.boot').waitFor({ state: 'detached' }); await p.waitForFunction(() => JSON.parse(localStorage['pft:settings']).keys.reroll === 'KeyX')
  ok('계정 값이 브라우저 값을 이김', true)
  await menu(p, 'AI 대전'); db.down = true; await p.reload(); await reconnect(p)
  ok('서버가 멈춰도 하던 판으로 돌아옴', await p.locator('.game').isVisible())
  await p.evaluate(() => localStorage.removeItem('pft:match')); await p.reload(); await p.locator('.boot').waitFor({ state: 'detached' })
  ok('서버가 멈춰도 바로 로비', await p.locator('.lobby').isVisible())
  await button(p, '설정').click(); await rebind(p, '상점 새로고침', 'v'); await p.keyboard.press('Escape')
  await profile(p); await button(p, '다시 연결').waitFor({ timeout: 40000 }); await shot(p, 'login-offline'); db.down = false; await button(p, '다시 연결').click(); await p.waitForTimeout(1500)
  ok('연결되면 못 보낸 것을 보냄', db.row.data.keys.reroll === 'KeyV')
  await button(p, '로그아웃').click(); await p.locator('.account').waitFor({ state: 'detached' }); await p.keyboard.press('Escape')
  ok('로그아웃하면 손님', (await button(p, '로그인').isVisible()) && (await p.evaluate(() => localStorage.getItem('pft:session') === null)))

  await button(p, '로그인').click(); await button(p, 'Google로 시작').click(); await lobby(p); await p.locator('.boot').waitFor({ state: 'detached' }); await profile(p)
  p.once('dialog', (d) => d.dismiss()); await button(p, '계정 삭제').click(); ok('삭제를 취소하면 그대로', !db.deleted)
  p.once('dialog', (d) => d.accept()); await button(p, '계정 삭제').click(); await p.locator('.account').waitFor({ state: 'detached' }); await p.keyboard.press('Escape')
  ok('삭제하면 시작 화면', db.deleted && (await p.locator('.login').isVisible())); await one.c.close()
})
await step('전적', async () => {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }); const p = await c.newPage(); p.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); p.on('dialog', (d) => d.accept())
  await c.addInitScript(() => { localStorage['pft:settings'] ??= '{"trainer":"girl"}' })
  await p.goto(process.env.URL); await p.locator('.boot').waitFor({ state: 'detached' }); if (await button(p, '로그인 없이 하기').count()) await button(p, '로그인 없이 하기').click()
  await profile(p); ok('처음에는 끝낸 판이 없음', await p.getByText('아직 끝낸 판이 없습니다').isVisible()); await shot(p, 'profile-empty'); await p.keyboard.press('Escape')
  await menu(p, 'AI 대전'); await button(p, '설정').click(); await button(p, '기권하고 나가기').click(); await lobby(p); await profile(p)
  ok('기권한 판은 한 번만, 8위로 남음', (await p.locator('.record ol > li').count()) === 1 && (await p.locator('.record ol > li b').innerText()) === '8위'); await p.keyboard.press('Escape')
  await p.evaluate(() => { const ids = ['dragonite', 'charizard', 'blastoise', 'venusaur', 'kingdra', 'raichu', 'chandelure', 'palkia', 'jynx', 'lopunny']; localStorage['pft:career'] = JSON.stringify({ places: [6, 5, 4, 5, 3, 2, 2, 1], recent: Array.from({ length: 20 }, (_, i) => ({ at: Date.now() - i * 5e7, place: (i * 5) % 8 + 1, team: ids.slice(0, i ? 10 - (i % 5) : 10).map((id, j) => [id, (j + i) % 3 + 1]) })) }) })
  await p.reload(); await p.locator('.boot').waitFor({ state: 'detached' }); await profile(p); await shot(p, 'profile'); ok('새로고침해도 전적이 남음', (await p.locator('.record ol > li').count()) === 20)
  const wide = await p.locator('.profile-dialog .dialog-body').evaluate((e) => e.scrollWidth - e.clientWidth); ok(`옆으로 넘치지 않음 ${wide}`, wide <= 0)
  await p.setViewportSize({ width: 1920, height: 1080 }); await shot(p, 'profile-1080'); await c.close()
})
const type = async (p, ...values) => { for (const [i, v] of values.entries()) await p.locator('.login input').nth(i).fill(v); await p.keyboard.press('Enter') }
await step('아이디로 가입', async () => {
  const { c, p, db } = await visitor()
  const says = (t) => p.locator('.login-error', { hasText: t }).waitFor()
  db.users['bamtol@id.pft.invalid'] = 'dotori1234'
  await type(p, 'bamtol', 'wrong'); await says('맞지 않습니다'); await shot(p, 'login-wrong')
  ok('틀려도 쓴 아이디는 남음', (await p.locator('.login input').first().inputValue()) === 'bamtol')
  await button(p, '회원가입').click(); ok('가입으로 바꾸면 앞의 오류를 지움', !(await p.locator('.login-error').textContent()))
  await type(p, 'bamtol', 'dotori1234', 'dotori1234'); ok('만 14세 이상에 체크하지 않으면 가입을 보내지 않음', await age(p).evaluate((e) => e.validity.valueMissing && e === document.activeElement) && !(await p.locator('.login-error').textContent()))
  await p.keyboard.press('Space'); await p.keyboard.press('Enter'); await says('이미'); await shot(p, 'login-join')
  const box = await p.locator('.login > .px').boundingBox(); ok(`가입 창이 720p 화면 안에 있음 ${Math.round(box.y + box.height)}`, box.y >= 0 && box.y + box.height <= 692)
  await p.setViewportSize({ width: 1920, height: 1080 }); await shot(p, 'login-join-1080'); await p.setViewportSize({ width: 1280, height: 720 })
  await type(p, 'Chorok_1', 'dotori1234', 'dotori1234'); await p.getByLabel(/다른 사람에게/).waitFor(); ok('아이디로 가입하면 닉네임에서 또 묻지 않음', !(await age(p).count()))
  ok('아이디는 소문자로, 이메일이 아닌 주소로 가입', db.users['chorok_1@id.pft.invalid'] === 'dotori1234')
  await p.getByLabel(/다른 사람에게/).fill('초록모자'); await p.keyboard.press('Enter'); await lobby(p)
  await profile(p); await shot(p, 'login-link')
  db.cancel = true; await button(p, 'Google 연결').click(); await p.getByText('Google을 연결하지 못했습니다').waitFor(); await p.locator('.boot').waitFor({ state: 'detached' }); await shot(p, 'login-link-failed')
  ok('연결을 그만둬도 로그인한 채', (await p.locator('.user', { hasText: '초록모자' }).isVisible()) && p.url() === process.env.URL)
  db.cancel = false; await profile(p); await button(p, 'Google 연결').click(); await p.waitForURL((u) => !u.search); await p.locator('.boot').waitFor({ state: 'detached' }); await profile(p); await p.getByText('Google 연결됨').waitFor()
  ok('연결하면 단추가 사라짐', !(await button(p, 'Google 연결').count())); await shot(p, 'login-linked')
  await button(p, '로그아웃').click(); await p.locator('.account').waitFor({ state: 'detached' }); ok('로그아웃해도 초점이 창에 남음', await p.locator('.profile-dialog .close').evaluate((e) => e === document.activeElement)); await p.keyboard.press('Escape')
  ok('로그아웃하면 로비', await p.locator('.lobby').isVisible())
  await button(p, '로그인').click(); await type(p, 'chorok_1', 'dotori1234'); await p.locator('.user', { hasText: '초록모자' }).waitFor(); ok('아이디로 다시 로그인', true)
  await c.close()
})
await step('돌아올 때', async () => {
  const { c, p } = await visitor({ row: { nickname: '밤톨이', data: { trainer: 'girl' } }, taken: [], saves: 0, calls: 0, users: {}, slow: true })
  await c.addInitScript(() => { window.seen = []; new MutationObserver(() => { const l = document.querySelector('.login'); if (l) window.seen.push(l.innerText) }).observe(document, { childList: true, subtree: true }) })
  await button(p, 'Google로 시작').click(); await p.locator('.user', { hasText: '밤톨이' }).waitFor()
  const seen = await p.evaluate(() => window.seen); ok(`Google에서 돌아오면 로그인 창 없이 로비 ${seen.length}`, !seen.length); await c.close()
})
ok(`오류 없음 ${[...errs]}`, !errs.size)
await b.close()
