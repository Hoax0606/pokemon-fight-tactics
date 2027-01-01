// 상점에서 산 것을 꾸미기에서 고르고, 고른 맵과 이로치가 판에 나오는지 본다.
import { PREP, ok, open, reconnect, shot, still } from './common.mjs'

const { b, errs } = await open()
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 90)}`, false) } }
const lobby = async (o, before = () => {}, quiet = false, query = '') => {
  const c = await b.newContext(o); const q = await c.newPage()
  if (!quiet) { q.on('pageerror', (e) => errs.add(`PAGE ${e.message}`)); q.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300))) }
  await before(q); await q.goto(process.env.URL + query); await q.waitForSelector('.lobby'); await q.waitForSelector('.boot', { state: 'detached' }); await q.waitForTimeout(500); return q
}
await step('꾸미기', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } }, (q) => q.addInitScript(() => { localStorage['pft:shop'] ??= '{"dust":1900,"owned":{"trainer:florist":[500,"dust"]}}' }))
  const box = q.locator('.locker'), cell = (name) => box.locator('.wares button', { hasText: name }), wear = () => q.evaluate(() => JSON.parse(localStorage['pft:settings']).wear)
  await q.locator('.lobby nav').getByText('꾸미기').click(); await box.waitFor(); await still(q)
  ok('가진 트레이너만 보임', (await box.locator('.wares li').count()) === 2 && (await cell('땋은 머리 소녀').getAttribute('aria-pressed')) === 'true')
  await cell('꽃집 주인').focus(); await q.keyboard.press('Enter'); ok('누르면 바로 바뀜', (await cell('꽃집 주인').getAttribute('aria-pressed')) === 'true' && (await wear()).trainer === 'florist'); await shot(q, 'regress-locker')
  await box.getByText('상점', { exact: true }).click(); await q.locator('.market').waitFor(); await q.locator('.aisles').getByText('맵').click(); await still(q); await shot(q, 'regress-market-map')
  ok('맵 열아홉', (await q.locator('.wares li').count()) === 19 && (await q.locator('.wares .dust').count()) === 18)
  await q.locator('.wares button', { hasText: '바다 위 경기장' }).click(); await q.locator('.counter .main').focus(); await q.keyboard.press('Enter'); await q.getByText('샀습니다').waitFor(); await q.keyboard.press('Escape'); await q.locator('.counter').waitFor({ state: 'detached' })
  await q.getByText('뒤로').click(); await q.locator('.play').click(); await q.getByRole('button', { name: /AI 대전/ }).click(); await q.locator('.room').getByText('꾸미기').click(); await box.locator('.aisles').getByText('맵').click()
  ok('게임 로비에서 산 맵을 고름', (await box.locator('.wares li').count()) === 2); await cell('바다 위 경기장').click(); await still(q); await shot(q, 'regress-locker-map')
  ok('꾸미기의 글자가 안 잘림', await box.locator('.wares :is(b, small)').evaluateAll((all) => all.every((e) => e.scrollWidth <= e.clientWidth)))
  ok('트레이너는 그대로', JSON.stringify(await wear()) === '{"trainer":"florist","map":"sea","shinies":[]}'); await q.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })
  await q.locator('.start-match').click(); await q.waitForSelector('.game:not([inert])'); await q.waitForSelector('.versus', { state: 'detached' }); await q.waitForTimeout(600); await shot(q, 'regress-game-sea')
  // 오른쪽 가운데는 바다 맵이면 물빛, 1번 도로면 풀빛이다.
  const png = await q.screenshot({ clip: { x: 1180, y: 420, width: 20, height: 20 } }); const [r, g, blue] = await q.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = new OffscreenCanvas(1, 1).getContext('2d'); c.drawImage(i, 0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }, png.toString('base64'))
  ok('판에 고른 맵이 나옴', blue > r + 40 && blue > g)
  const look = async (x, y, w, h) => { const shotOf = (await q.screenshot({ clip: { x, y, width: w, height: h } })).toString('base64'); return q.evaluate(async ([b64, w, h]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(i, 0, 0); const d = c.getImageData(0, 0, w, h).data; let [r, g, b, dark] = [0, 0, 0, 0]; for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; dark += d[k] + d[k + 1] + d[k + 2] < 100 } return { r, g, b, dark } }, [shotOf, w, h]) }
  ok('둘레에 포켓몬이 서 있음', (await look(960, 235, 60, 60)).dark > 30)
  await q.locator('.players li button').nth(1).click(); await q.waitForTimeout(1500); const away = await look(1180, 420, 20, 20); ok('남의 맵은 1번 도로', away.g > away.b * 1.2 && away.g > away.r)
  await q.context().close()
})
await step('이로치', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } }, (q) => q.addInitScript(() => { localStorage['pft:shop'] ??= '{"dust":500,"owned":{"shiny:charizard":[250,"dust"]}}' }))
  const box = q.locator('.locker'), wear = () => q.evaluate(() => JSON.parse(localStorage['pft:settings']).wear.shinies.join())
  await q.locator('.lobby nav').getByText('상점').click(); await q.locator('.aisles').getByText('이로치').click(); await still(q); await shot(q, 'regress-market-shiny')
  ok('파는 아홉과 가진 파이리가 한 화면에 보임', (await q.locator('.wares li').count()) === 10 && (await q.locator('.wares').evaluate((e) => e.scrollHeight <= e.clientHeight)))
  await q.locator('.wares button', { hasText: '펄기아' }).click(); await q.locator('.counter .main').waitFor(); await still(q); ok('원래 색과 나란히 보임', (await q.locator('.colors canvas').count()) === 2); await shot(q, 'regress-market-shiny-buy')
  await q.locator('.counter .main').focus(); await q.keyboard.press('Enter'); await q.getByText('샀습니다').waitFor(); await q.getByRole('button', { name: '쓰기', exact: true }).click(); await q.getByRole('button', { name: '그만 쓰기' }).waitFor(); ok('사서 켬', (await wear()) === 'palkia')
  await q.keyboard.press('Escape'); await q.locator('.counter').waitFor({ state: 'detached' }); await q.getByText('뒤로').click()
  await q.locator('.lobby nav').getByText('꾸미기').click(); await box.locator('.aisles').getByText('이로치').click(); const cell = (n) => box.locator('.wares button', { hasText: n })
  await cell('파이리').click(); ok('둘을 함께 켬', (await wear()) === 'palkia,charizard'); await cell('펄기아').click(); ok('하나만 끔', (await wear()) === 'charizard' && (await cell('펄기아').getAttribute('aria-pressed')) === 'false'); await q.keyboard.press('Escape'); await box.waitFor({ state: 'detached' })
  await q.locator('.play').click(); await q.getByRole('button', { name: /AI 대전/ }).click()
  await q.locator('.room').getByText('꾸미기').click(); await box.getByText('상점', { exact: true }).click(); await q.locator('.aisles').getByText('이로치').click(); ok('모자란 것에 부족이라고 적힘', (await q.locator('.wares li', { hasText: '부족' }).count()) === 8)
  await q.getByText('뒤로').click(); ok('게임 로비에서 간 상점은 게임 로비로 돌아옴', (await q.locator('.room').count()) === 1)
  await q.locator('.start-match').click(); await q.waitForSelector('.game:not([inert])')
  // 나와 첫째 상대의 보드에 리자몽만 세운다. 원래 색은 주황, 이로치는 잿빛이다.
  const load = async (f = '()=>{}') => { await q.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`); await q.reload(); await reconnect(q); await q.waitForSelector('canvas'); await q.waitForTimeout(1200) }
  const team = `(s)=>{s.round=12;for(const p of s.players.slice(0,2)){p.level=6;p.units=[0,1,2,3].map((i)=>({uid:90000+p.id*100+i,defId:'charizard',star:3,items:[],pos:{zone:'board',row:1,col:1+i}}))}}`
  const orange = async (name) => { const png = await q.screenshot({ path: `e2e/out/${name}.png`, clip: { x: 360, y: 200, width: 560, height: 300 } }); return q.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); const d = c.getImageData(0, 0, i.width, i.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 170 && d[k + 1] < 90 && d[k + 2] < 60) n++; return n }, png.toString('base64')) }
  await load(team); const mine = await orange('regress-shiny-mine')
  await q.locator('.players li button').nth(1).click(); await q.waitForTimeout(1500); const other = await orange('regress-shiny-other')
  ok(`내 보드만 이로치 (주황 ${mine}, 남의 보드 ${other})`, other > 400 && mine < other / 4)
  // 밝은 맵이 비쳐도 읽히는지. 정보창 바탕의 가장 옅은 곳을 흰색 위에 겹쳐 글자색과 견준다.
  const faint = await q.evaluate(() => {
    const nums = (c) => c.match(/[\d.]+/g).map(Number), light = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const worst = (box, text) => Math.min(...getComputedStyle(box).backgroundImage.match(/rgba?\([^)]+\)/g).map((c) => { const [r, g, b, a = 1] = nums(c); const [x, y] = [light(nums(getComputedStyle(text).color).slice(0, 3)), light([r, g, b].map((v) => v * a + 255 * (1 - a)))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }))
    const all = [...document.querySelectorAll('.synergy')].flatMap((box) => [...box.querySelectorAll('*')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && !e.closest('.count, .hex')).map((e) => worst(box, e)))
    const me = document.querySelector(".players button[data-me='true']"); return !all.length ? 0 : Math.min(...all, worst(me, me.querySelector('.who'))).toFixed(2)
  })
  ok(`정보창 글자가 흰 배경 위에서도 4.5:1 이상 (${faint})`, +faint >= 4.5)
  await q.locator('.players li button').nth(0).click(); await q.waitForTimeout(800); await shot(q, 'regress-shiny-board')
  // 상대는 주황이 없는 펄기아로 채운다. 불꽃 효과가 지나가는 때가 있어 여러 번 재어 가장 적은 것을 본다.
  await load(`(s)=>{(${team})(s);for(const p of s.players.slice(1))p.units=[0,1].map((i)=>({uid:91000+p.id*100+i,defId:'palkia',star:2,items:[],pos:{zone:'board',row:1,col:2+i}}))}`)
  await q.getByRole('button', { name: '전투 시작' }).click(); await q.locator('.meter').waitFor(); await q.waitForTimeout(4500)
  let least = Infinity; for (let i = 0; i < 8; i++) { least = Math.min(least, await orange(`regress-shiny-battle`)); await q.waitForTimeout(250) }
  ok(`싸울 때도 이로치 (주황 ${least})`, least < other / 4)
  await load(`(s)=>{(${team})(s);s.round=30;s.players.slice(1).forEach((p,i)=>{p.hp=i?0:1;if(i){p.place=8-i;p.units=[]}else p.units=p.units.slice(0,1).map((u)=>({...u,star:1}))})}`)
  await q.getByRole('button', { name: '전투 시작' }).click(); await q.locator('.victory').waitFor({ timeout: 45000 }); await q.waitForTimeout(1500); await shot(q, 'regress-shiny-victory'); await q.context().close()
})
await step('두 탭', async () => {
  const q = await lobby({ viewport: { width: 1280, height: 720 } }, (q) => q.context().addInitScript(() => { localStorage['pft:shop'] ??= '{"dust":750,"owned":{"shiny:charizard":[250,"dust"],"trainer:florist":[500,"dust"]}}' }))
  const other = await q.context().newPage(); await other.goto(process.env.URL); await other.waitForSelector('.lobby'); await other.waitForSelector('.boot', { state: 'detached' })
  const wear = () => q.evaluate(() => JSON.parse(localStorage['pft:settings']).wear)
  const pick = async (p, aisle, name) => { await p.locator('.lobby nav').getByText('꾸미기').click(); await p.locator('.locker .aisles').getByText(aisle).click(); await p.locator('.locker .wares button', { hasText: name }).click(); await p.keyboard.press('Escape') }
  await pick(q, '이로치', '파이리'); await other.waitForTimeout(300); await pick(other, '트레이너', '꽃집 주인')
  const now = await wear(); ok('다른 탭에서 켠 이로치가 남음', now.trainer === 'florist' && now.shinies.join() === 'charizard'); await q.context().close()
})
ok(`오류 없음 ${[...errs]}`, !errs.size); await b.close()
