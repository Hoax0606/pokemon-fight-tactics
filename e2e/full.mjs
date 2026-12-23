// 한 판을 끝까지 자동으로 진행한다.
import { ok, open } from './common.mjs'
const { b, p, errs } = await open(); const t0 = Date.now(); let last = ''
try {
  await p.evaluate(() => (localStorage['pft:settings'] = '{"quality":"auto","battleSpeed":2}')); await p.reload()
  await p.getByRole('button', { name: '새 게임' }).click(); await p.waitForSelector('canvas')
  while (!(await p.locator('.result').count()) && Date.now() - t0 < 1.2e6) {
    const begin = p.locator('.btn.primary')
    if (await begin.count()) {
      for (let k = 0; k < 3; k++) { for (let i = 0; i < 5; i++) await p.locator('button.card:not([data-poor=true])').first().click({ timeout: 300 }).catch(() => {}); await p.keyboard.press(k % 2 ? 'KeyD' : 'KeyF') }
      last = await p.locator('.round').innerText(); await begin.click({ timeout: 1000 }).catch(() => {})
    }
    await p.waitForTimeout(400)
  }
  ok(`${last}, ${await p.locator('h1').innerText()}, ${Math.round((Date.now() - t0) / 1000)}초`, await p.locator('.result').count())
} catch (e) { ok(`${last} ${e.message.slice(0, 300)}`, false) }
ok(`오류 없음 ${[...errs]}`, !errs.size); await b.close()
