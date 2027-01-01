// 직접 해 보고 정한 화면: 야생 미리 보기, 상점 설명, 아이템 끌기와 제거기, 아이템 고르기, 레벨 업, 관전, 연장전
import { PREP, menu, ok, open, reconnect, shot } from './common.mjs'
const { b, p, errs } = await open()
const save = () => p.evaluate(() => JSON.parse(localStorage['pft:match']))
const load = async (f) => { await p.evaluate(`{const s=JSON.parse(localStorage['pft:match']);${PREP}(${f})(s);localStorage['pft:match']=JSON.stringify(s)}`); await p.reload(); await reconnect(p); await p.waitForSelector('canvas'); await p.waitForTimeout(800) }
const step = async (n, f) => { try { await f() } catch (e) { ok(`${n}: ${e.message.split('\n')[0].slice(0, 120)}`, false) } }
const HEAD = `const me=s.players[0];s.nextUid=5000;const ids=Object.keys(s.pool);const u=(uid,d,star,pos,items=[])=>({uid,defId:ids[d],star,items,pos});const B=(row,col)=>({zone:'board',row,col});const S=(slot)=>({zone:'bench',slot});`
await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(800)
await step('야생', async () => {
  ok('시작할 때 한 마리', (await save()).players[0].units.length === 1)
  await p.mouse.click(656, 258, { button: 'right' }); await p.waitForTimeout(150); const t = await p.locator('.info').innerText()
  ok('싸우기 전에 꼬렛이 서 있고 설명이 뜸', t.includes('꼬렛') && t.includes('상대')); await p.keyboard.press('KeyE'); await p.mouse.move(640, 90)
})
await load(`s=>{${HEAD}s.round=4;me.level=4;me.xp=0;me.gold=44;me.streak=-5;me.removers=1;me.items=['hp','atk'];me.units=[u(900,0,2,B(0,3)),u(901,4,2,S(0)),u(902,4,1,S(1)),u(903,4,1,S(2)),u(904,9,3,S(3))];me.shop=[ids[4],ids[2],ids[20],ids[30],ids[50]]}`)
await step('상점', async () => {
  const card = p.locator('button.card').first(); await card.hover(); await p.waitForTimeout(100)
  ok('카드가 상점 안에 들어가고 화면이 안 밀림', await p.evaluate(() => { const end = document.querySelector('.shop').getBoundingClientRect().bottom; return end === innerHeight && document.querySelector('.game').scrollTop === 0 && [...document.querySelectorAll('.card, .shop-side .btn')].every((e) => e.getBoundingClientRect().bottom <= end - 3) })); await shot(p, 'fb-shop')
  const says = await card.getAttribute('aria-label'); ok(`2성 하나와 1성 둘은 보유 5: ${says}`, says.includes('보유 5') && says.includes('사면 2성')); ok('사면 2성이라 별 두 개', (await card.locator('.stars svg').count()) === 2)
  ok('타입 그림이 다 나옴', await p.evaluate(() => { const all = [...document.querySelectorAll('.type-icon')]; return all.length > 5 && all.every((i) => i.naturalWidth > 0) }))
  const tip = await p.locator('.card-tip').innerText(); ok('살 포켓몬의 설명', tip.includes('갈모매') && tip.includes('기력') && !/[{}]/.test(tip))
  await p.locator('.gold').hover(); ok('골드에 이자 설명', (await p.locator('.gold .tip').innerText()).includes('이자 +4') && (await p.locator('.gold .tip').isVisible()))
  await p.mouse.move(349, 345); await p.waitForTimeout(300); await shot(p, 'fb-interest'); ok('받침대에 이자 설명', (await p.locator('.interest-tip').innerText().catch(() => '')).includes('나 · 이자 +4')); await p.mouse.move(640, 60); await p.waitForTimeout(80); ok('벗어나면 닫힘', !(await p.locator('.interest-tip').count()))
  await p.locator('.streak').hover(); ok('연패 설명', (await p.locator('.streak .tip').innerText()).includes('5연패 +2'))
  await card.hover(); await card.click(); await p.mouse.move(640, 90); await p.waitForTimeout(100); await p.keyboard.press('KeyD'); await p.waitForTimeout(200)
  ok('사고 나서 새로고침해도 설명이 안 남음', !(await p.locator('.card-tip').count()))
  await p.locator('.track-rounds button').nth(1).focus(); const open = await p.locator('.round-tip').count(); await p.keyboard.press('Escape'); ok('Esc 로 라운드 설명이 닫힘', open === 1 && !(await p.locator('.round-tip').count()))
  await p.locator('.track-rounds button').nth(2).hover(); ok('라운드 설명', (await p.locator('.round-tip').innerText()).includes('2-3'))
})
await step('아이템 끌기', async () => {
  const [from, onto] = [await p.locator('[data-item="0"]').boundingBox(), { x: 622, y: 300 }]
  await p.mouse.move(from.x + 20, from.y + 18); await p.mouse.down(); await p.mouse.move(400, 300, { steps: 4 }); await p.mouse.move(onto.x, onto.y, { steps: 6 }); await p.waitForTimeout(150); await shot(p, 'fb-item'); await p.mouse.up(); await p.waitForTimeout(150)
  ok('끌어다 놓으면 장착', (await save()).players[0].units.find((u) => u.uid === 900).items.join() === 'hp' && (await save()).players[0].items.join() === 'atk')
  const drag = async (box) => { await p.mouse.move(box.x + 20, box.y + 18); await p.mouse.down(); await p.mouse.move(400, 300, { steps: 4 }); await p.mouse.move(onto.x, onto.y, { steps: 6 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(150) }
  await p.locator('[data-item="0"]').click(); await p.mouse.click(onto.x, onto.y); await p.waitForTimeout(150); ok('누르고 유닛을 눌러서는 들어가지 않음', (await save()).players[0].items.join() === 'atk'); await p.keyboard.press('Escape')
  await drag(await p.getByRole('button', { name: /^제거기/ }).boundingBox())
  const me = (await save()).players[0]; ok('제거기로 빼면 가방으로', me.items.join() === 'atk,hp' && me.removers === 0 && !me.units.find((u) => u.uid === 900).items.length)
})
await step('레벨 업', async () => { for (let i = 0; i < 3; i++) await p.keyboard.press('KeyF'); await p.waitForTimeout(350); await shot(p, 'fb-level'); ok('레벨 업 알림', (await p.locator('.level-up').innerText()).includes('5')); await p.waitForTimeout(2000); ok('알림이 사라짐', !(await p.locator('.level-up').count())) })
await step('상대 맵으로 가기', async () => {
  let away = false
  for (let rng = 1; rng < 9 && !away; rng++) {
    await load(`s=>{${HEAD}s.round=11;s.rng=${rng};me.level=3;me.units=[0,1,2].map(i=>u(900+i,60,1,B(0,i*2)))}`)
    await p.getByRole('button', { name: '전투 시작' }).click(); away = await p.waitForSelector('.trip[data-shut=true]', { timeout: 1800 }).then(() => true, () => false)
  }
  ok('볼이 화면을 덮고 옮겨 감', away); await p.locator('.fight-sign').waitFor({ timeout: 4000 }); ok('도착하면 배틀 시작, 누구 맵인지는 적지 않음', !(await p.locator('.stage').innerText()).includes('맵') && (await p.locator('.trip').getAttribute('data-shut')) === 'false'); await shot(p, 'fb-away')
  ok('싸우기 전에는 30초', (await p.locator('.battle-timer').innerText()).startsWith('30')); await p.waitForTimeout(2500); ok('그다음 시계가 흐름', !(await p.locator('.battle-timer').innerText()).startsWith('30'))
})
await load(`s=>{${HEAD}s.round=4;me.level=3;me.gold=49;me.streak=0;me.items=[];me.units=[0,1,2].map(i=>u(900+i,60,3,B(0,i*2)))}`)
await step('승리 골드와 이자', async () => {
  const gold = async () => +(await p.locator('.gold > b').innerText())
  await p.getByRole('button', { name: '전투 시작' }).click(); await p.locator('.notice', { hasText: '승리' }).waitFor({ state: 'attached', timeout: 35000 }); const t = Date.now()
  ok('이기면 먼저 1골드', (await gold()) === 50 && (await p.locator('.battle-timer').count()) === 1); await shot(p, 'fb-win')
  await p.locator('.timer').waitFor({ timeout: 6000 }); const seen = await p.locator('.toast').innerText()
  ok(`${Date.now() - t}ms 뒤 이자가 들어오고 골드 알림은 없음`, seen === '' && (await gold()) > 55 && Date.now() - t > 1200)
})
await load(`s=>{${HEAD}s.round=7;me.items=[];me.offer=['hp','mana','def'];me.units=[u(900,0,2,B(0,3))]}`)
await step('아이템 고르기', async () => { await shot(p, 'fb-offer'); await p.locator('.offer button').nth(1).click(); await p.waitForTimeout(100); ok('하나를 고름', (await save()).players[0].items.join() === 'mana' && !(await p.locator('.offer').count())); await p.getByRole('button', { name: '다음', exact: true }).click(); await p.locator('.timer').waitFor({ timeout: 3000 }) })
// 구체: 트레이너가 걸어가 닿아야 열린다. 열리면 포켓몬과 아이템이 들어오고, 골드는 흩어져 또 걸어가 줍는다. 줍지 않은 것은 싸우는 동안에도, 다음 라운드에도 남는다.
await load(`s=>{${HEAD}s.round=3;me.level=1;me.gold=10;me.items=[];me.units=[u(900,0,3,B(0,3)),...Array.from({length:8},(_,i)=>u(910+i,20+i,1,S(i)))];me.orbs=[{id:1,look:'gold',at:{r:1,c:4},gold:15,units:[],items:[],removers:0},{id:2,look:'blue',at:{r:3,c:6},gold:0,units:[ids[40],ids[41]],items:[],removers:0},{id:3,look:'blue',at:{r:2,c:1},gold:0,units:[],items:['atk'],removers:0}]}`)
await step('구체 줍기', async () => {
  await p.waitForTimeout(1800); ok('트레이너가 닿기 전에는 열리지 않음', (await save()).players[0].orbs.length === 3); await shot(p, 'fb-orbs')
  await p.mouse.click(497, 215, { button: 'right' }); await p.waitForFunction(() => JSON.parse(localStorage['pft:match']).players[0].items.length, null, { timeout: 8000 })
  const said = await p.locator('.loot [role=status]').innerText(); ok('걸어가 닿으면 열려 아이템이 가방에 들어옴', said.length > 0 && (await save()).players[0].items.join() === 'atk' && (await p.locator('.items [data-item]').count()) === 1)
  await p.mouse.click(726, 168, { button: 'right' }); await p.waitForFunction(() => JSON.parse(localStorage['pft:match']).players[0].orbs.some((o) => o.look === 'loose'), null, { timeout: 8000 }); await p.waitForTimeout(900); await shot(p, 'fb-orb-open')
  const me = (await save()).players[0], piles = me.orbs.filter((o) => o.look === 'loose'); ok(`골드는 바닥에 흩어짐 ${piles.length}`, piles.length > 0 && piles.every((o) => o.gold === 3) && !me.orbs.some((o) => o.id === 1))
  const pile = piles.at(-1), turn = pile.id * 2.4, far = pile.id % 2 ? 1.25 : 1.65
  await p.mouse.click(726 + Math.cos(turn) * far * 56, 168 + Math.sin(turn) * far * 46, { button: 'right' })
  await p.waitForFunction((n) => JSON.parse(localStorage['pft:match']).players[0].orbs.length < n, me.orbs.length, { timeout: 6000 }); await p.waitForTimeout(200); await shot(p, 'fb-coin')
  ok('걸어가 닿으면 골드를 받고 머리 위에 뜸', (await p.locator('.loot span').allInnerTexts()).some((t) => t.includes('+3')))
  await load(`s=>{s.players[0].orbs.unshift({id:90,look:'loose',at:{r:0,c:0},gold:2,units:[],items:[],removers:0})}`); const n = (await save()).players[0].orbs.length; await p.locator('.collect').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100)
  ok('키보드로도 줍는다', (await save()).players[0].orbs.length === n - 1)
  await p.getByRole('button', { name: '전투 시작' }).click(); await p.locator('.battle-timer').waitFor(); await p.waitForTimeout(1200); await shot(p, 'fb-orbs-battle')
  const gold = async () => +(await p.locator('.gold > b').innerText()), before = await gold(); ok('전투가 시작되어도 바닥에 남아 있음', (await p.locator('.collect').count()) === 1)
  await p.locator('.collect').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok('싸우는 중에도 줍는다', (await gold()) > before)
  await p.locator('.timer').waitFor({ timeout: 45000 }); await p.waitForTimeout(300); const left = (await save()).players[0].orbs; await shot(p, 'fb-orbs-left')
  ok('라운드가 끝나도 줍지 않은 골드와 자리가 없던 구체가 남음', left.some((o) => o.id === 2) && left.some((o) => o.look === 'loose'))
})
await load(`s=>{${HEAD}s.round=4;me.level=1;me.gold=10;me.items=[];me.units=[u(900,0,3,B(0,3)),...Array.from({length:9},(_,i)=>u(910+i,20+i,1,S(i)))];me.orbs=[{id:1,look:'blue',at:{r:1,c:4},gold:0,units:[ids[40]],items:[],removers:0}]}`)
await step('벤치가 가득 참', async () => {
  await p.waitForTimeout(1500); ok('닿기 전에는 자리가 없다고 하지 않음', !(await p.locator('.no-room').count())); await p.mouse.click(726, 168, { button: 'right' }); await p.locator('.no-room').waitFor({ timeout: 8000 }); await p.waitForTimeout(800); await shot(p, 'fb-no-room'); ok('자리가 없다고 알리고 구체는 기다림', (await save()).players[0].orbs.length === 1)
  await p.mouse.move(384, 540); await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForFunction(() => !JSON.parse(localStorage['pft:match']).players[0].orbs.length, null, { timeout: 4000 }); await p.waitForTimeout(200)
  ok('자리를 비우면 바로 받고 알림이 사라짐', (await save()).players[0].units.length === 10 && !(await p.locator('.no-room').count()))
})
await load(`s=>{${HEAD}s.round=4;me.level=1;me.items=[];me.units=[u(900,0,3,B(0,3)),...Array.from({length:8},(_,i)=>u(910+i,20+i,1,S(i)))];me.orbs=[1,2].map(n=>({id:n,look:'blue',at:{r:1,c:n*2},gold:0,units:[ids[40+n]],items:[],removers:0}))}`)
await step('자리 하나에 포켓몬 구체 둘', async () => {
  await p.mouse.click(588, 168, { button: 'right' }); await p.waitForFunction(() => JSON.parse(localStorage['pft:match']).players[0].orbs.length === 1, null, { timeout: 8000 }); await p.mouse.click(726, 168, { button: 'right' }); await p.locator('.no-room').waitFor({ timeout: 8000 }); const me = (await save()).players[0]; ok('하나는 받고 하나는 알리며 기다림', me.orbs.length === 1 && me.units.length === 10 && !(await p.locator('.toast').innerText()))
  await p.mouse.move(384, 540); await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForFunction(() => !JSON.parse(localStorage['pft:match']).players[0].orbs.length, null, { timeout: 4000 }); ok('자리를 비우면 남은 것도 받음', true)
})
await load(`s=>{${HEAD}s.round=8;me.level=3;me.items=['atk+atk','hp'];const w=(i,o)=>({...u(o+i,2,3,B(0,i*2)),items:['def+def','hp+hp']});me.units=[0,1,2].map(i=>w(i,900));for(const q of s.players.slice(1)){q.level=3;q.units=[0,1,2].map(i=>w(i,1000+q.id*20))}}`)
await step('싸우는 중에 아이템 주기', async () => {
  await p.getByRole('button', { name: '전투 시작' }).click(); await p.waitForFunction(() => /^2[0-7]/.test(document.querySelector('.battle-timer')?.innerText ?? ''), null, { timeout: 12000 })
  const from = await p.locator('[data-item="0"]').boundingBox(); await p.mouse.move(from.x + 20, from.y + 18); await p.mouse.down()
  // 움직이는 유닛을 따라가며 놓는다.
  let given = false
  for (let y = 420; y > 180 && !given; y -= 22) for (let x = 380; x < 900 && !given; x += 26) {
    await p.mouse.move(x, y)
    await p.mouse.up(); await p.waitForTimeout(30); given = (await p.locator('.items [data-item]').count()) === 1
    if (!given) { await p.mouse.move(from.x + 20, from.y + 18); await p.mouse.down() }
  }
  ok('싸우는 유닛에게 끌어다 주면 가방에서 나감', given); await p.mouse.move(640, 20); await p.waitForTimeout(700); await shot(p, 'fb-gift')
  const t = await p.locator('.battle-timer').innerText(); await p.waitForTimeout(1500); ok('전투는 이어짐', t !== (await p.locator('.battle-timer').innerText().catch(() => '끝')))
  await p.locator('.timer').waitFor({ timeout: 60000 }); ok('다음 라운드에도 지니고 있음', (await save()).players[0].units.some((q) => q.items.includes('atk+atk')))
})
await load(`s=>{${HEAD}s.round=8;me.level=3;me.gold=30;me.shop=[ids[0],ids[0],null,null,null];const w=(i,o)=>({...u(o+i,2,3,B(3,i*2)),items:['def+def','hp+hp','spDef+spDef']});me.units=[0,1,2].map(i=>w(i,900));for(const q of s.players.slice(1)){q.level=3;q.units=[0,1,2].map(i=>w(i,1000+q.id*20)).concat({...u(1500+q.id,5,1,B(0,0)),pos:{zone:'bench',slot:1}})}}`)
await step('관전과 연장전', async () => {
  await p.getByRole('button', { name: /^물결/ }).click(); await p.waitForTimeout(600); await shot(p, 'fb-visit'); await p.getByRole('button', { name: '전투 시작' }).click(); await p.waitForTimeout(700)
  ok('전투가 시작되면 내 전투', (await p.locator('.banner').innerText()).startsWith('나'))
  const foe = p.locator('.unit-list button', { hasText: '상대 벤치' }); await foe.waitFor({ state: 'attached', timeout: 8000 }); ok('상대 벤치가 보임', (await foe.count()) === 1)
  await foe.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok('상대 유닛은 볼 수만 있고 팔 수 없음', (await p.locator('.info').isVisible()) && (await p.locator('.info .foe').count()) === 1 && !(await p.locator('.info .sell').count())); await p.keyboard.press('Escape')
  await p.locator('.players button:not([data-me="true"]):not([data-foe="true"])').first().click(); await p.waitForTimeout(500); await shot(p, 'fb-watch')
  ok('다른 사람의 전투를 봄: ' + (await p.locator('.banner').innerText()).replace(/\s+/g, ' '), !(await p.locator('.banner').innerText()).startsWith('나'))
  const other = p.locator('.players button:not([data-me="true"]):not([data-foe="true"])').first(), banner = () => p.locator('.banner').innerText()
  await p.keyboard.press('Space'); await p.waitForTimeout(180); await shot(p, 'fb-clouds'); await p.waitForTimeout(900); ok('스페이스로 내 맵에 돌아옴', (await banner()).startsWith('나')); await shot(p, 'fb-clouds-gone')
  await other.click(); await p.waitForTimeout(80); await p.keyboard.press('Space'); await p.waitForTimeout(900); ok('옮기는 중에 스페이스를 눌러도 내 맵', (await banner()).startsWith('나') && (await p.locator('.clouds').getAttribute('data-shut')) === 'false')
  await p.locator('.meter-sides button').nth(1).click(); await p.waitForTimeout(2500)
  await p.waitForFunction(() => +document.querySelectorAll('.meter-sides button b')[1]?.textContent.replace(/,/g, '') > 0, null, { timeout: 8000 }).catch(() => {})
  await p.mouse.move(901, 188); await p.waitForTimeout(100); ok('상대 받침대에 상대 이자 설명', /^(?!나).+ · 이자 \+\d/.test(await p.locator('.interest-tip').innerText().catch(() => ''))); await shot(p, 'fb-interest-foe'); await p.mouse.move(640, 60)
  ok('상대가 준 피해가 보임', +(await p.locator('.meter-sides button b').nth(1).innerText()).replace(/,/g, '') > 0 && (await p.locator('.meter li').count()) >= 3)
  await p.waitForFunction(() => parseInt(document.querySelector('.battle-timer')?.textContent) < 27, null, { timeout: 9000 })
  await p.locator('.players button:not([data-me="true"]):not([data-foe="true"])').first().click(); await p.getByRole('button', { name: '내 보드로' }).click(); await p.waitForTimeout(100); ok('구경하고 와도 시작 알림이 다시 안 뜸', !(await p.locator('.fight-sign').count()))
  await p.getByRole('button', { name: /전투 속도/ }).click()
  await p.locator('.clock[data-label="연장전"]').waitFor({ timeout: 20000 }); await shot(p, 'fb-over'); ok('시간이 끝나면 연장전', true)
  await p.locator('.players button:not([data-me="true"]):not([data-foe="true"])').first().click()
  await p.locator('.timer').waitFor({ timeout: 15000 }); ok('연장전 뒤 다음 라운드', true)
  ok('구경하다 끝나도 내 전투 기록의 이름', (await p.locator('.meter-sides button').first().innerText()).startsWith('나'))
})
await step('마우스로 산 칸에 초점 테두리가 안 남음', async () => {
  await load(`s=>{const me=s.players[0],ids=Object.keys(s.pool);me.gold=50;me.level=5;me.units=[];me.shop=ids.slice(0,5)}`)
  const ring = () => p.evaluate(() => document.querySelectorAll('.shop :focus-visible').length)
  await p.locator('.card').first().click(); await p.keyboard.press('KeyD'); await p.waitForTimeout(400); ok('마우스로 사고 D 를 눌러도 테두리 없음', !(await ring()))
  await p.locator('.card').nth(1).focus(); await p.keyboard.press('Tab'); await p.keyboard.press('KeyD'); await p.waitForTimeout(400); ok('Tab 으로 고른 칸의 테두리는 남음', (await ring()) === 1)
})
await step('벤치가 가득 차도 두 장을 함께 사서 3성', async () => {
  await load(`s=>{const me=s.players[0],ids=Object.keys(s.pool),A='dhelmise',z=(slot)=>({zone:'bench',slot});s.nextUid=5000;me.level=5;me.gold=30;me.units=[{uid:900,defId:A,star:2,items:[],pos:{zone:'board',row:0,col:2}},{uid:901,defId:A,star:2,items:[],pos:z(0)},{uid:902,defId:A,star:1,items:[],pos:z(1)},...ids.filter(x=>x!==A).slice(0,7).map((defId,i)=>({uid:910+i,defId,star:1,items:[],pos:z(2+i)}))];me.shop=[A,ids[9],A,ids[1],ids[12]]}`)
  const card = p.locator('.card').first(), price = await card.locator('.price').innerText(), tops = await p.locator('.cards li').first().locator('.stars svg').evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().top)).sort((a, b) => a - b))
  ok('별 셋은 위에 하나, 아래에 둘', tops.length === 3 && tops[0] < tops[1] && tops[1] === tops[2])
  await card.click(); await p.waitForTimeout(300); const me = (await save()).players[0]
  ok('한 번 눌러 두 장을 사고 3성이 됨', price.trim() === '6' && me.gold === 24 && me.units.filter((u) => u.defId === 'dhelmise').map((u) => u.star).join() === '3')
})
await load(`s=>{${HEAD}s.round=12;const T=(o,n,star)=>Array.from({length:n},(_,i)=>u(o+i,i*3,star,B(i%4,i)));me.hp=1;me.level=1;me.units=[];for(const q of s.players.slice(1)){q.level=q.id<3?6:1;q.units=T(1000+q.id*20,q.id===1?6:q.id===2?5:1,q.id<3?3:1);q.hp=q.id<3?12:1}}`)
await step('탈락하고 관전하다가 순위표까지', async () => {
  const names = await p.locator('.players li .who b').allInnerTexts(); const saved = () => p.evaluate(() => !!localStorage['pft:match'])
  await p.getByRole('button', { name: '전투 시작' }).click(); await p.locator('.knocked').waitFor({ timeout: 30000 }); await p.waitForTimeout(500); await shot(p, 'fb-knocked')
  await p.waitForTimeout(6000); ok('고를 때까지 다음 라운드가 기다리고 화면은 회색', (await p.locator('.knocked').isVisible()) && !(await p.locator('.timer, .battle-timer').count()) && (await p.locator('.stage canvas').first().evaluate((e) => getComputedStyle(e).filter)).includes('grayscale'))
  ok('탈락하면 저장한 판을 지움', !(await saved())); await p.getByRole('button', { name: '관전하기' }).click()
  ok('관전하기를 누르면 초점이 플레이어 목록으로', await p.evaluate(() => document.activeElement.className === 'players'))
  ok('관전 중에는 상점과 가방이 없고 아래 가운데에 나가기', !(await p.locator('.shop, .items, .knocked').count()) && (await p.locator('.leave').evaluate((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2 && r.bottom > innerHeight - 60 })))
  await p.keyboard.press('KeyD'); await p.waitForTimeout(100); ok('상점 단축키는 조용히 안 먹음', !(await p.locator('.toast').innerText()))
  await p.locator('.battle-timer').waitFor({ timeout: 12000 }); ok('준비가 5초 만에 끝나고 전투가 저절로 시작됨', true); await p.waitForTimeout(3500); await shot(p, 'fb-spectate')
  ok('관전하는 전투의 기록이 보임', (await p.locator('.meter').count()) === 1 && names.length === 8)
  await p.locator('.knocked').waitFor({ timeout: 240000 }); ok('관전하던 판이 끝나면 등수와 나가기만 뜸', !(await p.locator('.result').count()) && (await p.locator('.knocked button').allInnerTexts()).join() === '나가기')
  await p.locator('.knocked button').click(); await p.locator('.result').waitFor(); await p.waitForTimeout(600); await shot(p, 'fb-final')
  const places = await p.locator('.result .place').allInnerTexts(); ok('끝까지 보면 1위부터 8위까지 순위표', places.join('') === '12345678' && (await p.locator('.result nav button').count()) === 2)
  const gained = await p.locator('.gain').innerText(); const spot = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), g = r('.gain'), t = r('.result .px'); return g.right <= innerWidth && g.bottom <= t.top + 1 && Math.abs(t.left + t.right - innerWidth) <= 2 }); ok('경험치가 화면 안에, 순위표는 가운데에', spot); ok(`순위표에 이번 판의 경험치 ${gained.replaceAll('\n', ' ')}`, /\+[\d,]+ XP/.test(gained))
  ok('임무 창은 저절로 뜨지 않음', !(await p.locator('.earned').count())); const more = p.getByRole('button', { name: /완료한 임무 \d+개 보기/ }); await more.click(); await p.locator('.earned').waitFor(); await p.waitForTimeout(300); await shot(p, 'fb-earned')
  const sums = (await p.locator('.earned li b').allInnerTexts()).map((t) => Number(t.replace(/\D/g, ''))); ok('임무와 등수를 더하면 합계', sums.length >= 3 && sums.slice(0, -1).reduce((x, y) => x + y) === sums.at(-1) && gained.replaceAll(',', '').includes(`+${sums.at(-1)} XP`))
  await p.keyboard.press('Escape'); await p.locator('.earned').waitFor({ state: 'detached' }); ok('창을 닫으면 초점이 돌아옴', await more.evaluate((e) => e === document.activeElement))
  const counted = await p.evaluate(() => JSON.parse(localStorage.getItem('pft:pass'))); ok('이번 판이 패스에 한 번 남음', counted.counts.games >= 1 && counted.xp >= 100 && counted.units.length > 0)
  await p.locator('.result .again').click(); await p.locator('.room').waitFor(); ok('한 판 더는 로비로', true); await shot(p, 'fb-room')
  await p.locator('.room .shut').click(); await p.locator('.lobby').waitFor(); await p.locator('.profile').click(); ok('전적에는 한 번만 남음', (await p.locator('.record ol > li').count()) === 1); await p.keyboard.press('Escape')
})
await step('우승하면 승리 화면, 확인을 누르면 순위표', async () => {
  await menu(p, 'AI 대전'); await p.waitForSelector('canvas'); await p.waitForTimeout(400)
  await load(`s=>{const team=(ids,uid)=>ids.map((defId,i)=>({uid:uid+i,defId,star:3,items:[],pos:{zone:'board',row:0,col:i}}));s.round=29;s.nextUid=5000;s.players.forEach((q,i)=>{q.level=8;q.orbs=undefined;if(i<2){q.hp=1;q.units=team(i?['swellow']:['palkia','dragonite','incineroar','electivire','lopunny'],900+i*50)}else{q.hp=0;q.place=i+1;q.last={round:20+i,units:[]};q.units=[]}})}`)
 await p.getByRole('button', { name: '전투 시작' }).click(); await p.locator('.victory').waitFor({ timeout: 45000 }); await p.waitForTimeout(600); await shot(p, 'fb-victory')
  ok('순위표는 아직 없고 뒤의 보드는 못 누름', !(await p.locator('.result').count()) && (await p.locator('.game').evaluate((e) => e.inert)))
  await p.getByRole('button', { name: '확인' }).click(); await p.locator('.result').waitFor(); ok('확인을 누르면 순위표', (await p.locator('.result .place').count()) === 8 && !(await p.locator('.victory').count()))
})
ok(`오류 없음 ${[...errs]}`, !errs.size); await b.close()
