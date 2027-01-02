// 시즌 패스: 보상 받기, 패스 상점에서 사기, 프로필 아이콘과 칭호와 조각상 쓰기, 판에서 보이기
import { PREP, menu, ok, open, reconnect, shot, still } from './common.mjs'
const { b, errs } = await open()
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 160)}`, false) } }
const start = async (size, pass) => {
  const q = await (await b.newContext({ viewport: size })).newPage(); q.setDefaultTimeout(4000)
  q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); q.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300)))
  await q.addInitScript((p) => { localStorage['pft:pass'] ??= JSON.stringify(p) }, { season: 1, counts: {}, units: [], types: [], ...pass })
  await q.goto(process.env.URL); await q.waitForSelector('.lobby'); await q.waitForSelector('.boot', { state: 'detached' }); return q
}
const fits = (q, sel) => q.locator(sel).evaluateAll((all) => all.length > 0 && all.every((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1))
const states = (q) => q.locator('.rewards .px2 > small').allInnerTexts()
const aisle = (q, name) => q.locator('.aisles button', { hasText: name })
const cell = (q, name) => q.locator('.wares button', { hasText: name })
const esc = (q) => q.keyboard.press('Escape')

await step('받기와 쓰기', async () => {
  const q = await start({ width: 1280, height: 720 }, { xp: 9200 }), focused = () => q.evaluate(() => document.activeElement.textContent)
  ok('로비의 패스 카드에 받을 보상의 수', (await q.locator('.pass-card').innerText()).includes('보상 9개'))
  await q.locator('.pass-card').click(); await q.waitForSelector('.rewards'); await still(q)
  const take = q.locator('.pass-do .main')
  ok('받을 보상의 수가 단추에 있음', (await take.innerText()) === '보상 9개 받기'); await shot(q, 'pass-ready')
  await take.focus(); await q.keyboard.press('Enter'); const got = q.locator('.got'); await got.waitFor(); await still(q)
  const list = await got.locator('li').allInnerTexts()
  ok(`받은 것을 모아 보임 ${list.length}`, list.length === 5 && ['하트비늘 60', '별의모래 90', '피카츄', '새싹 트레이너', '이브이'].every((t) => list.some((x) => x.includes(t)))); await shot(q, 'pass-got')
  await esc(q); await got.waitFor({ state: 'detached' })
  ok('받고 나면 받음으로 바뀌고 초점이 단추에 남음', (await states(q)).includes('받음') && (await focused()) === '받을 보상 없음' && (await q.locator('.pass-do .dust').innerText()).includes('60'))
  await take.click({ force: true }); await q.waitForTimeout(200); ok('더 받을 것이 없으면 아무 일도 없음', !(await got.count()))
  await q.reload(); await q.waitForSelector('.boot', { state: 'detached' }); ok('새로고침해도 받은 것이 남음', !(await q.locator('.pass-card').innerText()).includes('보상'))

  await q.locator('.pass-card').click(); await q.getByRole('button', { name: '패스 상점' }).focus(); await q.keyboard.press('Enter'); await q.locator('.market').waitFor()
  ok('패스 상점에는 트레이너, 이로치, 프로필 아이콘, 칭호, 조각상', (await q.locator('.aisles button').allInnerTexts()).join() === '트레이너,이로치,프로필 아이콘,칭호,조각상')
  await aisle(q, '이로치').click(); await cell(q, '이브이').click(); const panel = q.locator('.counter')
  ok('모자라면 얼마가 더 필요한지 알림', (await panel.getByRole('status').innerText()).includes('하트비늘 40이 더 필요') && !(await panel.locator('.main').count())); await esc(q)
  await aisle(q, '프로필 아이콘').focus(); await q.keyboard.press('Enter'); await cell(q, '따라큐').focus(); await q.keyboard.press('Enter'); await panel.waitFor(); await still(q)
  await q.keyboard.press('Tab'); ok(`하트비늘로 사는 단추 ${await focused()}`, (await focused()) === '하트비늘 20으로 사기'); await q.keyboard.press('Enter'); await panel.getByText('샀습니다').waitFor()
  await q.keyboard.press('Enter'); ok('키보드로 사고 씀', (await cell(q, '따라큐').innerText()).includes('쓰는 중') && (await q.locator('.purse .dust').innerText()).includes('40')); await shot(q, 'pass-shop-own'); await esc(q)
  await esc(q); ok('뒤로 가면 패스', (await q.locator('.rewards').count()) === 1); await esc(q)
  ok('로비의 프로필이 아이콘으로 바뀜', (await q.locator('.profile span.trainer-face').count()) === 1)

  await q.locator('.lobby nav').getByRole('button', { name: '꾸미기' }).click(); await aisle(q, '칭호').click(); await cell(q, '새싹 트레이너').click()
  ok('꾸미기에서 칭호를 씀', (await q.locator('.profile .badge').innerText()) === '새싹 트레이너')
  await cell(q, '칭호 없음').click(); ok('칭호를 뗌', !(await q.locator('.profile .badge').count())); await cell(q, '새싹 트레이너').click()
  await esc(q); await q.locator('.profile').click(); ok('프로필 창에도 칭호와 아이콘', (await q.locator('.profile-dialog .badge').innerText()) === '새싹 트레이너' && (await q.locator('.profile-dialog span.trainer-face').count()) === 1); await esc(q)
  await q.context().close()
})
for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }])
  await step(`글자 ${size.width}`, async () => {
    const q = await start(size, { xp: 62_000 }), at = size.width
    await q.locator('.pass-card').click(); await q.waitForSelector('.rewards'); await still(q)
    let good = true
    for (let i = 0; i < 8; i++) { good = (await fits(q, '.rewards .px2')) && good; if (i === 3 || i === 5) { await still(q); await shot(q, `pass-row-${i}-${at}`) } await q.getByRole('button', { name: '이전 보상' }).click({ force: true }) }
    ok(`${at} 60단계까지 보상의 글자가 안 잘림`, good)
    await q.locator('.pass-do .main').click(); await q.locator('.got').waitFor(); await still(q)
    ok(`${at} 받은 보상의 글자가 안 잘림`, await fits(q, '.got li')); await esc(q)
    ok(`${at} 60단계 뒤의 하트비늘까지`, (await q.locator('.pass-do .dust').innerText()).includes('400'))
    await q.getByRole('button', { name: '패스 상점' }).click()
    for (const [file, name] of Object.entries({ trainer: '트레이너', shiny: '이로치', face: '프로필 아이콘', title: '칭호', statue: '조각상' })) {
      await aisle(q, name).click(); ok(`${at} 패스 상점 ${name}의 글자가 안 잘림`, await fits(q, '.wares :is(b, .dust)')); await still(q); await shot(q, `pass-shop-${file}-${at}`)
      await q.locator('.wares button').first().click(); await still(q); ok(`${at} ${name} 사는 창의 글자가 안 잘림`, await fits(q, '.counter .dialog-body > div:last-child')); await esc(q)
    }
    await esc(q); await esc(q); await q.locator('.lobby nav').getByRole('button', { name: '꾸미기' }).click(); await still(q)
    ok(`${at} 꾸미기의 여섯 종류가 상점 단추와 안 겹침`, await q.evaluate(() => document.querySelector('.aisles li:last-child').getBoundingClientRect().bottom <= document.querySelector('.to-shop').getBoundingClientRect().top))
    for (const [file, name] of Object.entries({ trainer: '트레이너', map: '맵', face: '프로필 아이콘', title: '칭호', statue: '조각상' })) { await aisle(q, name).click(); ok(`${at} 꾸미기 ${name}의 글자가 안 잘림`, await fits(q, '.wares :is(b, small)')); await still(q); await shot(q, `pass-locker-${file}-${at}`) }
    await q.context().close()
  })
await step('판에서', async () => {
  const q = await start({ width: 1280, height: 720 }, { xp: 0 })
  await q.evaluate(() => { localStorage['pft:shop'] = JSON.stringify({ dust: 0, owned: { 'face:mimikyu-1': [20, 1], 'title:streak': [0, 1], 'statue:lucario-2': [60, 1] } }); localStorage['pft:settings'] = JSON.stringify({ trainer: 'girl', wear: { face: 'mimikyu-1', title: 'streak', statue: 'lucario-2' } }) })
  await q.reload(); await q.waitForSelector('.boot', { state: 'detached' }); await menu(q, /AI 대전/)
  await q.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}s.round=4;s.players.forEach((p)=>p.gold=50);localStorage['pft:match']=JSON.stringify(s)}`); await q.reload()
  await q.locator('.versus .trainer-face').nth(7).waitFor()
  ok('대전 준비에서 내 칸에만 아이콘과 칭호', (await q.locator('.versus span.trainer-face').count()) === 1 && (await q.locator('.versus li[data-me="true"] .badge').innerText()) === '연승 도전자' && (await q.locator('.versus .badge').count()) === 1); await shot(q, 'pass-versus')
  await reconnect(q); await q.waitForTimeout(1500); await shot(q, 'pass-statues')
  await q.context().close()
})
const odd = [...errs].filter((e) => !/Failed to load|ERR_FAILED|dynamically imported|Context Lost/.test(e))
ok(`오류 없음 ${odd}`, !odd.length)
await b.close()
