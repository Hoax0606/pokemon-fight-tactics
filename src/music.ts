import type { MatchState } from './game/types'

const FILES = import.meta.glob<string>('./assets/music/*.{mp3,ogg}', { eager: true, query: '?url', import: 'default' })

export type Scene = 'lobby' | 'prep' | 'battle' | 'late' | 'win' | 'lose' | 'result'

/** board: 순위표를 보고 있다. 순위표 곡이 없으면 앞의 곡이 이어진다. watching: 탈락한 뒤 남은 사람을 구경한다. */
export function sceneOf(match: MatchState | null, board = false, watching = false, files = FILES): Scene {
  if (!match) return 'lobby'
  if (board && trackOf('result', files)) return 'result'
  const { place } = match.players[0]
  if (place !== null && !watching) return place === 1 ? 'win' : 'lose'
  if (match.phase !== 'battle') return 'prep'
  return match.players.filter((p) => p.place === null).length <= 3 ? 'late' : 'battle'
}

/** 그 장면의 파일. assets/music/README.md 의 이름으로 찾는다. */
export const trackOf = (scene: Scene, files: Record<string, string> = FILES): string | undefined =>
  files[`./assets/music/${scene}.mp3`] ?? files[`./assets/music/${scene}.ogg`] ?? (scene === 'late' ? trackOf('battle', files) : undefined)

/** 전투 시작 소리(src/sound.ts)가 끝날 때까지 전투 음악이 기다리는 시간(ms) */
const INTRO = 2000
/** 한 번 튼 곡. 준비와 전투를 오갈 때 멈춘 곳에서 이어진다. */
const tracks = new Map<string, HTMLAudioElement>()
let now: HTMLAudioElement | undefined
let url: string | undefined
let wait: ReturnType<typeof setTimeout> | undefined

/** 0.5초 동안 줄이고 멈춘다. 그사이 다시 그 곡이 되면 그만둔다. */
function fade(old: HTMLAudioElement): void {
  const step = old.volume / 10
  const id = setInterval(() => {
    if (old !== now && old.volume > step) old.volume -= step
    else {
      clearInterval(id)
      if (old !== now) old.pause()
    }
  }, 50)
}

/** 그 장면의 음악을 튼다. 우승과 탈락은 한 번만, 나머지는 되풀이한다. 같은 곡이면 이어진다. volume 은 0 ~ 100 */
export function playMusic(scene: Scene, volume: number): void {
  const next = volume ? trackOf(scene) : undefined
  if (next !== url) {
    const old = now
    url = next
    now = next ? (tracks.get(next) ?? new Audio(next)) : undefined
    if (old && !old.paused) fade(old)
    clearTimeout(wait)
    wait = undefined
    if (next && now) {
      tracks.set(next, now)
      now.loop = scene !== 'win' && scene !== 'lose'
      if (!now.loop) now.currentTime = 0
      if (scene === 'battle' || scene === 'late')
        wait = setTimeout(() => {
          wait = undefined
          resume()
        }, INTRO)
    }
  }
  if (now) now.volume = volume / 100
  resume()
}

/** 브라우저는 사람이 누르기 전에는 소리를 막는다. 막혔으면 다음에 누를 때 다시 부른다. */
export function resume(): void {
  if (document.hidden) for (const t of tracks.values()) t.pause()
  // 한 번만 나는 곡은 끝난 뒤에 다시 틀지 않는다.
  else if (!wait && now?.paused && (now.loop || !now.currentTime)) now.play().catch(() => {})
}
