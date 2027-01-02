import type { MatchState } from './game/types'

const FILES = import.meta.glob<string>('./assets/music/*.{mp3,ogg}', { eager: true, query: '?url', import: 'default' })

export type Scene = 'lobby' | 'prep' | 'battle' | 'late' | 'win' | 'lose' | 'result'

/** board: 순위표를 보고 있다. 순위표 곡이 없으면 우승이나 탈락의 곡이 이어진다. */
export function sceneOf(match: MatchState | null, board = false, files = FILES): Scene {
  if (!match) return 'lobby'
  if (board && trackOf('result', files)) return 'result'
  const { place } = match.players[0]
  if (place !== null) return place === 1 ? 'win' : 'lose'
  if (match.phase !== 'battle') return 'prep'
  return match.players.filter((p) => p.place === null).length <= 3 ? 'late' : 'battle'
}

/** 그 장면의 파일. assets/music/README.md 의 이름으로 찾는다. */
export const trackOf = (scene: Scene, files: Record<string, string> = FILES): string | undefined =>
  files[`./assets/music/${scene}.mp3`] ?? files[`./assets/music/${scene}.ogg`] ?? (scene === 'late' ? trackOf('battle', files) : undefined)

let now: HTMLAudioElement | undefined
let url: string | undefined

/**
 * 그 장면의 음악을 되풀이한다. 같은 곡이면 이어진다. volume 은 0 ~ 100
 * shortcut: 곡이 바뀔 때 뚝 끊긴다. 곡이 다 정해지면 서서히 바꾼다.
 */
export function playMusic(scene: Scene, volume: number): void {
  const next = volume ? trackOf(scene) : undefined
  if (next !== url) {
    now?.pause()
    url = next
    now = next ? new Audio(next) : undefined
    if (now) now.loop = true
  }
  if (now) now.volume = volume / 100
  resume()
}

/** 브라우저는 사람이 누르기 전에는 소리를 막는다. 막혔으면 다음에 누를 때 다시 부른다. */
export function resume(): void {
  if (document.hidden) now?.pause()
  else if (now?.paused) now.play().catch(() => {})
}
