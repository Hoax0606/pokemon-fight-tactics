import { SHEET_URLS } from './board/sheets'

/** 모두 끝나거나 most(ms)가 지나면 끝난다. 못 받은 것은 쓸 때 다시 받으므로 여기서는 넘어간다. */
export async function settleAll(jobs: (() => Promise<unknown>)[], onProgress: (part: number) => void, { least, most }: { least: number; most: number }): Promise<void> {
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
  let count = 0
  const each = jobs.map(async (job) => {
    try {
      await job()
    } catch {
      // 못 받아도 게임은 열 수 있어야 한다.
    }
    onProgress(++count / jobs.length)
  })
  await Promise.all([Promise.race([Promise.all(each), wait(most)]), wait(least)])
}

/** 로비, 보드, 글꼴, 포켓몬 그림을 브라우저에 받아 둔다. */
export const preload = (onProgress: (part: number) => void) =>
  settleAll(
    [
      () => import('./board/StartTown'),
      () => import('./board/Board'),
      () => document.fonts.load('20px Galmuri9', '가'),
      () => document.fonts.load('700 20px Galmuri11', '가'),
      () => document.fonts.load('15px Galmuri14', '가'),
      ...Object.values(SHEET_URLS).map((url) => () => fetch(url).then((r) => r.blob())),
    ],
    onProgress,
    { least: 1200, most: 15_000 },
  )
