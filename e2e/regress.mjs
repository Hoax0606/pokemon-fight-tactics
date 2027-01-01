// 검수에서 찾은 문제가 다시 생기지 않는지 본다.
import { PREP, menu, ok, open, reconnect, shot, still } from './common.mjs'
const { b, p, errs } = await open()
const save = () => p.evaluate(() => JSON.parse(localStorage['pft:match']))
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await reconnect(p); await p.waitForSelector('canvas'); await p.waitForTimeout(700) }
const team = `s=>{const me=s.players[0];s.round=4;me.level=9;me.gold=50;me.items=['hp'];s.nextUid=5000;const ids=Object.keys(s.pool);const u=(uid,d,row,col,items=[])=>({uid,defId:ids[d],star:1,items,pos:{zone:'board',row,col}});me.units=[u(900,0,0,3,['hp+atk','def+def','mana']),u(901,2,1,2),u(902,4,1,3)];for(const q of s.players.slice(1))q.units=[0,1].map(i=>({...u(1000+q.id*9+i,2,0,2+i),star:2}))}`
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 90)}`, false) } }
await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
await load(team)
await step('뒤 유닛', async () => {
  // 화면을 훑으며 고른 유닛이 바뀌는 지점을 찾는다: 뒤 유닛의 배 부분
  const picks = []
  for (const y of [302, 288, 272]) { await p.keyboard.press('Escape'); await p.mouse.click(622, y, { button: 'right' }); await p.waitForTimeout(90); picks.push(await p.locator('.info').innerText()) }
  ok('뒤 유닛 선택 ' + picks.map((t) => t.split('\n')[0]).join('/'), picks.filter((t) => t.startsWith('불꽃숭이')).length >= 2)
  await shot(p, 'regress-units')
})
const inStage = () => p.evaluate(() => { const r = document.querySelector('.info').getBoundingClientRect(), s = document.querySelector('.stage').getBoundingClientRect(); return r.height > 0 && r.top >= s.top && r.bottom <= s.bottom && r.left >= 0 && r.right <= innerWidth })
await load(`s=>{(${team})(s);s.players[0].items=Array.from({length:20},()=>'hp')}`)
await step('가방', async () => { ok('아이템 스무 개가 굴리지 않고 다 보임', await p.locator('.items ul').evaluate((e) => e.children.length === 20 && e.scrollHeight <= e.clientHeight + 1)) })
await load(team)
await step('툴팁', async () => {
  await p.keyboard.press('Escape'); await p.mouse.move(640, 80); await p.waitForTimeout(150)
  await p.mouse.move(622, 300); await p.waitForTimeout(150)
  ok('올리기만 하면 창이 안 열림', !(await p.locator('.info').isVisible()))
  await p.mouse.click(622, 300, { button: 'right' }); await p.waitForTimeout(150)
  const text = (await p.locator('.info').innerText()).replaceAll('\u2060', '') // 줄바꿈을 막는 글자
  ok('우클릭하면 기술과 아이템 아이콘이 보인다', text.includes('플레어드라이브') && /공격력의 \d+%\(\d+\)만큼 물리 피해/.test(text) && !/[{}]/.test(text) && !text.includes('기합의머리띠') && (await p.locator('.info footer li button').count()) > 0 && (await inStage()))
  await p.mouse.click(622, 300, { button: 'right' }); await p.waitForTimeout(150); ok('같은 유닛을 다시 우클릭하면 닫힘', !(await p.locator('.info').isVisible()))
  const round = p.locator('.track-rounds button').nth(1); await round.click(); const shown = await p.locator('.round-tip').count(); await round.click(); ok('라운드를 다시 누르면 설명이 닫힘', shown === 1 && !(await p.locator('.round-tip').count()))
  await p.mouse.click(622, 300, { button: 'right' }); await p.waitForTimeout(150)
  await p.locator('.info footer li button').first().click({ timeout: 800 })
  ok('아이템 아이콘을 누르면 설명이 보인다', (await p.locator('.info .detail').innerText()).includes('기합의머리띠') && (await inStage()))
  await p.locator('.info footer li button').first().click({ button: 'right' }); await p.waitForTimeout(120); const made = p.locator('.info .recipes')
  ok('정보 창의 아이템을 우클릭하면 조합표가 화면 안에 뜸', /기합의\s?머리띠/.test(await made.innerText()) && (await made.locator('li').count()) > 0 && (await made.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.bottom <= innerHeight })))
  await p.locator('.info footer li button').first().click({ button: 'right' }); await p.waitForTimeout(100); ok('다시 우클릭하면 조합표만 닫힘', !(await made.count()) && (await p.locator('.info').isVisible()))
  await p.locator('.info .types button').first().click(); ok('타입을 누르면 시너지 설명, 아이템 줄은 안 잘림', (await p.locator('.info .detail').innerText()).includes('불꽃') && (await p.evaluate(() => document.querySelector('.info footer').getBoundingClientRect().bottom <= document.querySelector('.info').getBoundingClientRect().bottom)))
  await p.mouse.click(640, 80); await p.waitForTimeout(100); ok('바깥을 누르면 닫힘', !(await p.locator('.info').isVisible()))
  const count = async () => (await save()).players[0].units.length, had = await count()
  await p.mouse.click(622, 300, { button: 'right' }); await p.locator('.info .close').click(); await p.mouse.move(640, 80); await p.waitForTimeout(100); await p.keyboard.press('KeyE'); await p.waitForTimeout(200); ok('창을 닫은 뒤 E 를 눌러도 안 팔림', (await count()) === had)
  const where = async () => (await save()).players[0].units.find((u) => u.uid === 900).pos.zone
  await p.mouse.move(622, 300); await p.waitForTimeout(150); await p.keyboard.press('KeyW'); await p.waitForTimeout(250); ok('W 로 벤치에 내림', (await where()) === 'bench')
  await p.mouse.move(382, 540); await p.waitForTimeout(150); await p.keyboard.press('KeyW'); await p.waitForTimeout(250); ok('W 로 보드에 올림', (await where()) === 'board')
  ok('다음 상대 후보가 표시됨', (await p.locator('.next-mark').count()) > 0)
  await p.locator('.items [data-item="0"]').hover(); await p.waitForTimeout(80); const about = await p.locator('.about').innerText(); await shot(p, 'r-item-about')
  ok('아이템에 마우스를 올리면 이름과 능력치가 바로 뜸', /\+\d/.test(about) && !about.includes('우클릭')); await p.mouse.move(640, 80); await p.waitForTimeout(80); ok('벗어나면 닫힘', !(await p.locator('.about').count()))
  await p.locator('.items [data-item="0"]').click({ button: 'right' }); await p.waitForTimeout(120)
  ok('아이템 우클릭은 화면 안에 조합표 8줄을 띄움', (await p.locator('.recipes li').count()) === 8 && (await p.evaluate(() => { const r = document.querySelector('.recipes').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })))
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok('Esc 로 조합표 닫힘', (await p.locator('.recipes').count()) === 0)
  // W 로 다시 올린 유닛은 맨 왼쪽 칸에 있고, 아이템은 그 머리 위에 있다.
  const gear = async () => { await p.mouse.click(640, 80); for (let y = 246; y < 306; y += 5) for (let x = 385; x < 450; x += 6) { await p.mouse.move(x, y); await p.waitForTimeout(70); if (await p.locator('.stage > .about').count()) return p.locator('.stage > .about').innerText() } return '' }
  ok('보드의 포켓몬이 든 아이템에 마우스를 올리면 설명이 뜸', (await gear()).includes('기합의머리띠')); await p.mouse.move(640, 80); await p.waitForTimeout(80); ok('벗어나면 그 설명도 닫힘', !(await p.locator('.about').count()))
  await p.keyboard.press('KeyT'); await p.waitForTimeout(150); const pool = p.locator('.plan-pool button')
  ok('T 로 팀 짜기, 63마리', (await pool.count()) === 63)
  for (let i = 0; i < 11; i++) await pool.nth(i).click({ force: true })
  ok('팀은 열 마리까지', (await p.locator('.plan-team button').count()) === 10)
  await p.keyboard.press('Escape'); await p.waitForTimeout(150)
  ok('짜 둔 팀이 저장되고 상점 카드에 표시됨', await p.evaluate(() => { const team = JSON.parse(localStorage['pft:plans']).teams[0]; const shop = JSON.parse(localStorage['pft:match']).players[0].shop; return team.length === 10 && document.querySelectorAll('.plan-mark').length === shop.filter((id) => team.includes(id)).length }))
  await p.keyboard.press('KeyR'); await p.waitForTimeout(1200); ok('R 로 다음 사람', (await p.locator('.banner').innerText()).includes('의 보드')); await p.keyboard.press('KeyQ'); await p.waitForTimeout(1200)
  await load(team)
})
await step('시너지 체력', async () => {
  // 두더류는 땅 · 강철이다. 땅 2계열이면 체력이 150, 강철 2계열이면 방어와 특방이 는다.
  const stats = async () => { const [hp, , ...rest] = (await p.locator('.info .gauge, .info dl > div').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()); return [hp, ...rest].join(' | ') }
  const pick = async () => { await p.keyboard.press('Escape'); await p.mouse.click(622, 300, { button: 'right' }); await p.waitForTimeout(150); return stats() }
  const field = (more) => `s=>{const u=(uid,defId,row,col)=>({uid,defId,star:1,items:[],pos:{zone:'board',row,col}});s.players[0].units=[u(900,'excadrill',0,3),${more}]}`
  const hp = (t) => +t.match(/체력 (\d+)/)[1]
  await load(field(''))
  const alone = await pick()
  await load(field("u(901,'swampert',1,2)"))
  const ground = await pick()
  ok('정보 창의 체력에 시너지가 더해짐: ' + ground, hp(ground) - hp(alone) === 150); await shot(p, 'regress-synergy-hp')
  await load(field("u(901,'swampert',1,2),u(902,'lucario',1,3)"))
  const steel = await pick(), def = (t) => +t.match(/방어 (\d+)/)[1]
  ok('정보 창의 방어에도 시너지가 더해짐: ' + steel, def(steel) > def(ground)); await shot(p, 'regress-synergy-stats')
  await p.locator('.synergy', { hasText: '강철' }).hover(); const costs = await p.locator('.members > li').evaluateAll((l) => l.map((e) => +e.className.match(/cost-(\d)/)[1])); ok('시너지 설명의 포켓몬은 코스트 순: ' + costs.join(''), costs.length === 6 && costs.every((c, i) => !i || costs[i - 1] <= c)); await p.mouse.move(640, 90)
})
await step('시너지 테두리', async () => {
  // 오르지 않은 시너지가 보드를 옮겨 볼 때마다 오른 것처럼 빛나면 안 된다.
  await load(`s=>{s.round=6;const ids=Object.keys(s.pool);s.nextUid=9000;for(const q of s.players){q.level=9;q.orbs=[];q.units=(q.id?ids.slice(20,29):['swellow','pelipper']).map((defId,i)=>({uid:1000+q.id*20+i,defId,star:1,items:[],pos:!q.id&&i?{zone:'bench',slot:0}:{zone:'board',row:i<7?0:1,col:i%7}}))}}`)
  const swept = async (act) => { let n = 0; await act(); for (let i = 0; i < 25; i++) { n = Math.max(n, await p.evaluate(() => document.getAnimations().filter((a) => a.effect.pseudoElement === '::after' && a.effect.target?.matches('.synergy')).length)); await p.waitForTimeout(70) } return n }
  const lit = () => p.locator('.synergy[data-on=true]').count()
  ok('단계가 오르면 테두리가 지나감', (await lit()) === 0 && (await swept(async () => { await p.mouse.move(375, 535); await p.mouse.down(); await p.mouse.move(500, 480, { steps: 4 }); await p.mouse.move(600, 405, { steps: 4 }); await p.mouse.up() })) === 1 && (await lit()) === 1)
  ok('남의 보드를 볼 때 테두리가 지나가지 않음', (await swept(() => p.locator('.players button').nth(3).click())) === 0 && (await lit()) > 0 && (await p.locator('.players button[aria-pressed=true]').getAttribute('data-me')) === 'false')
  ok('내 보드로 돌아올 때도', (await swept(() => p.keyboard.press('Space'))) === 0)
})
await load(team)
await step('키보드 선택', async () => { await p.keyboard.press('Escape'); await p.getByRole('button', { name: /꼬부기.*보드/ }).focus({ timeout: 800 }); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok('키보드로 유닛 선택', (await p.locator('.info h2').innerText()).startsWith('꼬부기')) })
await step('끌어서 판매', async () => {
  const [before, gold] = [(await save()).players[0].units.length, +(await p.locator('.gold > b').innerText())]
  await p.keyboard.press('Escape'); await p.mouse.move(622, 300); await p.mouse.down(); await p.mouse.move(640, 400, { steps: 3 }); await p.mouse.move(640, 650, { steps: 3 }); await p.waitForTimeout(80)
  ok('끄는 동안 판매 안내', await p.locator('.sell-zone').isVisible()); await p.mouse.up(); await p.waitForTimeout(150)
  ok('상점에 놓으면 팔림', (await save()).players[0].units.length === before - 1 && +(await p.locator('.gold > b').innerText()) > gold && !(await p.locator('.sell-zone').count()))
  await load(team)
})
await step('끄는 중 E', async () => {
  // 꼬부기를 골라 둔 채 불꽃숭이를 상점 위로 끌고 E 를 누른다.
  await p.getByRole('button', { name: /꼬부기.*보드/ }).focus(); await p.keyboard.press('Enter')
  await p.mouse.move(622, 300); await p.mouse.down(); await p.mouse.move(640, 400, { steps: 3 }); await p.mouse.move(640, 650, { steps: 3 }); await p.waitForTimeout(80)
  await p.keyboard.press('e'); await p.waitForTimeout(100); await p.mouse.up(); await p.waitForTimeout(150)
  const left = (await save()).players[0].units.map((u) => u.uid)
  ok(`끄는 중 E 는 끌고 있는 유닛만 판다 ${left}`, left.join() === '901,902')
  await load(team)
})
await step('구매 뒤 초점', async () => { await p.locator('button.card').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok('구매 뒤 초점 유지', await p.evaluate(() => document.activeElement.classList.contains('card'))) })
await step('두 번 Enter', async () => {
  await p.getByRole('button', { name: '물결' }).click(); await p.getByRole('button', { name: '전투 시작' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await p.keyboard.press('Enter'); await p.waitForTimeout(80)
  ok('Enter 두 번에 속도 유지', !(await p.evaluate(() => localStorage['pft:settings'] ?? '')).includes('"battleSpeed":2'))
  await p.locator('.meter li').first().waitFor(); await p.waitForTimeout(800)
  ok('전투 중 우리 편 세 마리의 기록', (await p.locator('.meter li').count()) >= 3)
  await p.getByRole('button', { name: /상대 편$/ }).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150)
  ok('키보드로 상대 유닛의 툴팁', (await p.locator('.info').innerText()).includes('상대') && (await inStage()))
  await p.keyboard.press('Escape')
  // 싸움이 벌어지는 가운데만 훑는다.
  // 유닛이 움직여 빗나갈 수 있으므로 몇 번 되풀이한다.
  for (let n = 0; n < 4; n++) {
    let hit = false
    for (let y = 230; y < 420 && !hit; y += 18) for (let x = 460; x < 820 && !hit; x += 24) { await p.mouse.click(x, y, { button: 'right' }); hit = await p.locator('.info').isVisible() }
    await p.mouse.move(640, 60); await p.waitForTimeout(100)
    if (await p.locator('.info').isVisible()) break
  }
  ok('전투 중 우클릭한 유닛의 창이 열려 있음', (await p.locator('.info').isVisible()) && (await p.locator('.topbar').innerText()).includes('전투 중'))
  await p.locator('.timer').waitFor({ timeout: 50000 }); await p.waitForTimeout(150); ok('구경 뒤 내 보드로 복귀', (await p.locator('.banner').innerText()).includes('배치'))
  ok('전투가 끝나도 기록이 남음', await p.locator('.meter li').count())
  ok('알림 영역 항상 있음', await p.evaluate(() => getComputedStyle(document.querySelector('.toast')).display !== 'none'))
})
await step('설정 중 멈춤', async () => { await p.getByRole('button', { name: '설정' }).click(); const t = await p.locator('.timer').innerText(); await p.waitForTimeout(2200); ok('설정 중 시간 멈춤', t === (await p.locator('.timer').innerText())); await p.keyboard.press('Escape') })
await step('낮은 화면', async () => {
  await p.setViewportSize({ width: 1280, height: 593 }); await p.waitForTimeout(300); await shot(p, 'regress-low')
  ok('593px에서 상점과 카드가 안 잘림', await p.evaluate(() => [...document.querySelectorAll('.shop, .card')].every((e) => e.getBoundingClientRect().bottom <= innerHeight + 1))); await p.setViewportSize({ width: 1280, height: 720 })
})
await step('저장 막힘', async () => {
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('막힘') } }); await p.locator('button.card:not(.empty)').first().click(); await p.waitForTimeout(150)
  await p.getByRole('button', { name: '설정' }).click(); ok('저장이 막히면 나가기 전에 알림', await p.locator('dialog').getByText('다시 접속할 수 없습니다').count()); await p.keyboard.press('Escape')
})
await step('창 줄이기', async () => {
  const was = p.viewportSize()
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(400)
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(400)
  const right = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.stage, .stage canvas:not(.clouds *), .panel')].map((e) => e.getBoundingClientRect().right)))
  ok(`창을 줄이면 화면이 따라옴 ${right}`, right <= 1280)
  await p.setViewportSize(was)
})
await step('그래픽 끊김', async () => { await p.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.waitForTimeout(300); ok('그래픽 끊김 안내', await p.getByText('그래픽 연결이 끊겼습니다').count()); ok('끊겨도 상점과 설정과 다시 불러오기를 누를 수 있음', await p.evaluate(() => ['.reroll', '.topbar [aria-label="설정"]', '.lost .btn'].every((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }))) })
await step('기권', async () => {
  const c = await b.newContext(); const q = await c.newPage(); q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); const saved = () => q.evaluate(() => !!localStorage['pft:match'])
  await q.goto(process.env.URL); await menu(q, 'AI 대전'); let yes = false; q.on('dialog', (d) => (yes ? d.accept() : d.dismiss()))
  const give = async () => { await q.getByRole('button', { name: '설정' }).click(); await q.getByRole('button', { name: '기권하고 나가기' }).click() }
  await give(); ok('기권을 취소하면 판이 남음', (await saved()) && (await q.locator('.game').count()) === 1)
  await q.keyboard.press('Escape'); await q.getByRole('button', { name: '전투 시작' }).click(); await q.getByRole('button', { name: /^전투 속도/ }).waitFor(); yes = true; await give(); await q.waitForSelector('.lobby'); await q.reload(); await q.waitForSelector('.lobby'); ok('전투 중에 기권해도 로비로 가고 다시 접속하지 않음', !(await saved())); await c.close()
})
await step('로딩 화면', async () => {
  const boot = async (act) => {
    const q = await (await b.newContext()).newPage(); q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); await q.route(/\/assets\/\d{4}.*\.png$/, act)
    const t = Date.now(); await q.goto(process.env.URL, { waitUntil: 'commit' }); await q.waitForSelector('.boot'); const early = await q.locator('.lobby').count()
    await q.waitForSelector('.lobby', { timeout: 20000 }); const secs = (Date.now() - t) / 1000
    await q.waitForSelector('.boot', { state: 'detached' }); await q.close(); return { early, secs }
  }
  const [fine, broken, stuck] = await Promise.all([boot((r) => r.continue()), boot((r) => r.abort()), boot(() => {})])
  ok(`로딩 화면이 먼저 나오고 로비로 넘어감 (${fine.secs.toFixed(1)}초)`, !fine.early && fine.secs < 6)
  ok(`그림을 못 받아도 로비로 넘어감 (${broken.secs.toFixed(1)}초)`, !broken.early && broken.secs < 6)
  ok(`그림이 멈춰도 15초 뒤 넘어감 (${stuck.secs.toFixed(1)}초)`, stuck.secs > 14 && stuck.secs < 18)
})
await step('판에 들어가는 화면', async () => {
  const q = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); await q.goto(process.env.URL); await q.waitForSelector('.boot', { state: 'detached' })
  await q.locator('.play').click(); await q.getByRole('button', { name: 'AI 대전' }).click(); await q.locator('.room .start-match').click(); await q.waitForSelector('.versus')
  const me = () => q.evaluate(() => JSON.stringify(JSON.parse(localStorage['pft:match']).players[0])); const before = await me()
  ok('여덟 명이 나옴', (await q.locator('.versus li').count()) === 8 && (await q.locator('.versus .trainer-face').count()) === 8)
  await q.waitForTimeout(1500); await q.keyboard.press('d'); await q.keyboard.press('f')
  ok('로딩 중에는 단축키가 안 먹음', (await me()) === before && (await q.locator('.versus[data-leaving=false]').count()) === 1)
  ok('로딩 바가 차고, 보드가 준비되면 알림', (await q.locator('.fill i').evaluate((e) => e.getBoundingClientRect().width / e.parentElement.clientWidth)) > 0.3 && (await q.locator('.versus [role=status]').innerText()) === '곧 시작합니다')
  await q.waitForSelector('.versus', { state: 'detached' }); const left = await q.locator('.progress').innerText()
  ok(`준비 시간은 로딩이 끝난 뒤부터 (${left.replace(/\s+/g, ' ')})`, /\b(15|14)\b/.test(left)); await q.close()
})
await step('보드가 늦게 올 때', async () => {
  // 15초 한도를 1.5초로 줄여서 본다.
  const q = await (await b.newContext()).newPage(); await q.addInitScript(() => { const wait = setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 15000 ? 1500 : ms, ...a) })
  let send; const held = new Promise((k) => (send = k)); await q.route('**/Board-*.js', async (r) => { await held; await r.continue() })
  await q.goto(process.env.URL, { waitUntil: 'commit' }); await q.waitForSelector('.boot', { state: 'detached' }); await q.locator('.play').click(); await q.getByRole('button', { name: 'AI 대전' }).click(); await q.locator('.room .start-match').click()
  await q.waitForSelector('.versus'); await q.waitForSelector('.versus', { state: 'detached', timeout: 8000 }); await q.waitForTimeout(1200)
  ok('보드가 없으면 갇히지 않고, 준비 시간도 안 감', !(await q.locator('.progress').innerText()).includes('초'))
  send(); await q.waitForSelector('canvas'); await q.waitForFunction(() => document.querySelector('.progress').innerText.includes('초'), null, { timeout: 5000 }); ok('보드가 오면 준비 시간 시작', true); await q.close()
})
await step('파일 못 받음', async () => { await p.route('**/Board-*.js', (r) => r.abort()); await p.reload(); await p.getByRole('button', { name: '다시 불러오기' }).waitFor({ timeout: 20000 }); ok('보드 파일 실패 안내', true)
  // 저장이 따로인 새 창에서, 멈춘 판을 버리고 빠져나온다.
  const c = await b.newContext(); const q = await c.newPage(); await q.goto(process.env.URL); await menu(q, 'AI 대전'); await q.route('**/Board-*.js', (r) => r.abort()); await q.reload()
  let yes = false; q.on('dialog', (d) => (yes ? d.accept() : d.dismiss())); const give = q.getByRole('button', { name: '기권하고 처음 화면으로' }); const saved = () => q.evaluate(() => !!localStorage['pft:match'])
  await give.click({ timeout: 20000 }); ok('멈춘 화면에서 기권을 취소하면 판이 남음', await saved()); yes = true; await give.click(); await q.waitForSelector('.lobby', { timeout: 20000 }); ok('멈춘 판을 버리고 로비로', !(await saved())); await c.close() })
await step('로비 키보드', async () => {
  const q = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
  await q.goto(process.env.URL); await q.waitForSelector('.lobby')
  const focus = () => q.evaluate(() => document.activeElement.innerText)
  ok('처음에는 초점 테두리가 없음', (await q.locator(':focus-visible').count()) === 0); await q.keyboard.press('Tab')
  ok('Tab 을 누르면 플레이부터', (await focus()).startsWith('플레이'))
  await q.keyboard.press('Enter'); await q.waitForSelector('.modes')
  ok('모드는 세 개', (await q.locator('.modes h2').allInnerTexts()).join() === 'AI 대전,일반전,랭크전')
  ok('게임 선택에서 AI 대전에 초점', (await focus()) === '선택')
  ok('준비 중 모드는 못 누름', (await q.locator('.modes button:disabled').count()) === 2)
  await q.mouse.click(5, 300); await q.keyboard.press('Escape')
  ok('Esc 로 로비에 돌아와 플레이에 초점', (await focus()).startsWith('플레이'))
  await q.keyboard.press('Enter'); await q.getByRole('button', { name: '뒤로' }).click(); ok('뒤로 단추로 로비에 돌아옴', await q.locator('.lobby').isVisible())
  await q.locator('.play').click(); await q.waitForSelector('.modes'); await q.keyboard.press('Enter'); await q.waitForSelector('.room'); ok('로비에서 게임 시작에 초점', (await focus()) === '게임 시작'); await shot(q, 'regress-room')
  ok('나 하나와 초대할 자리 일곱', (await q.locator('.room > ul > li').count()) === 8 && (await q.locator('.room li button').count()) === 7)
  await q.locator('.room li button').first().click(); await q.locator('.invite').waitFor(); await shot(q, 'regress-invite'); await q.keyboard.press('Escape'); await q.waitForTimeout(100); ok('초대 창만 닫히고 로비는 그대로', !(await q.locator('.invite').count()) && (await q.locator('.room').isVisible()))
  await q.keyboard.press('Escape'); ok('Esc 로 게임 선택에 돌아옴', await q.locator('.modes').isVisible()); await q.keyboard.press('Enter'); await q.locator('.room .shut').click(); ok('✕ 로 메인 화면에', await q.locator('.lobby').isVisible())
  await q.locator('.play').click(); await q.waitForSelector('.modes'); await q.keyboard.press('Enter'); await q.waitForSelector('.room'); await q.keyboard.press('Enter'); await q.waitForSelector('.shop'); ok('Enter 로 AI 대전 시작', true)
  await q.close()
})
const lobby = async (o, before = () => {}, quiet = false, query = '') => {
  const c = await b.newContext(o); const q = await c.newPage()
  if (!quiet) { q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); q.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300))) }
  await before(q); await q.goto(process.env.URL + query); await q.waitForSelector('.lobby'); await q.waitForSelector('.boot', { state: 'detached' }); await q.waitForTimeout(500); return q
}
await step('로비 배경이 깨져도 메뉴 유지', async () => {
  const q = await lobby({}, (q) => q.addInitScript(() => { delete CanvasRenderingContext2D.prototype.putImageData }), true)
  ok('배경 오류에도 메뉴가 남음', await q.locator('.play').count()); await q.context().close()
  const r = await lobby({}, (q) => q.route('**/StartTown-*.js', (x) => x.abort()), true)
  ok('배경 파일을 못 받아도 메뉴가 남음', await r.locator('.play').count()); await r.context().close()
})
await step('로비 해상도 상한', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 })
  await q.setViewportSize({ width: 2560, height: 1440 }); await q.waitForTimeout(500)
  const px = await q.evaluate(() => { const c = document.querySelector('.town canvas'); return c.width * c.height })
  ok(`창을 키워도 상한을 지킴 ${px}`, px <= 3_750_000)
  // 도트 수는 그대로이고 배율만 바뀌는 때(1920×1080 → 1280×720)를 흉내 낸다.
  await q.setViewportSize({ width: 1280, height: 720 }); await q.waitForTimeout(300)
  const wide = await q.evaluate(() => { const c = document.querySelector('.town canvas'); c.style.width = '1920px'; dispatchEvent(new Event('resize')); return c.getBoundingClientRect().width })
  ok(`창을 줄이면 마을도 줄어듦 ${wide}`, wide === 1280)
  // 맨 왼쪽 숲만 본다. 연못 물결은 이 안에 없다.
  const leaves = () => q.evaluate(() => document.querySelector('.town canvas').getContext('2d').getImageData(0, 40, 24, 170).data.join())
  const moves = async () => { const seen = new Set(); for (let i = 0; i < 16; i++) { seen.add(await leaves()); await q.waitForTimeout(400) } return seen.size }
  ok('바람에 나뭇잎이 움직임', (await moves()) > 1)
  await q.emulateMedia({ reducedMotion: 'reduce' }); await q.waitForTimeout(200)
  ok('움직임 줄이기에서는 멈춤', (await moves()) === 1); await q.context().close()
})
await step('로비 배경이 창을 다 덮음', async () => {
  for (const [width, height] of [[3840, 1000], [1200, 1900], [2560, 1440]]) {
    const q = await lobby({ viewport: { width, height } })
    ok(`${width}x${height} 가장자리까지 마을`, await q.evaluate(() => { const c = document.querySelector('.town canvas'), g = c.getContext('2d'); return [[0, 0], [c.width - 1, 0], [0, c.height - 1], [c.width - 1, c.height - 1]].every(([x, y]) => g.getImageData(x, y, 1, 1).data[3] === 255) }))
    await q.context().close()
  }
})
await step('로비 해상도 상한 (배율이 안 떨어질 때)', async () => {
  const q = await lobby({ viewport: { width: 3072, height: 1728 }, deviceScaleFactor: 1.25 })
  const n = await q.evaluate(() => { const c = document.querySelector('.town canvas'); return c.width * c.height })
  ok(`4K 125% 배경 ${n} 픽셀`, n <= 3.75e6)
  await q.context().close()
})
await step('로비 크기', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } }, () => {}, false, '?friends=1')
  // 도트 하나가 화면에서 몇 px 인가
  const dot = async (width, height) => { await q.setViewportSize({ width, height }); await q.waitForTimeout(250); return q.evaluate(() => { const c = document.querySelector('.town canvas'); return (c.getBoundingClientRect().width / c.width) * c.getContext('2d').getTransform().a }) }
  const box = (sel) => still(q).then(() => q.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) }, sel))
  const at = async (name, sel, want) => { const got = await box(sel); ok(`시안 자리: ${name} ${got}`, got.every((v, i) => Math.abs(v - want[i]) <= 1)) }
  await at('로고', '.lobby h1 img', [14, 10, 348, 84]); await at('플레이', '.play', [888, 550, 372, 124]); await at('친구 창', '.friends', [1008, 74, 256, 236]); await at('상점', '.lobby nav button:nth-last-child(3)', [938, 14, 94, 48])
  await q.locator('.play').click(); await at('첫 카드', '.modes li', [196, 148, 280, 404]); await at('선택', '.start-match', [212, 468, 248, 64]); await q.keyboard.press('Escape')
  await q.locator('.pass-card').click(); await at('첫 보상', '.rewards li', [40, 200, 140, 196]); await at('주간 임무', '.missions', [40, 416, 1200, 256]); await q.keyboard.press('Escape')
  await q.getByRole('button', { name: '설정' }).click(); await at('설정 창', '.settings', [320, 111, 640, 498]); await at('닫기', '.settings .close', [906, 121, 44, 44]); await q.keyboard.press('Escape')
  const sizes = []; for (const h of [720, 800, 880, 960, 1040, 1080]) sizes.push(await dot(Math.round((h * 16) / 9), h))
  ok(`창을 키우면 마을이 조금씩 커짐 ${sizes.map((d) => d.toFixed(2))}`, sizes.every((d, i) => !i || (d > sizes[i - 1] && d - sizes[i - 1] < 0.3)))
  for (const [w, h] of [[1920, 1080], [1785, 968], [1600, 900], [1280, 720], [1100, 620], [960, 540], [2560, 1440], [1280, 1000]]) {
    const d = await dot(w, h) // 빨간 지붕 집의 오른쪽 끝은 640×360 도트 화면에서 x 482, 파란 지붕 집의 굴뚝 꼭대기는 y 69, 연구소의 바닥은 y 228 이다.
    ok(`${w}x${h} 로고의 도트와 마을의 도트가 같은 크기`, Math.abs((await box('.lobby h1 img'))[2] / 174 - d) < 0.02)
    const part = (await box('.play'))[2] / w; ok(`${w}x${h} 플레이가 너무 크지 않음 ${part.toFixed(3)}`, part <= (w >= 1600 ? 0.24 : 0.3))
    ok(`${w}x${h} 친구 창, 플레이, 로고가 집을 안 가림`, await q.evaluate(([x, y, lab]) => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return r('.friends').left >= x && r('.play').top >= lab && r('.lobby h1 img').bottom <= y }, [w / 2 + (482 - 320) * d, h / 2 + (69 - 180) * d, h / 2 + (228 - 180) * d]))
  }
  const big = await dot(2560, 1440); ok(`큰 창에서도 도트가 3px 를 안 넘음 ${big}`, big <= 3.001)
  await q.context().close()
})
await step('로비 창이 안 겹침', async () => {
  for (const [width, height] of [[640, 360], [960, 540], [1024, 640], [1093, 500], [1280, 720], [1280, 1000], [2560, 1080]]) {
    const q = await lobby({ viewport: { width, height } }, () => {}, false, '?friends=1')
    // 1280×720 의 0.75 배보다 작은 창은 스크롤한다. 그래도 겹치거나 닿을 수 없는 것은 없어야 한다.
    const clean = async (boxes) => { await still(q); return q.evaluate((boxes) => {
      const r = (e) => e.getBoundingClientRect()
      const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
      const all = [...document.querySelectorAll(boxes)], m = document.querySelector('.title'); m.scrollTo(0, 0)
      return all.length > 2 && all.every((a, i) => r(a).left >= 0 && r(a).top >= 0 && r(a).right <= m.scrollWidth + 0.5 && r(a).bottom <= m.scrollHeight + 0.5 && all.every((b, j) => i === j || !hit(r(a), r(b))))
    }, boxes) }
    await q.locator('.more').click()
    ok(`${width}x${height} 로비 창이 안 잘리고 안 겹침`, await clean('.lobby h1, .lobby nav button, .friends, .play, .pass-card, .hud > footer'))
    ok(`${width}x${height} 스크롤은 창이 작을 때만`, await q.evaluate(() => { const m = document.querySelector('.title'); return m.scrollWidth > m.clientWidth === innerWidth < 960 && m.scrollHeight > m.clientHeight === innerHeight < 540 }))
    await q.locator('.play').click(); ok(`${width}x${height} 게임 선택 카드가 안 잘리고 안 겹침`, await clean('.page h1, .page header button, .modes li, .hud > footer')); await q.locator('.modes .start-match').click(); ok(`${width}x${height} 로비 자리가 안 잘리고 안 겹침`, await clean('.page h1, .page header button, .room > ul > li, .room > nav button, .hud > footer')); await q.locator('.room .shut').click()
    await q.locator('.pass-card').click(); ok(`${width}x${height} 패스 화면이 안 잘리고 안 겹침`, await clean('.page h1, .page > header button, .pass-do > .dust, .pass-level, .rewards li, .missions, .hud > footer'))
    await q.context().close()
  }
})
await step('단추 끝을 눌러도 눌림', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } })
  const edge = async (sel, to) => { for (const side of ['위', '아래']) { await q.mouse.move(640, 400); await still(q); const r = await q.locator(sel).boundingBox(); await q.mouse.move(r.x + r.width / 2, side === '위' ? r.y + 1 : r.y + r.height - 1); await q.waitForTimeout(80); await q.mouse.down(); await q.waitForTimeout(80); await q.mouse.up(); await q.waitForTimeout(150); const hit = await q.locator(to).count(); ok(`${sel} ${side}쪽 끝`, hit); if (hit && to !== '.versus') await q.keyboard.press('Escape'); await q.waitForTimeout(50) } }
  await edge('.play', '.modes'); await edge('.pass-card', '.rewards'); await edge('.lobby nav button:last-child', '.settings')
  await q.locator('.play').click(); await still(q); const r = await q.locator('.start-match').boundingBox(); await q.mouse.move(r.x + 100, r.y + 1); await q.mouse.down(); await q.waitForTimeout(80); await q.mouse.up(); await q.waitForTimeout(300); ok('선택 위쪽 끝', (await q.locator('.modes').count()) === 0)
  await q.context().close()
})
await step('단축키 바꾸기', async () => {
  const { b, p: q } = await open()
  const set = () => q.getByRole('button', { name: '설정' }).click()
  const row = (name) => q.locator('.keys li', { hasText: name }).getByRole('button')
  await menu(q, 'AI 대전'); await q.waitForSelector('canvas'); await set(); await shot(q, 'regress-keys')
  await row('상점 새로고침').click(); await q.keyboard.press('Escape'); ok('키를 고르다 Esc 를 누르면 창은 그대로', (await q.locator('.settings').count()) && (await row('상점 새로고침').innerText()) === 'D')
  await row('상점 새로고침').click(); await q.keyboard.press('F5'); ok('쓸 수 없는 키는 이유를 알림', await q.locator('.keys').getByText('만 쓸 수 있습니다').count())
  await q.keyboard.press('e'); ok('쓰던 키로 바꾸면 서로 바뀜', (await row('상점 새로고침').innerText()) === 'E' && (await row('포켓몬 판매').innerText()) === 'D')
  await shot(q, 'regress-keys-swapped'); await q.keyboard.press('Escape'); await q.waitForSelector('.settings', { state: 'detached' })
  ok('상점 단추의 글자도 바뀜', (await q.locator('.reroll kbd').innerText()) === 'E')
  const shop = () => q.locator('.cards').innerText(); const [was, gold] = [await shop(), await q.locator('.gold > b').innerText()]
  await q.keyboard.press('d'); ok('예전 키는 새로고침이 아님', was === (await shop()))
  await q.keyboard.press('e'); await q.waitForTimeout(150); ok(`새 키로 새로고침 (${gold}골드)`, Number(gold) < 2 || was !== (await shop()))
  await q.reload(); await reconnect(q); ok('새로고침해도 정한 키가 남음', (await q.locator('.reroll kbd').innerText()) === 'E')
  await set(); await row('팀 짜기').focus(); await q.keyboard.press('Space'); await q.keyboard.press('Space')
  ok('키보드만으로 Space 를 정함', (await row('팀 짜기').innerText()) === 'Space' && (await row('내 보드로').innerText()) === 'T')
  await q.getByRole('button', { name: '기본 키로' }).click(); ok('기본 키로 되돌림', (await row('상점 새로고침').innerText()) === 'D'); await b.close()
})
await step('낮은 창의 설정과 제작자', async () => {
  const q = await lobby({ viewport: { width: 640, height: 360 } })
  for (const name of ['제작자', '설정']) { await q.getByRole('button', { name }).click(); ok(`${name} 창이 화면 안에 다 들어옴`, await q.evaluate(() => { const r = document.querySelector('.settings .px').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })); await q.keyboard.press('Escape') }
  await q.context().close()
})
await step('친구 창', async () => {
  const q = await lobby({}, () => {}, false, '?friends=1'); const more = q.locator('.friends .more')
  ok('접으면 접속한 친구만', (await q.locator('.friends li').count()) === 3); ok('접어도 상태를 글자로 알림', (await q.locator('.friends li').first().textContent()).includes('접속 중'))
  await more.click(); ok('펼치면 모두', (await q.locator('.friends li').count()) === 5 && (await more.innerText()) === '오프라인 접기' && (await more.getAttribute('aria-expanded')) === 'true')
  await q.evaluate(() => { const u = document.querySelector('.friends ul'); for (let i = 0; i < 30; i++) u.append(u.firstChild.cloneNode(true)); u.querySelector('b').textContent = '아주아주아주아주긴닉네임입니다' })
  ok('친구가 많으면 목록만 스크롤되고 플레이에 안 닿음', await q.evaluate(() => { const u = document.querySelector('.friends ul'); return u.scrollHeight > u.clientHeight && document.querySelector('.friends').getBoundingClientRect().bottom < document.querySelector('.play').getBoundingClientRect().top }))
  ok('긴 이름은 한 줄로 줄임', await q.evaluate(() => { const b = document.querySelector('.friends b'); return b.scrollWidth > b.clientWidth && b.clientHeight <= 24 })); await q.context().close()
  const r = await lobby({}); ok('진짜 친구 목록은 비어 있음', (await r.locator('.friends').innerText()).includes('아직 친구가')); await r.context().close()
})
await step('재접속', async () => {
  const c = await b.newContext(); await c.addInitScript((m) => localStorage.setItem('pft:match', m), await p.evaluate(() => localStorage['pft:match'])); const q = await c.newPage()
  let lobbies = 0; await q.exposeFunction('sawLobby', () => lobbies++); await q.addInitScript(() => new MutationObserver(() => document.querySelector('.lobby') && sawLobby()).observe(document, { childList: true, subtree: true }))
  await q.goto(process.env.URL); await q.waitForSelector('.versus'); ok('다시 접속한다고 알림', (await q.locator('.versus h1').innerText()).includes('다시 접속')); await reconnect(q); ok('로비를 거치지 않고 하던 판으로', lobbies === 0 && (await q.locator('.shop').count()) === 1); await c.close()
})
await step('눌러 끌기', async () => {
  // 누르자마자 떼면 그 자리에서 놓은 것이다. 뗀 뒤에 마우스를 움직여도 따라오지 않는다.
  const q = await lobby({}); await menu(q, 'AI 대전'); await q.waitForSelector('canvas'); await q.waitForTimeout(900)
  const [x, y] = [381, 515]; await q.mouse.move(x, y); await q.waitForTimeout(100)
  await q.evaluate(([x, y]) => { const c = document.elementFromPoint(x, y); for (const [t, buttons] of [['pointerdown', 1], ['pointerup', 0]]) c.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, button: 0, buttons, pointerId: 1 })) }, [x, y])
  await q.waitForTimeout(150); await q.mouse.move(560, 420, { steps: 5 }); await q.waitForTimeout(100)
  ok('짧게 눌렀다 떼면 마우스를 따라오지 않음', !(await q.locator('.sell-zone').isVisible()))
  await q.mouse.click(1000, 90); await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(560, 420, { steps: 5 }); await q.waitForTimeout(100)
  ok('누른 채로 끌면 따라옴', await q.locator('.sell-zone').isVisible())
  // 창 밖에서 떼어 뗀 것을 못 들은 경우
  await q.evaluate(() => window.dispatchEvent(new PointerEvent('pointermove', { clientX: 640, clientY: 650, buttons: 0 }))); await q.waitForTimeout(100)
  ok('뗀 것을 놓치면 팔지 않고 제자리로', !(await q.locator('.sell-zone').isVisible()) && JSON.parse(await q.evaluate(() => localStorage['pft:match'])).players[0].units[0]?.pos.zone === 'bench')
  await q.mouse.up(); await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(560, 420, { steps: 5 }); await q.mouse.move(625, 400, { steps: 3 }); await q.mouse.up(); await q.waitForTimeout(150)
  ok('떼는 순간 그 칸에 놓임', !(await q.locator('.sell-zone').isVisible()) && JSON.parse(await q.evaluate(() => localStorage['pft:match'])).players[0].units[0].pos.zone === 'board')
  await q.context().close()
})
await step('로비 초점', async () => {
  const q = await lobby({}); const focus = () => q.evaluate(() => document.activeElement.className)
  await q.locator('.play').focus(); await q.keyboard.down('Enter'); await q.waitForSelector('.modes')
  await q.keyboard.down('Enter'); await q.waitForTimeout(200); await q.keyboard.up('Enter')
  ok('Enter 를 누르고 있어도 한 화면만 넘어감', await q.locator('.modes').isVisible())
  await q.keyboard.press('Escape'); ok('돌아오면 누르던 플레이에 초점', (await focus()).includes('play'))
  await q.getByRole('button', { name: '설정' }).focus(); await q.keyboard.press('Enter'); await q.waitForSelector('.settings')
  ok('키보드로 연 창의 닫기에 초점 테두리가 보임', await q.evaluate(() => { const e = document.activeElement; return e.matches('.settings .close') && getComputedStyle(e).outlineStyle === 'solid' }))
  await q.keyboard.press('Escape'); ok('닫으면 설정 단추로 초점이 돌아옴', (await q.evaluate(() => document.activeElement.innerText)) === '설정'); await q.waitForSelector('.settings', { state: 'detached' }); await q.keyboard.press('Enter')
  ok('설정 제목은 제목 글꼴', await q.locator('.settings h2').evaluate((e) => getComputedStyle(e).fontFamily.includes('Galmuri11')))
  await q.keyboard.press('Escape'); await q.locator('.pass-card').focus(); await q.keyboard.press('Enter'); await q.waitForSelector('.rewards'); ok('패스에서는 뒤로에 초점', (await q.evaluate(() => document.activeElement.innerText)) === '뒤로')
  await q.keyboard.press('Escape'); ok('돌아오면 패스 카드에 초점', (await focus()).includes('pass-card'))
  await q.context().close()
})
await step('시즌 패스', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } })
  ok('처음 온 손님은 0단계', /Lv\s*0/.test(await q.locator('.pass-card').innerText()) && (await q.locator('.pass-card').innerText()).includes('1,000 XP'))
  await q.context().close()
  // 15,450 XP: 판 2,450 에 한 번 임무 셋(11,000)과 "4판 하기" 한 번(2,000)
  const pass = { season: 1, xp: 2450, counts: { games: 4, top: 1, star3c5: 1, firsts: 10, orbs: 12 }, units: ['palkia'], types: ['fire', 'water'] }
  // 주마다 임무가 바뀌므로 첫째 주로 날짜를 멈춘다.
  const r = await lobby({ viewport: { width: 1280, height: 720 } }, async (r) => { await r.clock.setFixedTime(1_798_383_600_000 + 86_400_000); await r.addInitScript((p) => localStorage.setItem('pft:pass', JSON.stringify(p)), pass) })
  ok('저장된 경험치로 단계를 보임', /Lv\s*15/.test(await r.locator('.pass-card').innerText()) && (await r.locator('.pass-card').innerText()).includes('550 XP'))
  await shot(r, 'regress-pass-card')
  await r.locator('.pass-card').click(); await r.waitForSelector('.rewards'); await still(r)
  const shown = () => r.locator('.rewards li b').allInnerTexts().then((t) => t.join())
  ok('내 단계가 있는 쪽이 열림', (await shown()).startsWith('Lv.9,') && (await shown()).endsWith('Lv.16'))
  ok('받을 수 있음과 잠김을 글자로 알림', (await r.locator('.rewards .px2 > small').allInnerTexts()).join() === [...Array(7).fill('받을 수 있음'), '잠김'].join())
  ok('아래에 임무가 더 있는 것이 보임', await r.locator('.missions ul').evaluate((e) => { const b = e.getBoundingClientRect().bottom; return [...e.children].some((li) => { const q = li.getBoundingClientRect(); return q.top < b - 10 && q.bottom > b + 10 }) }))
  ok('끝낸 임무는 아래로', (await r.locator('.missions li').last().innerText()).includes('완료'))
  await shot(r, 'regress-pass')
  ok('고른 탭이 바탕과 구별됨', await r.locator('.missions [aria-pressed="true"]').evaluate((e) => getComputedStyle(e).backgroundColor !== getComputedStyle(e.closest('header')).backgroundColor && getComputedStyle(e).color !== getComputedStyle(e).backgroundColor))
  const next = r.getByRole('button', { name: '다음 보상' })
  await next.focus(); for (let i = 0; i < 6; i++) await r.keyboard.press('Enter')
  ok('키보드로 마지막 보상까지', (await shown()).endsWith('Lv.60') && (await r.locator('.rewards li').count()) === 4 && (await next.isDisabled()))
  ok('보상 칸의 글자가 안 잘림', await r.locator('.rewards .px2').evaluateAll((all) => all.every((e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth)))
  ok('끝까지 넘겨도 초점을 잃지 않음', await r.evaluate(() => document.activeElement !== document.body))
  await r.getByRole('button', { name: '한 번 임무' }).click()
  ok('한 번 임무 열한 개', (await r.locator('.missions li').count()) === 11); await shot(r, 'regress-pass-once')
  await r.locator('.missions ul').focus(); await r.keyboard.press('End'); await r.waitForTimeout(400)
  ok('키보드로 임무 목록을 내림', await r.locator('.missions ul').evaluate((e) => e.scrollTop > 0))
  await r.context().close()
})
await step('로비 상점', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } }, (q) => q.addInitScript(() => { localStorage['pft:shop'] ??= '{"dust":620,"owned":{}}' }))
  const panel = q.locator('.counter'), cell = (name) => q.locator('.wares button', { hasText: name }), purse = () => q.locator('.purse .dust').innerText(), focused = () => q.evaluate(() => document.activeElement.textContent)
  const shut = async () => { await q.keyboard.press('Escape'); await panel.waitFor({ state: 'detached' }) }
  const face = () => q.locator('.profile img').getAttribute('src')
  const before = await face()
  await q.locator('.lobby nav').getByRole('button', { name: '상점' }).focus(); await q.keyboard.press('Enter'); await q.locator('.market').waitFor(); await still(q)
  ok('파는 일곱과 처음 고른 트레이너', (await q.locator('.wares li').count()) === 8 && (await cell('땋은 머리 소녀').innerText()).includes('쓰는 중') && (await q.locator('.wares .dust').count()) === 7)
  ok('가진 별의모래가 보임', (await purse()).includes('620')); await shot(q, 'regress-market')
  ok('상점의 글자가 안 잘림', await q.locator('.wares :is(b, small, .dust)').evaluateAll((all) => all.every((e) => e.scrollWidth <= e.clientWidth)))
  ok('아래에 상품이 더 있는 것이 보임', await q.locator('.wares li').last().evaluate((e) => { const t = e.getBoundingClientRect().top, end = e.parentElement.getBoundingClientRect().bottom; return t < end - 10 && e.getBoundingClientRect().bottom > end }))
  // 칸을 빠르게 두 번 눌러도 창만 열린다. 두 번째가 사기 단추에 닿는 자리를 누른다.
  await cell('파란 머리핀').click(); await still(q); const at = await panel.locator('.main').boundingBox(); await shut()
  await q.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2); await q.waitForTimeout(300)
  ok('두 번 눌러도 사지 않음', (await panel.count()) === 1 && (await purse()).includes('620'))
  await shut(); ok('Esc 는 창만 닫음', (await q.locator('.market').count()) === 1)
  // 키보드로 고르고, 사고, 쓴다.
  await cell('꽃집 주인').focus(); await q.keyboard.press('Enter'); await still(q); await shot(q, 'regress-market-buy')
  ok('사는 창의 글자가 안 잘림', await panel.locator('.dialog-body > div').last().evaluate((e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth))
  await q.keyboard.press('Tab'); ok('값이 적힌 사기 단추', (await focused()) === '별의모래 500으로 사기'); await q.keyboard.press('Enter'); await panel.getByText('샀습니다').waitFor()
  ok('값만큼 줄고 보유 중이 됨', (await purse()).includes('120') && (await cell('꽃집 주인').innerText()).includes('보유 중') && (await focused()) === '쓰기')
  await q.keyboard.press('Enter'); ok('쓰면 쓰는 중이 됨', (await cell('꽃집 주인').innerText()).includes('쓰는 중') && !(await cell('땋은 머리 소녀').innerText()).includes('쓰는 중') && !(await panel.getByText('샀습니다').count())); await shot(q, 'regress-market-own')
  await shut(); ok('닫으면 누른 칸으로 초점이 돌아옴', (await focused()).includes('꽃집 주인'))
  await cell('선글라스').click(); ok('모자라면 얼마가 더 필요한지 알리고 살 수 없음', (await panel.getByRole('status').innerText()).includes('380이 더 필요') && !(await panel.locator('.main').count()))
  await q.reload(); await q.waitForSelector('.boot', { state: 'detached' }); const worn = await face(); ok('새로고침해도 산 트레이너', worn !== before)
  await menu(q, /AI 대전/)
  await q.locator('.trainer-tag').first().waitFor({ state: 'attached' }); await q.waitForTimeout(600); await shot(q, 'regress-market-game')
  await q.reload(); await q.locator('.versus .trainer-face').nth(7).waitFor(); const faces = await q.locator('.versus .trainer-face').evaluateAll((all) => all.map((e) => e.getAttribute('src')))
  ok('판에 다시 들어와도 산 트레이너가 나오고 여덟 명이 모두 다름', faces.length === 8 && new Set(faces).size === 8 && (await q.locator('.versus li[data-me="true"] img').getAttribute('src')) === worn); await q.context().close()
})
await step('로비 안내', async () => {
  const q = await lobby({}, (q) => q.addInitScript(() => localStorage.setItem('pft:match', 'x')))
  ok('깨진 저장 안내', (await q.locator('.lobby > p').innerText()).includes('불러올 수 없')); await q.context().close()
})
const odd = [...errs].filter((e) => !/Failed to load|ERR_FAILED|dynamically imported|Context Lost/.test(e))
ok(`오류 없음 ${odd}`, !odd.length)
await b.close()
