import GAINS from './assets/cries/gain.json'
import { unitDef } from './data/units'
import type { Star, Unit } from './game/types'

const FILES = import.meta.glob<string>('./assets/cries/*.{ogg,mp3}', { eager: true, query: '?url', import: 'default' })

/** 도감 번호마다 울음소리와, 크기가 고르게 들리도록 곱할 값 */
export const CRIES: Record<string, { url: string; gain: number }> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => {
    const dex = path.slice(path.lastIndexOf('/') + 1, -4)
    return [dex, { url, gain: (GAINS as Record<string, number>)[dex] }]
  }),
)

/** 야생 포켓몬은 울음소리가 없다. */
export const cryOf = (defId: string, star: Star): { url: string; gain: number } | undefined => CRIES[unitDef(defId).dex[star - 1]]

/** 산 뒤의 모습. 합쳐져 진화했으면 진화한 모습이다. */
export const boughtStar = (before: Unit[], after: Unit[], defId: string): Star =>
  after.find((u) => u.defId === defId && !before.some((o) => o.uid === u.uid && o.star === u.star))?.star ?? 1

let last: HTMLAudioElement | undefined

/** 앞의 울음은 멈추고 운다. volume 은 0 ~ 100 */
export function playCry(defId: string, star: Star, volume: number): void {
  last?.pause()
  const cry = cryOf(defId, star)
  if (!cry || !volume) return
  last = new Audio(cry.url)
  last.volume = (volume / 100) * cry.gain
  // 소리를 못 내도 게임은 이어져야 한다.
  last.play().catch(() => {})
}
