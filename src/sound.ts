import GAINS from './assets/cries/gain.json'
import ballOpen from './assets/sounds/ball-open.ogg'
import uiClick from './assets/sounds/ui-click.ogg'
import uiHover from './assets/sounds/ui-hover.ogg'
import battleStart from './assets/sounds/battle-start.ogg'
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

export const cryOf = (defId: string, star: Star) => CRIES[unitDef(defId).dex[star - 1]]

/** 산 뒤의 모습. 합쳐져 진화했으면 진화한 모습이다. */
export const boughtStar = (before: Unit[], after: Unit[], defId: string): Star =>
  after.find((u) => u.defId === defId && !before.some((o) => o.uid === u.uid && o.star === u.star))?.star ?? 1

/** volume 은 0 ~ 100, gain 은 소리마다 크기를 맞추는 값 */
function play(url: string, gain: number, volume: number): HTMLAudioElement | undefined {
  if (!volume) return
  const sound = new Audio(url)
  sound.volume = (volume / 100) * gain
  // 소리를 못 내도 게임은 이어져야 한다.
  sound.play().catch(() => {})
  return sound
}

export const playBattleStart = (volume: number) => void play(battleStart, 0.78, volume)
/** 여럿이 잇달아 나와도 한 번만 난다. */
export const playBallOpen = (volume: number) => void play(ballOpen, 0.54, volume)

const UI = { hover: { url: uiHover, gain: 0.3 }, click: { url: uiClick, gain: 0.55 } }
export const playUi = (kind: keyof typeof UI, volume: number) => void play(UI[kind].url, UI[kind].gain, volume)

let last: HTMLAudioElement | undefined

/** 앞의 울음은 멈추고 운다. */
export function playCry(defId: string, star: Star, volume: number): void {
  last?.pause()
  const cry = cryOf(defId, star)
  last = play(cry.url, cry.gain, volume)
}
