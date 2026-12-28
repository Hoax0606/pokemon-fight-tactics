import { chromium } from 'playwright-core'

/** 설치된 크롬으로 게임을 연다. 저장은 창마다 따로라 사용자의 판을 건드리지 않는다. */
export async function open({ headless = true, args = ['--use-angle=metal', '--enable-gpu'], ...page } = {}) {
  const b = await chromium.launch({ channel: 'chrome', headless, args })
  // 트레이너를 이미 고른 사람으로 연다. 고르는 화면은 login.mjs 에서 본다.
  const make = b.newContext.bind(b)
  b.newContext = async (o) => {
    const c = await make(o)
    await c.addInitScript(() => { localStorage['pft:settings'] ??= '{"trainer":"girl"}' })
    return c
  }
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, ...page })).newPage()
  const errs = new Set()
  p.on('pageerror', (e) => errs.add(`PAGE ${e.message}`))
  p.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300)))
  // 판에 들어갈 때 상대를 보여 주는 2.8초는 검사할 때 건너뛴다. 그 화면은 regress.mjs 에서 그대로 본다.
  await p.addInitScript(() => { const wait = setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 2800 ? 0 : ms, ...a) })
  await p.goto(process.env.URL)
  return { b, p, errs }
}

/** 저장한 판을 고칠 때 앞에 붙인다. 싸우는 중이었어도 준비 단계에서 시작하게 한다. */
export const PREP = `s.phase='prep';s.fights=[];delete s.paid;delete s.drops;`

export const shot = (p, name) => p.screenshot({ path: new URL(`./out/${name}.png`, import.meta.url).pathname.replaceAll('%20', ' ') })

/** 결과를 한 줄씩 찍고, 하나라도 틀리면 실패로 끝낸다. */
export const ok = (name, pass) => {
  if (!pass) process.exitCode = 1
  console.log(pass ? 'ok  ' : 'FAIL', name)
}

/** 창이나 카드가 들어오는 움직임이 끝날 때까지 기다린다. 자리를 재기 전에 부른다. 끝없이 되풀이되는 것은 기다리지 않는다. */
export const still = (p) => p.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished)).then(() => {}))

/** 로비를 기다린다. 트레이너를 고르라고 하면 첫 번째를 고른다. */
export async function lobby(p) {
  await p.locator('.lobby, .pick-trainer').waitFor()
  if (!(await p.locator('.pick-trainer').count())) return
  await p.locator('.pick-trainer label').first().click()
  await p.locator('.pick-trainer button').click()
  await p.locator('.lobby').waitFor()
}

/** 메인 화면에서 모드를 고르고 로비를 거쳐 새 판을 시작한다. */
export async function menu(p, name) {
  await lobby(p)
  await p.locator('.play').click({ timeout: 4000 })
  await p.getByRole('button', { name }).click({ timeout: 4000 })
  await p.locator('.room .start-match').click({ timeout: 4000 })
  await p.waitForSelector('.versus', { state: 'detached' })
}

/** 새로고침한 뒤 하던 판으로 저절로 돌아올 때까지 기다린다. */
export async function reconnect(p) {
  await p.waitForSelector('.game:not([inert])')
  await p.waitForSelector('.boot', { state: 'detached' })
}
