// 유닛 30마리 전투를 1920x1080 창에서 잰다. 창을 띄우지 않으므로 초당 60장까지만 나온다.
import { open } from './common.mjs'

for (const [name, query, cpu, deviceScaleFactor] of [
  ['자동', '', 1, 1],
  ['자동, CPU 6배 느리게', '', 6, 1],
  ['화질 낮음', '&q=low', 1, 1],
  ['화질 높음, 배율 2', '&q=high', 1, 2],
  ['숲속 유적', '&map=ruins', 1, 1],
  ['리그 경기장', '&map=stadium', 1, 1],
  ['바다 위 경기장', '&map=sea', 1, 1],
  ...['volcano', 'power', 'lake', 'dojo', 'swamp', 'desert', 'sky', 'crystal', 'web', 'cave', 'graves', 'den', 'alley', 'foundry', 'moonlit', 'pallet'].map((m) => [`맵 ${m}`, `&map=${m}`, 1, 1]),
  ['내 편이 모두 이로치', '&shiny', 1, 1],
]) {
  const { b, p, errs } = await open({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor })
  const s = await p.context().newCDPSession(p)
  if (cpu > 1) await s.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  await p.goto(`${process.env.URL}?perf=1${query}`)
  await p.waitForSelector('#perf-result[data-done=true]', { timeout: 60000 })
  console.log(`${name}: ${(await p.locator('#perf-result').innerText()).replace(/\n+/g, ' ')}`, ...errs)
  // 오류가 나면 보드가 멈춘 채로도 빠르게 나온다.
  if (errs.size) process.exitCode = 1
  await b.close()
}
