// 검수에서 찾은 문제가 다시 생기지 않는지 본다.
import { menu, ok, open, shot } from './common.mjs'
const { b, p, errs } = await open()
const save = () => p.evaluate(() => JSON.parse(localStorage['pft:match']))
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await menu(p, '이어하기'); await p.waitForSelector('canvas'); await p.waitForTimeout(700) }
const team = `s=>{const me=s.players[0];s.round=4;me.level=9;me.gold=50;me.items=['hp'];s.nextUid=5000;const ids=Object.keys(s.pool);const u=(uid,d,row,col,items=[])=>({uid,defId:ids[d],star:1,items,pos:{zone:'board',row,col}});me.units=[u(900,0,0,3,['hp+atk','def+def','mana']),u(901,2,1,2),u(902,4,1,3)];for(const q of s.players.slice(1))q.units=[0,1].map(i=>({...u(1000+q.id*9+i,2,0,2+i),star:2}))}`
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 90)}`, false) } }
await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
await load(team)
await step('뒤 유닛', async () => {
  // 화면을 훑으며 고른 유닛이 바뀌는 지점을 찾는다: 뒤 유닛의 배 부분
  const picks = []
  for (const y of [302, 288, 272]) { await p.keyboard.press('Escape'); await p.mouse.click(622, y); await p.waitForTimeout(90); picks.push(await p.locator('.info').innerText()) }
  ok('뒤 유닛 선택 ' + picks.map((t) => t.split('\n')[0]).join('/'), picks.filter((t) => t.startsWith('불꽃숭이')).length >= 2)
  await shot(p, 'regress-units')
})
const inStage = () => p.evaluate(() => { const r = document.querySelector('.info').getBoundingClientRect(), s = document.querySelector('.stage').getBoundingClientRect(); return r.height > 0 && r.top >= s.top && r.bottom <= s.bottom && r.left >= 0 && r.right <= innerWidth })
await step('툴팁', async () => {
  await p.keyboard.press('Escape'); await p.mouse.move(640, 80); await p.waitForTimeout(150)
  ok('빈 땅에서는 툴팁 없음', !(await p.locator('.info').isVisible()))
  await p.mouse.move(622, 300); await p.waitForTimeout(150)
  const text = await p.locator('.info').innerText()
  ok('올리기만 해도 기술과 아이템이 보인다', text.includes('플레어드라이브') && /물리 피해 \d+/.test(text) && !/[{}]/.test(text) && text.includes('맥스업') && (await inStage()))
})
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
    for (let y = 230; y < 420 && !hit; y += 18) for (let x = 460; x < 820 && !hit; x += 24) { await p.mouse.move(x, y); hit = await p.locator('.info').isVisible() }
    await p.mouse.down(); await p.mouse.up(); await p.mouse.move(640, 60); await p.waitForTimeout(100)
    if (await p.locator('.info').isVisible()) break
  }
  ok('전투 중 누른 유닛의 툴팁이 고정됨', (await p.locator('.info').isVisible()) && (await p.locator('.topbar').innerText()).includes('전투 중'))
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
  await p.getByRole('button', { name: '설정' }).click(); ok('저장이 막히면 나가기 전에 알림', await p.locator('dialog').getByText('이어할 수 없습니다').count()); await p.keyboard.press('Escape')
})
await step('창 줄이기', async () => {
  const was = p.viewportSize()
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(400)
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(400)
  const right = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.stage, .stage canvas, .panel')].map((e) => e.getBoundingClientRect().right)))
  ok(`창을 줄이면 화면이 따라옴 ${right}`, right <= 1280)
  await p.setViewportSize(was)
})
await step('그래픽 끊김', async () => { await p.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.waitForTimeout(300); ok('그래픽 끊김 안내', await p.getByText('그래픽 연결이 끊겼습니다').count()); ok('끊겨도 상점과 설정과 다시 불러오기를 누를 수 있음', await p.evaluate(() => ['.reroll', '.topbar [aria-label="설정"]', '.lost .btn'].every((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }))) })
await step('새 게임 확인', async () => { await p.reload(); const r = (await save()).round; let asked = false; p.on('dialog', (d) => { asked = true; d.dismiss() }); await menu(p, 'AI 대전'); await p.waitForTimeout(300); ok('새 게임 전 확인, 저장 유지', asked && (await save()).round === r) })
await step('파일 못 받음', async () => { await p.route('**/Board-*.js', (r) => r.abort()); await p.reload(); await menu(p, '이어하기'); await p.waitForTimeout(700); ok('보드 파일 실패 안내', await p.getByRole('button', { name: '다시 불러오기' }).count()) })
await step('로비 키보드', async () => {
  const q = await b.newPage({ viewport: { width: 1280, height: 720 } })
  await q.goto(process.env.URL); await q.waitForSelector('.lobby')
  const focus = () => q.evaluate(() => document.activeElement.innerText)
  ok('로비에서 플레이에 초점', (await focus()).startsWith('플레이'))
  await q.keyboard.press('Enter'); await q.waitForSelector('.pick')
  ok('모드는 세 개', (await q.locator('.pick li b').allInnerTexts()).join() === 'AI 대전,일반전,랭크전')
  ok('게임 선택에서 AI 대전에 초점', (await focus()).startsWith('AI 대전'))
  ok('준비 중 모드는 못 누름', (await q.locator('.pick li button:disabled').count()) === 2)
  await q.mouse.click(5, 300); await q.keyboard.press('Escape')
  ok('Esc 로 로비에 돌아와 플레이에 초점', (await focus()).startsWith('플레이'))
  await q.keyboard.press('Enter'); await q.getByRole('button', { name: '뒤로' }).click(); ok('뒤로 단추로 로비에 돌아옴', await q.locator('.lobby').isVisible())
  await q.locator('.play').click(); await q.waitForSelector('.pick'); await q.keyboard.press('Enter'); await q.waitForSelector('.shop'); ok('Enter 로 AI 대전 시작', true)
  await q.close()
})
const lobby = async (o, before = () => {}, quiet = false) => {
  const c = await b.newContext(o); const q = await c.newPage()
  if (!quiet) { q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); q.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300))) }
  await before(q); await q.goto(process.env.URL); await q.waitForTimeout(1500); return q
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
  const q = await lobby({ viewport: { width: 1280, height: 720 } })
  // 도트 하나가 화면에서 몇 px 인가
  const dot = async (width, height) => { await q.setViewportSize({ width, height }); await q.waitForTimeout(250); return q.evaluate(() => { const c = document.querySelector('.town canvas'); return (c.getBoundingClientRect().width / c.width) * c.getContext('2d').getTransform().a }) }
  const sizes = []; for (const h of [720, 800, 880, 960, 1040, 1080]) sizes.push(await dot(Math.round((h * 16) / 9), h))
  ok(`창을 키우면 마을이 조금씩 커짐 ${sizes.map((d) => d.toFixed(2))}`, sizes.every((d, i) => !i || (d > sizes[i - 1] && d - sizes[i - 1] < 0.3)))
  for (const [w, h] of [[1600, 900], [1100, 620], [1024, 576], [960, 540]]) {
    const d = await dot(w, h) // 빨간 지붕 집의 오른쪽 끝은 640×360 도트 화면에서 x 458 이다.
    ok(`${w}x${h} 친구 창과 플레이가 집을 안 가림`, await q.evaluate((house) => ['.friends', '.play'].every((x) => document.querySelector(x).getBoundingClientRect().left >= house), w / 2 + (458 - 320) * d))
  }
  for (const [w, h] of [[1280, 720], [1440, 810], [1780, 960], [1920, 1080], [2560, 1440]]) {
    await dot(w, h)
    const part = await q.evaluate(() => ['.friends', '.main'].map((x) => +(document.querySelector(x).getBoundingClientRect().width / innerWidth).toFixed(3)))
    ok(`${w}x${h} 친구 창과 큰 단추가 화면 폭의 20% 이하 ${part}`, part.every((v) => v <= 0.2))
    ok(`${w}x${h} 친구 추가가 한 줄`, await q.evaluate(() => { const b = document.querySelector('.friends button'), r = document.createRange(); r.selectNodeContents(b); return new Set([...r.getClientRects()].map((c) => c.top)).size === 1 }))
  }
  const panel = async (w, h) => { await dot(w, h); return q.evaluate(() => document.querySelector('.friends').getBoundingClientRect().width) }
  ok('2560 모니터에서 전체 화면을 켜고 꺼도 창 크기가 같음', (await panel(2560, 1290)) === (await panel(2560, 1440)))
  for (const [w, h] of [[1280, 720], [960, 540], [390, 700]]) {
    await dot(w, h)
    ok(`${w}x${h} 큰 단추의 글자가 한 줄이고 안 넘침`, await q.evaluate(() => { const b = document.querySelector('.main'), t = b.querySelector('small').getBoundingClientRect(); return t.height < 30 && b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight && t.bottom <= b.getBoundingClientRect().bottom - 6 }))
  }
  for (const [w, h] of [[2560, 1440], [1920, 950], [1600, 900], [1280, 720], [1100, 620], [960, 540], [1093, 500]]) {
    const d = await dot(w, h) // 파란 지붕 집의 굴뚝 꼭대기는 640×360 도트 화면에서 y 47 이다.
    ok(`${w}x${h} 로고가 집을 안 가림`, await q.evaluate((house) => { const i = document.querySelector('.title h1 img'); const r = i?.getBoundingClientRect(); return !!r && i.naturalWidth > 0 && r.top >= 0 && r.height >= 40 && r.bottom <= house }, h / 2 + (47 - 180) * d))
  }
  const big = await dot(2560, 1440); ok(`큰 창에서도 도트가 3px 를 안 넘음 ${big}`, big <= 3.001)
  await q.context().close()
})
await step('게임 선택 카드 크기', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } })
  await q.locator('.play').click()
  for (const [width, height] of [[1280, 720], [1440, 810], [1780, 960], [1920, 1080], [2560, 1440]]) {
    await q.setViewportSize({ width, height }); await q.waitForTimeout(150)
    const [w, h, fits] = await q.evaluate(() => { const r = [...document.querySelectorAll('.pick li button')].map((x) => x.getBoundingClientRect()); return [(r[2].right - r[0].left) / innerWidth, r[0].height / innerHeight, [...document.querySelectorAll('.pick li button')].every((x) => x.scrollHeight <= x.clientHeight)] })
    ok(`${width}x${height} 카드 셋이 폭 60%, 높이 50% 이하이고 안 넘침 ${w.toFixed(2)},${h.toFixed(2)}`, w <= 0.6 && h <= 0.5 && fits)
  }
  await q.context().close()
})
await step('로비 확대', async () => {
  const saved = await p.evaluate(() => localStorage['pft:match'])
  const long = saved.replace(/"round":\d+/, '"round":999')
  for (const [width, height] of [[960, 540], [1280, 720], [1920, 1080]]) {
    const q = await lobby({ viewport: { width, height } }, (q) => q.addInitScript((m) => localStorage.setItem('pft:match', m), long))
    ok(`${width}x${height} 라운드 숫자가 길어도 이어하기가 안 넘침`, await q.evaluate(() => { const b = document.querySelector('.resume'), t = b?.querySelector('small'); return !!t && t.textContent.startsWith('999') && t.getBoundingClientRect().height < 30 && b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight }))
    await q.context().close()
  }
  for (const [width, height] of [[640, 360], [853, 480], [960, 540], [1024, 640], [1024, 576], [1093, 500], [1280, 1000]]) {
    // 이어하기까지 있어 창이 가장 높은 때를 본다.
    const q = await lobby({ viewport: { width, height } }, (q) => q.addInitScript((m) => localStorage.setItem('pft:match', m), saved))
    const clean = (boxes) => q.evaluate((boxes) => {
      const r = (e) => e.getBoundingClientRect()
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
      const all = [...document.querySelectorAll(boxes)]
      return all.length > 2 && all.every((a, i) => r(a).left >= 0 && r(a).right <= innerWidth && a.scrollWidth <= a.clientWidth && a.scrollHeight <= a.clientHeight && all.every((b, j) => i === j || !hit(r(a), r(b))))
    }, boxes)
    ok(`${width}x${height} 로비 창이 안 잘리고 안 겹침`, (await q.locator('.resume').count()) && (await clean('.title h1, .lobby-top button, .friends, .lobby button, .title > footer')))
    if (width > 480) ok(`${width}x${height} 로고와 설정이 한 줄`, await q.evaluate(() => { const [a, b] = ['.title h1 img', '.lobby-top button'].map((x) => document.querySelector(x).getBoundingClientRect()); return b.height < 60 && a.right < b.left && a.top < b.bottom && b.top < a.bottom }))
    await q.locator('.play').click()
    ok(`${width}x${height} 게임 선택 카드가 안 잘리고 안 겹침`, await clean('.pick h1, .pick header button, .pick li button'))
    const last = q.locator('.pick li button').last(); await last.scrollIntoViewIfNeeded()
    ok(`${width}x${height} 마지막 카드까지 볼 수 있음`, await last.evaluate((e) => { const c = e.getBoundingClientRect(), f = document.querySelector('.title > footer').getBoundingClientRect(); return c.bottom <= innerHeight + 1 && (c.bottom <= f.top || f.bottom <= c.top) }))
    await q.context().close()
  }
})
await step('로비에서 하던 판', async () => {
  const saved = await p.evaluate(() => localStorage['pft:match'])
  const q = await lobby({}, (q) => q.addInitScript((m) => localStorage.setItem('pft:match', m), saved))
  const focus = () => q.evaluate(() => document.activeElement.className)
  ok('하던 판이 있으면 이어하기에 초점', (await focus()).includes('resume'))
  await q.locator('.play').focus(); await q.keyboard.down('Enter'); await q.waitForSelector('.pick')
  let asked = false; q.on('dialog', (d) => { asked = true; d.dismiss() })
  await q.keyboard.down('Enter'); await q.waitForTimeout(200); await q.keyboard.up('Enter')
  ok('Enter 를 누르고 있어도 한 화면만 넘어감', !asked && (await q.locator('.pick').isVisible()))
  await q.keyboard.press('Escape'); ok('돌아오면 누르던 플레이에 초점', (await focus()).includes('play'))
  await q.getByRole('button', { name: '설정' }).click(); ok('설정 제목은 제목 글꼴', await q.locator('.settings h2').evaluate((e) => getComputedStyle(e).fontFamily.includes('Galmuri11')))
  await q.context().close()
})
await step('로비 안내', async () => {
  const q = await lobby({}, (q) => q.addInitScript(() => localStorage.setItem('pft:match', 'x')))
  ok('깨진 저장 안내', (await q.locator('.lobby p').innerText()).includes('불러올 수 없')); await q.context().close()
})
const odd = [...errs].filter((e) => !/Failed to load|ERR_FAILED|dynamically imported|Context Lost/.test(e))
ok(`오류 없음 ${odd}`, !odd.length)
await b.close()
