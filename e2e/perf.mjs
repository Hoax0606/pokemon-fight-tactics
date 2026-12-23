// 유닛 30마리 전투를 1920x1080 창에서 잰다. 숨은 창은 느려지므로 화면에 띄운다.
import { open } from './common.mjs'

for (const [name, query, cpu, deviceScaleFactor] of [
  ['자동', '', 1, 1],
  ['자동, CPU 6배 느리게', '', 6, 1],
  ['화질 낮음', '&q=low', 1, 1],
  ['화질 높음, 배율 2', '&q=high', 1, 2],
]) {
  const { b, p, errs } = await open({ headless: false, args: ['--window-size=1920,1200'], viewport: { width: 1920, height: 1080 }, deviceScaleFactor })
  const s = await p.context().newCDPSession(p)
  if (cpu > 1) await s.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  await p.goto(`${process.env.URL}?perf=1${query}`)
  await p.bringToFront()
  await p.waitForSelector('#perf-result[data-done=true]', { timeout: 60000 })
  console.log(`${name}: ${(await p.locator('#perf-result').innerText()).replace(/\n+/g, ' ')}`, ...errs)
  await b.close()
}
