// 배치, 구매, 저장, 결과 화면까지 실제로 눌러 본다.
import { PREP, menu, ok, open, reconnect, shot as save_, still } from './common.mjs'
const { b, p, errs } = await open(); const shot = (n) => save_(p, `play-${n}`)
const banner = () => p.locator('.banner').innerText().then((t) => t.replace(/\s+/g, ' '))
const drag = async (x, y, x2, y2) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2, { steps: 4 }); await p.mouse.move(x2, y2, { steps: 4 }); await p.waitForTimeout(80); if (x2 === 640) await shot('a-drag'); await p.mouse.up(); await p.waitForTimeout(150) }
const save = () => p.evaluate(() => JSON.parse(localStorage['pft:match']))
const patch = (f) => p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`)
try {
  // 소리는 들을 수 없으므로 무엇을 얼마나 크게 틀었는지 적어 둔다.
  const listen = () => { window.played = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const row = { loop: this.loop, src: this.src, volume: this.volume, failed: false }; window.played.push(row); return play.call(this).catch((e) => { row.failed = e.name !== 'AbortError'; throw e }) } }
  await p.addInitScript(listen); await p.evaluate(listen)
  const cries = async () => { await p.waitForTimeout(400); return (await p.evaluate(() => window.played.splice(0))).filter((c) => !c.loop && !/\/(ui-|ball-open)/.test(c.src)) }
  await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(900)
  // 처음 받은 것과 산 두 장이 모두 같으면 2성으로 합쳐져 칸이 빈다. 다섯 장이 다 같지 않는 한 다른 것을 산다.
  const cards = (await save()).players[0].shop; const second = Math.max(1, cards.findIndex((c) => c !== cards[0]))
  await p.locator('button.card').nth(0).click(); await p.locator('button.card').nth(second).click(); await p.waitForTimeout(200)
  const bought = await cries(); ok(`살 때마다 한 번 운다 ${JSON.stringify(bought)}`, bought.length === 2 && bought.every((c) => c.volume > 0 && !c.failed))
  await p.mouse.click(376, 540); const tapped = await cries(); ok('누르면 한 번 운다', tapped.length === 1 && !tapped[0].failed)
  await p.mouse.click(376, 540, { button: 'right' }); ok('정보 창을 열 때도 한 번만 운다', (await cries()).length === 1); await p.keyboard.press('Escape')
  const ui = () => p.evaluate(() => window.played.splice(0).map((c) => c.src.match(/ui-(hover|click)/)?.[1]).filter(Boolean).join())
  await ui(); await p.getByRole('button', { name: '설정' }).hover(); await p.waitForTimeout(100); const over = await ui(); await p.getByRole('button', { name: '설정' }).click(); await p.waitForTimeout(100); const press = await ui(); ok(`단추에 올리면 한 번, 누르면 한 번 난다 (${over} / ${press})`, over === 'hover' && press.startsWith('click') && press.split('click').length === 2)
  await p.getByRole('slider', { name: '효과음' }).fill('0'); await still(p); await shot('a-settings'); await p.keyboard.press('Escape')
  await p.mouse.click(376, 540); ok('효과음을 끄면 울지 않는다', !(await cries()).length); await p.mouse.click(700, 200)
  await p.getByRole('button', { name: '설정' }).click(); await p.getByRole('slider', { name: '효과음' }).fill('60'); await p.keyboard.press('Escape')
  await drag(381, 515, 625, 400); ok('벤치에서 보드로', (await banner()) === '배치 1/1')
  let s = await save(); ok('놓은 칸', s.players[0].units.some((u) => u.pos.zone === 'board' && [2, 3].includes(u.pos.row)))
  await drag(446, 515, 520, 350); ok('배치 수 초과 거절: ' + (await p.locator('.toast').innerText()), (await p.locator('.toast').getAttribute('data-failed')) === 'true')
  const b0 = (await save()).players[0].units.find((u) => u.pos.zone === 'board').uid
  await drag(446, 515, 625, 400); ok('자리 교환', (await save()).players[0].units.find((u) => u.pos.zone === 'board').uid !== b0)
  await p.mouse.click(625, 385, { button: 'right' }); await p.waitForTimeout(150); ok('유닛 선택', await p.locator('.info dl').isVisible())
  await p.locator('.synergy').first().hover(); await p.waitForTimeout(150); await shot('a-info')
  await p.mouse.move(700, 200); const before = await save(); await p.reload(); await reconnect(p); await p.waitForTimeout(700)
  ok('새로고침 뒤 이어하기', JSON.stringify(await save()) === JSON.stringify(before))
  await p.getByRole('button', { name: '물결' }).click(); await p.waitForTimeout(600); ok('구경: ' + (await banner()), (await banner()).includes('물결'))
  // 탭 숨김: 타이머와 전투가 멈추는지
  await p.getByRole('button', { name: '내 보드로' }).click(); await p.waitForTimeout(600)
  await p.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }))
  const t0 = await p.locator('.timer').innerText(); await p.waitForTimeout(2300); ok('숨긴 동안 시간 멈춤', t0 === (await p.locator('.timer').innerText()))
  await p.evaluate(() => delete document.hidden)
  // 많은 유닛, 아이템, 후반
  await patch(`s=>{const me=s.players[0],o=s.players[1];s.round=22;me.level=9;me.gold=87;me.streak=4;me.items=['hp','atk','def+mana','spAtk','mana'];const ids=Object.keys(s.pool);me.units=ids.slice(0,14).map((d,i)=>({uid:900+i,defId:d,star:1+i%3,items:i%2?['hp+atk','def']:[],pos:i<9?{zone:'board',row:i%4,col:(i*3)%7}:{zone:'bench',slot:i-9}}));for(const q of s.players.slice(1)){q.level=8;q.hp=60-q.id*3;q.units=ids.slice(q.id,q.id+8).map((d,i)=>({uid:1000+q.id*20+i,defId:d,star:1+i%3,items:[],pos:{zone:'board',row:i%4,col:(i*2)%7}}))}s.nextUid=5000}`)
  await p.reload(); await reconnect(p); await p.waitForTimeout(900)
  const [i0, i1] = [await p.locator('[data-item="0"]').boundingBox(), await p.locator('[data-item="1"]').boundingBox()]
  const hold = async (ms) => { await p.mouse.move(i0.x + 20, i0.y + 18); await p.mouse.down(); await p.mouse.move(i1.x + 20, i1.y + 18, { steps: 5 }); await p.waitForTimeout(ms) }
  await hold(450); ok('재료 위에 대면 게이지가 참', await p.locator('.brew').isVisible()); await shot('b-brew'); await p.mouse.up(); await p.waitForTimeout(700); ok('다 차기 전에 놓으면 안 합쳐짐', (await save()).players[0].items.length === 5)
  const bag = async () => (await save()).players[0].items
  await hold(1250); ok('다 차도 손을 놓기 전에는 안 합쳐짐', !(await bag()).includes('hp+atk') && (await p.locator('.brew').innerText()).includes('놓으면')); await shot('b-brew-full')
  await p.mouse.move(i1.x + 20, i1.y + 160, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100); ok('다 찬 뒤에 다른 데로 가져가 놓으면 안 합쳐짐', (await bag()).length === 5)
  await hold(1250); await p.mouse.up(); await p.waitForTimeout(100); ok('다 찬 뒤에 놓으면 합쳐짐', (await bag()).includes('hp+atk') && !(await p.locator('.brew').count()))
  await shot('b-late'); await p.keyboard.press('KeyD'); await p.waitForTimeout(100); ok('D 새로고침', (await save()).players[0].gold === 85)
  await cries(); await p.getByRole('button', { name: '전투 시작' }).click(); await p.waitForTimeout(4500); await shot('b-battle')
  const began = await cries(); ok(`전투가 시작될 때 한 번 난다 ${began.map((c) => c.src.split('/').pop())}`, began.length === 1 && began[0].src.includes('battle-start') && !began[0].failed)
  await p.waitForFunction(() => JSON.parse(localStorage['pft:clock'] ?? '{}').tick > 0); await p.reload(); await reconnect(p); ok('싸우다 다시 들어오면 또 나지 않는다', !(await cries()).length)
  ok('전투 중에는 싸우던 판을 저장', (await save()).phase === 'battle')
  await patch(`s=>{s.players[0].hp=1;s.players[0].units=[]}`); await p.reload(); await reconnect(p); await p.waitForTimeout(500)
  await p.getByRole('button', { name: '전투 시작' }).click(); await p.waitForSelector('.knocked', { timeout: 15000 }); await shot('c-result')
  ok('끝난 판은 지움', await p.evaluate(() => !localStorage['pft:match']))
  await p.getByRole('button', { name: '나가기' }).click(); await p.waitForSelector('.result nav'); await shot('c-left'); ok('순위표 단추가 화면 안에 들어옴', await p.locator('.result nav').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight - 8)); ok('탈락하고 나가면 순위표', (await p.locator('.result .place').allInnerTexts()).join('') === '12345678' && (await p.locator('.result .end').first().innerText()) === '생존 중')
  await p.locator('.result .again').click(); await p.waitForSelector('.room'); ok('순위표에서 한 판 더는 로비로', true)
  await p.evaluate(() => (localStorage['pft:match'] = '{깨짐')); await p.reload(); ok('깨진 저장 안내', (await p.locator('.lobby > p').innerText()).includes('불러올 수 없')); await shot('c-broken')
  await menu(p, 'AI 대전'); await p.waitForTimeout(400); await p.getByRole('button', { name: '설정' }).click(); await p.waitForTimeout(200); await shot('c-settings')
} catch (e) { ok(e.message.slice(0, 300), false); await shot('fail') }
ok(`오류 없음 ${[...errs]}`, !errs.size); await b.close()
