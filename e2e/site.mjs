// 시즌 정보 사이트(/info/)를 본다.
import { chromium } from 'playwright-core'
import { ok, shot } from './common.mjs'
const URL_ = new URL('info/', process.env.URL).href
const b = await chromium.launch({ channel: 'chrome' })
const errs = new Set(), asked = new Set()
const open = async (width, height, more = {}) => {
  const p = await (await b.newContext({ viewport: { width, height }, ...more })).newPage()
  p.on('pageerror', (e) => errs.add(e.message)); p.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 200))); p.on('request', (r) => asked.add(r.url()))
  await p.goto(URL_); await p.locator('h1').waitFor(); return p
}
const go = async (p, hash) => { await p.evaluate((h) => { location.hash = h }, hash); await p.waitForTimeout(150) }
const h1 = (p) => p.locator('h1').innerText()
const PAGES = [['list', '#/pokemon'], ['one', '#/pokemon/charizard'], ['synergy', '#/synergy'], ['items', '#/items'], ['credits', '#/credits']]

const p = await open(1280, 720)
ok('들어오면 63마리이 보임', (await p.locator('.cards a').count()) === 63)
ok('게임의 3D 파일과 로그인 서버를 부르지 않음', ![...asked].some((u) => /Board|client-|supabase/.test(u)))
await p.fill('input', '공간절단'); ok('기술 이름으로 찾음', (await p.locator('.cards b').allInnerTexts()).join() === '펄기아')
await p.fill('input', '없는이름'); ok('없으면 없다고 알림', await p.locator('.none').isVisible()); await p.fill('input', '')
await p.getByRole('button', { name: '기술 보기' }).click(); ok('기술 보기에 설명이 다 나옴', (await p.locator('.rows .skill p').count()) === 63)
await p.getByRole('button', { name: '드래곤' }).click(); const dragons = await p.locator('.rows a').count()
await p.locator('.rows a').last().click(); await p.locator('.one').waitFor(); ok('포켓몬으로 가면 초점이 제목에', await p.evaluate(() => document.activeElement.tagName === 'H1'))
ok('탭 이름이 포켓몬 이름', (await p.title()).startsWith(await h1(p)))
await p.goBack(); await p.locator('.rows').first().waitFor(); ok('돌아오면 고른 것이 그대로', (await p.locator('.rows a').count()) === dragons && dragons < 63)
await p.getByRole('button', { name: '드래곤' }).click(); await p.evaluate(() => scrollTo(0, 2500)); await p.waitForTimeout(100); await p.locator('.rows a').nth(24).click({ force: true }); await p.locator('.one').waitFor(); const top = await p.evaluate(() => scrollY)
await p.goBack(); await p.locator('.rows').first().waitFor(); ok('돌아오면 보던 자리', top === 0 && (await p.evaluate(() => scrollY)) > 1500)

const ids = await p.locator('.rows a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))); let bad = []
for (const id of ids) { await p.evaluate((h) => { location.hash = h }, id); await p.waitForFunction((h) => location.hash === h && document.querySelector('.one'), id); if (/undefined|NaN|[{}]/.test(await p.locator('main').innerText()) || (await p.locator('.stats td').count()) !== 27) bad.push(id) }
ok(`63쪽 모두 값이 있음 ${bad}`, ids.length === 63 && !bad.length)
await go(p, '#/pokemon/charizard'); await p.locator('.pair h3 a').first().click(); await p.waitForTimeout(150)
ok('시너지로 가면 그 타입 자리', await p.evaluate(() => { const y = document.querySelector('#fire').getBoundingClientRect().top; return y >= 60 && y < 120 }))
ok('시너지 18개와 단계', (await p.locator('.synergy').count()) === 18 && (await p.locator('.synergy .tiers').count()) === 18)
const fireTop = () => p.evaluate(() => document.querySelector('#fire').getBoundingClientRect().top)
await p.evaluate(() => scrollTo(0, 3000)); await p.locator('.picks a[href="#/synergy/fire"]').evaluate((a) => a.click()); await p.waitForTimeout(150); ok('같은 타입을 다시 눌러도 그 자리로', (await fireTop()) >= 60 && (await fireTop()) < 120)
await p.locator('#ghost .faces a').first().scrollIntoViewIfNeeded(); const was0 = await p.evaluate(() => scrollY); await p.locator('#ghost .faces a').first().focus(); await p.keyboard.press('Enter'); await p.locator('.one').waitFor(); await p.goBack(); await p.locator('.synergy').first().waitFor(); await p.waitForTimeout(150)
ok('시너지에서도 보던 자리와 초점으로 돌아옴', Math.abs((await p.evaluate(() => scrollY)) - was0) < 60 && (await p.evaluate(() => document.activeElement.matches('.faces a'))))
await go(p, '#/items'); ok('완성품 36개', (await p.locator('.made li').count()) === 36)
await p.locator('.recipes thead button').first().click(); ok('재료를 고르면 여덟 가지', (await p.locator('.made li').count()) === 8)
await p.locator('.recipes tbody td button').nth(1).click(); ok('완성품을 고르면 하나', (await p.locator('.made h3').allInnerTexts()).join() === '기합의머리띠')
await p.getByRole('button', { name: '모두 보기' }).click(); ok('모두 보기', (await p.locator('.made li').count()) === 36); ok('모두 보기를 눌러도 초점이 남음', await p.evaluate(() => document.activeElement.tagName === 'H2'))
await go(p, '#/pokemon/none'); ok('모르는 주소는 목록', (await h1(p)) === '시즌 1 포켓몬')

await Promise.all([[1280, 720], [1920, 1080], [390, 844]].map(async ([w, h]) => {
  const q = await open(w, h)
  for (const [name, hash] of PAGES) {
    await go(q, hash); await q.waitForLoadState('networkidle'); await q.evaluate(() => document.fonts.ready)
    const wide = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${w} ${name} 가로로 넘치지 않음`, wide <= 0)
    await shot(q, `site-${name}-${w}`)
  }
}))
const slim = await open(320, 640); await go(slim, '#/pokemon/palkia'); ok('320 폭에서도 넘치지 않음', (await slim.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0 && (await slim.evaluate(() => { const l = document.querySelector('.line'); return l.scrollWidth <= l.clientWidth })))
await go(slim, '#/items'); await slim.locator('.recipes thead button').first().click(); await slim.waitForTimeout(150); ok('좁은 화면에서 고르면 완성품이 보임', await slim.evaluate(() => { const y = document.querySelector('.made').getBoundingClientRect().top; return y >= 0 && y < innerHeight }))
const calm = await open(1280, 720, { reducedMotion: 'reduce' }); await go(calm, '#/pokemon/charizard'); await calm.waitForTimeout(400)
const dots = () => calm.locator('.sprite').first().evaluate((c) => c.toDataURL()); const was = await dots(); await calm.waitForTimeout(900); ok('움직임 줄이기면 포켓몬이 멈춤', was === (await dots()) && was.length > 300)
ok('오류 없음', !errs.size); if (errs.size) console.log([...errs]); await b.close()
