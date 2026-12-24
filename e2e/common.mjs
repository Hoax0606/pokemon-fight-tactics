import { chromium } from 'playwright-core'

/** 설치된 크롬으로 게임을 연다. 저장은 창마다 따로라 사용자의 판을 건드리지 않는다. */
export async function open({ headless = true, args = ['--use-angle=metal', '--enable-gpu'], ...page } = {}) {
  const b = await chromium.launch({ channel: 'chrome', headless, args })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, ...page })
  const errs = new Set()
  p.on('pageerror', (e) => errs.add(`PAGE ${e.message}`))
  p.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300)))
  await p.goto(process.env.URL)
  return { b, p, errs }
}

export const shot = (p, name) => p.screenshot({ path: new URL(`./out/${name}.png`, import.meta.url).pathname.replaceAll('%20', ' ') })

/** 결과를 한 줄씩 찍고, 하나라도 틀리면 실패로 끝낸다. */
export const ok = (name, pass) => {
  if (!pass) process.exitCode = 1
  console.log(pass ? 'ok  ' : 'FAIL', name)
}

/** 로비에서 새 판을 시작하거나('AI 대전') 하던 판을 이어한다('이어하기'). */
export async function menu(p, name) {
  await p.waitForSelector('.lobby')
  if (name !== '이어하기') await p.locator('.play').click({ timeout: 4000 })
  await p.getByRole('button', { name }).click({ timeout: 4000 })
}
