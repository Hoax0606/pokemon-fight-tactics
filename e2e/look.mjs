// 눈으로 볼 화면을 찍는다: 처음, 1280x720 준비, 1920x1080 전투
import { ok, open, shot } from './common.mjs'
const { b, p, errs } = await open()
await p.waitForSelector('canvas'); await p.waitForTimeout(1200); await shot(p, 'look-start')
await p.getByRole('button', { name: '새 게임' }).click(); await p.waitForSelector('canvas'); await p.waitForTimeout(300)
await p.evaluate(() => { const s = JSON.parse(localStorage['pft:match']); const ids = Object.keys(s.pool); s.round = 14; const team = (o, n, z) => ids.slice(z, z + n).map((d, i) => ({ uid: o + i, defId: d, star: 1 + (i % 3), items: [], pos: { zone: 'board', row: i % 4, col: (i * 3) % 7 } })); s.players[0].level = 8; s.players[0].units = [...team(900, 8, 0), ...[0, 1, 2].map((i) => ({ uid: 950 + i, defId: ids[10 + i], star: 1, items: [], pos: { zone: 'bench', slot: i } }))]; for (const q of s.players.slice(1)) { q.level = 8; q.units = team(1000 + q.id * 20, 8, q.id) } s.nextUid = 5000; localStorage['pft:match'] = JSON.stringify(s) })
await p.reload(); await p.getByRole('button', { name: '이어하기' }).click(); await p.waitForSelector('canvas'); await p.waitForTimeout(1500)
await shot(p, 'look-prep')
await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(700)
await p.getByRole('button', { name: '전투 시작' }).click(); await p.waitForTimeout(3500); await shot(p, 'look-fight')
await p.evaluate(() => { const s = JSON.parse(localStorage['pft:match']); s.players[0].hp = 1; s.players[0].units = []; localStorage['pft:match'] = JSON.stringify(s) })
await p.reload(); await p.getByRole('button', { name: '이어하기' }).click(); await p.getByRole('button', { name: '전투 시작' }).click()
await p.waitForSelector('.result', { timeout: 20000 }); await p.waitForTimeout(900); await shot(p, 'look-result')
ok(`오류 없음 ${[...errs]}`, !errs.size); await b.close()
