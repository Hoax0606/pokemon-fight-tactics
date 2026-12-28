// 마우스 없이도, 화면을 확대해도 할 수 있는지 본다.
import { PREP, lobby, menu, ok, open, reconnect, shot } from './common.mjs'
const { b, p, errs } = await open()
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 120)}`, false) } }
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s,s.players[0]);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await reconnect(p); await p.waitForSelector('canvas'); await p.waitForTimeout(500) }
const focus = (sel) => p.locator(sel).first().focus()
const key = async (k, wait = 120) => { await p.keyboard.press(k); await p.waitForTimeout(wait) }
/** 초점이 이 안에 있는가 */
const inside = (sel) => p.evaluate((sel) => !!document.activeElement?.closest(sel) && document.activeElement !== document.body, sel)
const size = (sel) => p.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().width, sel)

await step('확대', async () => {
  await lobby(p); const cdp = await p.context().newCDPSession(p)
  const view = async (width, height, deviceScaleFactor) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }); await p.waitForTimeout(250) }
  await view(1280, 720, 1); const was = await size('.play')
  await view(853, 480, 1.5); ok('브라우저에서 1.5배로 확대하면 단추도 1.5배', Math.abs((await size('.play')) * 1.5 / was - 1.5) < 0.03)
  await shot(p, 'a11y-zoom'); await view(1280, 720, 1); ok('확대를 풀면 원래 크기', Math.abs((await size('.play')) - was) < 1)
  await view(960, 540, 1); ok('창만 줄이면 지금처럼 단추를 줄여 맞춤', (await size('.play')) < was * 0.8)
  await cdp.send('Emulation.clearDeviceMetricsOverride'); await p.setViewportSize({ width: 1280, height: 720 })
})
await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
await load(`(s,me)=>{s.round=6;s.nextUid=5000;me.level=6;me.gold=50;me.items=['atk','hp','def'];const ids=Object.keys(s.pool);me.units=[0,1,2].map((i)=>({uid:900+i,defId:ids[i*4],star:1,items:i?[]:['hp'],pos:{zone:'board',row:1,col:i+2}}))}`)

await step('초점', async () => {
  await key('Tab'); await focus('.unit-list button'); await key('Enter')
  ok('키보드로 유닛 정보를 엶', await p.locator('.info').isVisible()); await shot(p, 'a11y-unit')
  await focus('.info .close'); await key('Enter'); ok('정보 창을 닫으면 초점이 유닛 목록으로', !(await p.locator('.info').isVisible()) && (await inside('.unit-list')))
  await key('Enter'); await focus('.info .sell'); await key('Enter'); ok('팔아도 초점이 유닛 목록에 남음', (await inside('.unit-list')) && (await p.locator('.unit-list button').count()) >= 2)
  const had = await p.locator('.items [data-item]').count(); await focus('.items [data-item="0"]'); await key('Enter'); await focus('.unit-list button'); await key('Enter')
  ok('아이템을 줘도 초점이 남음', (await inside('.unit-list, .items')) && (await p.locator('.items [data-item]').count()) === had - 1)
})
await step('설명', async () => {
  await focus('.items [data-item="0"]'); await key('Tab'); await key('Shift+Tab'); ok('아이템에 초점이 오면 설명', await p.locator('.items .about').count()); await key('Escape'); ok('Esc 로 아이템 설명이 닫힘', !(await p.locator('.items .about').count()))
  await focus('.cards button'); await key('Tab'); ok('카드에 초점이 오면 설명과 이어짐', (await p.locator('#card-tip').count()) && (await p.evaluate(() => document.activeElement.getAttribute('aria-describedby') === 'card-tip'))); await key('Escape'); ok('Esc 로 카드 설명이 닫힘', !(await p.locator('.card-tip').count()))
  const tip = p.locator('.gold .tip'); await p.locator('.gold').hover(); ok('골드에 올리면 설명', await tip.isVisible()); await key('Escape'); ok('Esc 로 골드 설명이 닫힘', !(await tip.isVisible())); await p.mouse.move(640, 90); await p.locator('.gold').hover(); ok('다시 올리면 또 뜸', await tip.isVisible()); await p.mouse.move(640, 90)
  await focus('.synergy'); await key('Tab'); await key('Shift+Tab'); ok('시너지의 포켓몬 이름이 키보드로도 보임', await p.locator('.member-names').isVisible()); await shot(p, 'a11y-synergy'); await key('Escape')
  await focus('.unit-list button'); await key('Enter'); await focus('.info .close'); await key('Tab'); for (let i = 0; i < 4 && !(await inside('.stat')); i++) await key('Tab')
  ok('능력치의 뜻이 키보드로도 보임', await p.locator('.stat .tip').first().isVisible()); await shot(p, 'a11y-stat'); await key('Escape')
})
await step('팀 짜기', async () => {
  await key('t', 300); await p.locator('.plan-pool button').first().click(); await focus('.plan-types li'); await p.waitForTimeout(80); ok('켜지는 시너지의 설명이 보임', (await p.locator('.plan-told').innerText()).length > 4); await shot(p, 'a11y-planner'); await key('Escape', 300)
})
await step('단축키 끄기', async () => {
  await p.getByRole('button', { name: '설정' }).click(); await p.locator('.option', { hasText: '단축키' }).getByText('끔').click(); await shot(p, 'a11y-keys'); await key('Escape', 300)
  const gold = () => p.locator('.gold > b').innerText(), was = await gold(); await key('d', 200); await key('f', 200)
  ok('끄면 글자 키가 아무것도 안 함', was === (await gold()) && !(await p.locator('.reroll kbd').count())); await focus('.reroll'); await key('Enter', 200); ok('단추로는 됨', was !== (await gold()))
})
ok('오류 없음', !errs.size); if (errs.size) console.log([...errs]); await b.close()
