// 싸우다가 새로고침하면 싸우던 때부터 이어지는지, 로비에서도 팀을 짤 수 있는지 본다.
import { PREP, lobby, menu, ok, open, reconnect, shot } from './common.mjs'
const { b, p, errs } = await open()
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 120)}`, false) } }
const read = (k) => p.evaluate((k) => JSON.parse(localStorage[k] ?? 'null'), k)
const left = async () => parseInt(await p.locator('.battle-timer').innerText())
const begin = async () => { await p.getByRole('button', { name: '전투 시작' }).click(); await p.locator('.battle-timer').waitFor() }
/** 새로고침하고, 그동안 흐른 시간만큼 시계도 갔는지 본다. */
const flows = async (name, pic) => {
  const [before, t] = [await left(), Date.now()]; await p.reload(); await reconnect(p)
  const [now, away] = [await left(), (Date.now() - t) / 1000]; await shot(p, pic)
  ok(`${name} (${before}초 → ${now}초, ${away.toFixed(1)}초 지남)`, Math.abs(before - now - away) <= 1.6)
}
/** 전투 시계가 이만큼(초) 갈 때까지 기다린다. */
const fought = (s) => p.waitForFunction((s) => { const c = JSON.parse(localStorage['pft:clock'] ?? '{}'); return c.seed === JSON.parse(localStorage['pft:match']).fights[0]?.seed && c.tick >= s * 30 }, s, { timeout: 30000 })
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s,s.players[0]);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await reconnect(p); await p.waitForTimeout(500) }

await step('로비의 팀 짜기', async () => {
  await lobby(p); await p.locator('.play').click(); await p.getByRole('button', { name: 'AI 대전' }).click()
  await p.waitForTimeout(500); await shot(p, 'rejoin-room')
  const [start, all] = await Promise.all([p.locator('.start-match').boundingBox(), p.viewportSize()]); ok('게임 시작이 가운데', Math.abs(start.x + start.width / 2 - all.width / 2) < 1)
  await p.getByRole('button', { name: '팀 짜기' }).click(); await p.locator('.plan-pool button').nth(2).click(); await p.waitForTimeout(400); await shot(p, 'rejoin-planner')
  await p.keyboard.press('Escape'); await p.locator('.planner').waitFor({ state: 'detached', timeout: 2000 }); ok('창만 닫히고 로비에 남음', (await p.locator('.room').count()) === 1 && !(await p.locator('.planner').count()))
  ok('짠 팀이 저장됨', (await read('pft:plans')).teams[0].length === 1); await p.reload(); await p.locator('.boot').waitFor({ state: 'detached' })
})
await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
await step('야생과 싸우다 새로고침', async () => {
  await begin(); await fought(4); const was = await read('pft:match'); await flows('야생과의 전투가 흐름', 'rejoin-wild')
  const s = await read('pft:match'); ok('같은 전투', s.phase === 'battle' && s.round === was.round && s.fights[0].seed === was.fights[0].seed)
  await p.locator('.timer').waitFor({ timeout: 60000 }); ok('끝나면 다음 라운드', (await read('pft:match')).round === was.round + 1)
})
const team = `(s,me)=>{s.round=5;s.nextUid=5000;me.level=6;me.gold=50;const ids=Object.keys(s.pool);const u=(uid,d,c)=>({uid,defId:ids[d],star:2,items:[],pos:{zone:'board',row:1,col:c}});me.units=[0,1,2,3].map((i)=>u(900+i,i*3,i+1));for(const q of s.players.slice(1))q.units=[0,1,2].map((i)=>u(1000+q.id*9+i,i*4+1,i+2))}`
await step('사람과 싸우다 새로고침', async () => {
  // 홀수 씨앗은 상대의 맵에서 싸운다.
  for (let rng = 11; ; rng += 7) { await load(`(s,me)=>{(${team})(s,me);s.rng=${rng}}`); await begin(); if ((await read('pft:match')).fights[0].seed % 2) break }
  await fought(3); await shot(p, 'rejoin-away-before'); const was = await read('pft:match'); await flows('상대 맵에서도 흐름', 'rejoin-away')
  // 승부가 나고 결과를 보는 동안
  await p.waitForFunction(() => JSON.parse(localStorage['pft:match']).paid, null, { timeout: 60000 }); const paid = await read('pft:match')
  await p.waitForTimeout(300); await p.reload(); await reconnect(p)
  await p.locator('.timer, .versus').first().waitFor({ timeout: 20000 }); await p.locator('.timer').waitFor({ timeout: 20000 })
  const s = await read('pft:match'), me = s.players[0], h = me.history.at(-1)
  ok('승부가 난 뒤 새로고침해도 다음 라운드로 감', s.round === was.round + 1 && s.phase === 'prep')
  ok(`승리 골드는 한 번만 (이김 ${h.won})`, paid.players[0].gold === was.players[0].gold + (h.won ? 1 : 0)); ok('진 만큼만 체력이 줄어듦', h.won ? me.hp === was.players[0].hp : me.hp < was.players[0].hp)
})
await step('연출 중 새로고침', async () => {
  await load(team); await begin(); await p.reload(); await reconnect(p); await fought(1); ok('등장하다 새로고침해도 전투가 시작됨', true)
})
await step('탭을 숨겼다가 새로고침', async () => {
  await load(team); await begin(); await fought(2); const [before, t] = [await left(), Date.now()]
  // 숨긴 탭에서는 화면이 그려지지 않는다.
  await p.evaluate(() => { window.requestAnimationFrame = () => 0 }); await p.waitForTimeout(5000); await p.reload(); await reconnect(p)
  const [now, away] = [await left(), (Date.now() - t) / 1000]; ok(`숨긴 동안도 흐름 (${before}초 → ${now}초, ${away.toFixed(1)}초 지남)`, Math.abs(before - now - away) <= 2.1)
})
await step('탭을 숨겼다가 돌아오기', async () => {
  await load(team); await begin(); await fought(2); const [before, t] = [await left(), Date.now()]
  await p.evaluate(() => { const raf = window.requestAnimationFrame, held = []; const turn = (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')) }
    window.requestAnimationFrame = (f) => held.push(f); turn(true); window.back = () => { window.requestAnimationFrame = raf; turn(false); held.forEach((f) => raf(f)) } })
  await p.waitForTimeout(5000); const froze = await left(); await p.evaluate(() => window.back()); await p.waitForTimeout(300)
  const [now, away] = [await left(), (Date.now() - t) / 1000]; ok(`돌아오면 그동안 흘러 있음 (${before}초 → 숨김 ${froze}초 → ${now}초, ${away.toFixed(1)}초 지남)`, froze >= before - 1 && Math.abs(before - now - away) <= 1.6)
})
await step('등장하는 동안 새로고침', async () => {
  await load(team); await begin(); const t = Date.now(); await p.waitForTimeout(1200); await p.reload(); await reconnect(p); await fought(1); const took = (Date.now() - t) / 1000
  ok(`등장을 처음부터 다시 하지 않음 (${took.toFixed(1)}초)`, took < 8)
})
await step('오래 나가 있기', async () => {
  const round = (await read('pft:match')).round
  // 떠난 시각을 하루 전으로 돌린다. 화면을 떠날 때 다시 적히므로 새 화면이 뜨기 전에 고친다.
  await p.addInitScript(() => { const c = JSON.parse(localStorage['pft:clock'] ?? 'null'); if (c && !sessionStorage.old) { sessionStorage.old = 1; c.at -= 864e5; localStorage['pft:clock'] = JSON.stringify(c) } })
  await p.reload(); await reconnect(p); await shot(p, 'rejoin-late'); ok('돌아오면 결과부터 보임', (await p.locator('.battle-timer').count()) === 1)
  await p.locator('.timer').waitFor({ timeout: 6000 }); ok('이어서 다음 라운드 하나만 감', (await read('pft:match')).round === round + 1)
})
ok('오류 없음', !errs.size); if (errs.size) console.log([...errs]); await b.close()
