// 검수에서 찾은 문제가 다시 생기지 않는지 본다.
import { ok, open, shot } from './common.mjs'
const { b, p, errs } = await open()
const save = () => p.evaluate(() => JSON.parse(localStorage['pft:match']))
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await p.getByRole('button', { name: '이어하기' }).click(); await p.waitForSelector('canvas'); await p.waitForTimeout(700) }
const team = `s=>{const me=s.players[0];s.round=4;me.level=9;me.gold=50;me.items=['hp'];s.nextUid=5000;const ids=Object.keys(s.pool);const u=(uid,d,row,col,items=[])=>({uid,defId:ids[d],star:1,items,pos:{zone:'board',row,col}});me.units=[u(900,0,0,3,['hp+atk','def+def','mana']),u(901,2,1,2),u(902,4,1,3)]}`
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 90)}`, false) } }
await p.getByRole('button', { name: '새 게임' }).click(); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
await load(team)
await step('뒤 유닛', async () => {
  // 화면을 훑으며 고른 유닛이 바뀌는 지점을 찾는다: 뒤 유닛의 배 부분
  const picks = []
  for (const y of [302, 288, 272]) { await p.keyboard.press('Escape'); await p.mouse.click(622, y); await p.waitForTimeout(90); picks.push(await p.locator('.info h2').innerText()) }
  ok('뒤 유닛 선택 ' + picks.join('/'), picks.filter((t) => t.startsWith('임시 1')).length >= 2)
  await shot(p, 'regress-units')
})
await step('아이템', async () => {
  await p.keyboard.press('Escape'); await p.mouse.click(622, 280); await p.waitForTimeout(150)
  const r = await p.evaluate(() => { const i = document.querySelector('.equipped')?.getBoundingClientRect(), s = document.querySelector('.info .btn').getBoundingClientRect(); return i && [i.bottom, s.top] })
  ok('장착 아이템이 버튼에 안 가림 ' + r, r && r[0] <= r[1] + 1)
})
await step('키보드 선택', async () => { await p.keyboard.press('Escape'); await p.getByRole('button', { name: /임시 3.*보드/ }).focus({ timeout: 800 }); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok('키보드로 유닛 선택', (await p.locator('.info h2').innerText()).startsWith('임시 3')) })
await step('구매 뒤 초점', async () => { await p.locator('button.card').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok('구매 뒤 초점 유지', await p.evaluate(() => document.activeElement.classList.contains('card'))) })
await step('두 번 Enter', async () => {
  await p.getByRole('button', { name: '물결' }).click(); await p.getByRole('button', { name: '전투 시작' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await p.keyboard.press('Enter'); await p.waitForTimeout(80)
  ok('Enter 두 번에 속도 유지', !(await p.evaluate(() => localStorage['pft:settings'] ?? '')).includes('"battleSpeed":2'))
  await p.locator('.timer').waitFor({ timeout: 50000 }); await p.waitForTimeout(150); ok('구경 뒤 내 보드로 복귀', (await p.locator('.banner').innerText()).includes('배치'))
  ok('알림 영역 항상 있음', await p.evaluate(() => getComputedStyle(document.querySelector('.toast')).display !== 'none'))
})
await step('설정 중 멈춤', async () => { await p.getByRole('button', { name: '설정' }).click(); const t = await p.locator('.timer').innerText(); await p.waitForTimeout(2200); ok('설정 중 시간 멈춤', t === (await p.locator('.timer').innerText())); await p.keyboard.press('Escape') })
await step('낮은 화면', async () => {
  await p.setViewportSize({ width: 1280, height: 593 }); await p.waitForTimeout(300); await shot(p, 'regress-low')
  ok('593px에서 상점 보임', await p.evaluate(() => document.querySelector('.shop').getBoundingClientRect().bottom <= innerHeight + 1)); await p.setViewportSize({ width: 1280, height: 720 })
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
await step('그래픽 끊김', async () => { await p.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.waitForTimeout(300); ok('그래픽 끊김 안내', await p.getByText('그래픽 연결이 끊겼습니다').count()) })
await step('새 게임 확인', async () => { await p.reload(); const r = (await save()).round; let asked = false; p.on('dialog', (d) => { asked = true; d.dismiss() }); await p.getByRole('button', { name: '새 게임' }).click(); await p.waitForTimeout(300); ok('새 게임 전 확인, 저장 유지', asked && (await save()).round === r) })
await step('파일 못 받음', async () => { await p.route('**/Board-*.js', (r) => r.abort()); await p.reload(); await p.waitForTimeout(700); ok('보드 파일 실패 안내', await p.getByRole('button', { name: '다시 불러오기' }).count()) })
await step('처음 화면 그래픽 끊김', async () => {
  const q = await b.newPage({ viewport: { width: 1280, height: 720 } })
  await q.goto(process.env.URL); await q.waitForSelector('canvas'); await q.waitForTimeout(500)
  await q.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await q.waitForTimeout(300)
  ok('처음 화면에 누를 수 없는 안내가 없음', !(await q.locator('.lost').isVisible()))
  await q.getByRole('button', { name: '새 게임' }).click({ timeout: 3000 }); await q.waitForSelector('.shop', { timeout: 3000 })
  ok('끊긴 뒤에도 새 게임 시작', true)
  await q.close()
})
const odd = [...errs].filter((e) => !/Failed to load|ERR_FAILED|dynamically imported|Context Lost/.test(e))
ok(`오류 없음 ${odd}`, !odd.length)
await b.close()
