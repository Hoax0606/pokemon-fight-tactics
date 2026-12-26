import { chromium } from 'playwright-core'

/** 설치된 크롬으로 게임을 연다. 저장은 창마다 따로라 사용자의 판을 건드리지 않는다. */
export async function open({ headless = true, args = ['--use-angle=metal', '--enable-gpu'], ...page } = {}) {
  const b = await chromium.launch({ channel: 'chrome', headless, args })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, ...page })
  const errs = new Set()
  p.on('pageerror', (e) => errs.add(`PAGE ${e.message}`))
  p.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300)))
  // 판에 들어갈 때 상대를 보여 주는 2.8초는 검사할 때 건너뛴다. 그 화면은 regress.mjs 에서 그대로 본다.
  await p.addInitScript(() => { const wait = setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 2800 ? 0 : ms, ...a) })
  await p.goto(process.env.URL)
  return { b, p, errs }
}

export const shot = (p, name) => p.screenshot({ path: new URL(`./out/${name}.png`, import.meta.url).pathname.replaceAll('%20', ' ') })

/** 결과를 한 줄씩 찍고, 하나라도 틀리면 실패로 끝낸다. */
export const ok = (name, pass) => {
  if (!pass) process.exitCode = 1
  console.log(pass ? 'ok  ' : 'FAIL', name)
}

/** 로비에서 새 판을 시작한다. */
export async function menu(p, name) {
  await p.waitForSelector('.lobby')
  await p.locator('.play').click({ timeout: 4000 })
  await p.getByRole('button', { name }).click({ timeout: 4000 })
  await p.waitForSelector('.versus', { state: 'detached' })
}

/** 새로고침한 뒤 하던 판으로 저절로 돌아올 때까지 기다린다. */
export async function reconnect(p) {
  await p.waitForSelector('.game:not([inert])')
  await p.waitForSelector('.boot', { state: 'detached' })
}
