import { expect, test, vi } from 'vitest'
import { createMatch } from './game/match'
import type { MatchState } from './game/types'
import { playMusic, resume, sceneOf, trackOf } from './music'

const at = (phase: MatchState['phase'], places: (number | null)[]): MatchState => {
  const m = createMatch(1, ['1', '2', '3', '4', '5', '6', '7'])
  return { ...m, phase, players: m.players.map((p, i) => ({ ...p, place: places[i] ?? null })) }
}

test('장면마다 음악이 정해진다', () => {
  expect(sceneOf(null)).toBe('lobby')
  expect(sceneOf(at('prep', []))).toBe('prep')
  expect(sceneOf(at('battle', []))).toBe('battle')
  expect(sceneOf(at('battle', [null, null, null, null, 8, 7, 6, 5]))).toBe('battle')
  expect(sceneOf(at('battle', [null, null, null, 4, 8, 7, 6, 5]))).toBe('late')
  expect(sceneOf(at('prep', [null, null, null, 4, 8, 7, 6, 5]))).toBe('prep')
  expect(sceneOf(at('over', [1, 2, 3, 4, 8, 7, 6, 5]))).toBe('win')
  expect(sceneOf(at('battle', [5, null, null, null, null, 8, 7, 6]))).toBe('lose')
})

test('순위표로 나가면 순위표 음악이고, 파일이 없으면 우승이나 탈락 음악이 이어진다', () => {
  const won = at('over', [1, 2, 3, 4, 8, 7, 6, 5])
  const lost = at('battle', [5, null, null, null, null, 8, 7, 6])
  const files = { './assets/music/win.mp3': '/w', './assets/music/lose.mp3': '/x' }
  expect(sceneOf(won, true, false, files)).toBe('win')
  expect(sceneOf(lost, true, false, files)).toBe('lose')
  const more = { ...files, './assets/music/result.mp3': '/r' }
  expect(sceneOf(won, true, false, more)).toBe('result')
  expect(sceneOf(lost, true, false, more)).toBe('result')
  expect(sceneOf(lost, false, false, more)).toBe('lose')
  expect(sceneOf(null, true, false, more)).toBe('lobby')
})

test('후반 전투 파일이 없으면 전투 파일을 쓰고, 나머지는 파일이 없으면 조용하다', () => {
  const files = { './assets/music/battle.mp3': '/b', './assets/music/lobby.ogg': '/l' }
  expect(trackOf('lobby', files)).toBe('/l')
  expect(trackOf('battle', files)).toBe('/b')
  expect(trackOf('late', files)).toBe('/b')
  expect(trackOf('prep', files)).toBeUndefined()
  expect(trackOf('late', { ...files, './assets/music/late.mp3': '/t' })).toBe('/t')
})

test('탈락한 뒤 구경하면 준비와 전투 음악이 나고, 판이 끝나도 탈락 소리가 다시 나지 않는다', () => {
  const places = [5, null, null, null, null, 8, 7, 6]
  expect(sceneOf(at('prep', places), false, true)).toBe('prep')
  expect(sceneOf(at('battle', places), false, true)).toBe('battle')
  expect(sceneOf(at('battle', [5, null, null, null, 4, 8, 7, 6]), false, true)).toBe('late')
  expect(sceneOf(at('over', [5, 1, 2, 3, 4, 8, 7, 6]), false, true)).toBe('prep')
  expect(sceneOf(at('over', [5, 1, 2, 3, 4, 8, 7, 6]), true, true, { './assets/music/result.ogg': '/r' })).toBe('result')
})

test('우승과 탈락은 한 번만 나고, 전투 음악은 시작 소리가 끝난 뒤에 나며, 준비 음악은 멈춘 곳에서 이어진다', () => {
  vi.useFakeTimers()
  const made: { src: string; loop: boolean; paused: boolean; volume: number; currentTime: number }[] = []
  class FakeAudio {
    loop = false
    paused = true
    volume = 1
    currentTime = 0
    constructor(readonly src: string) {
      made.push(this)
    }
    play() {
      this.paused = false
      return Promise.resolve()
    }
    pause() {
      this.paused = true
    }
  }
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('document', { hidden: false })
  const of = (name: string) => made.filter((a) => a.src.includes(`/${name}.`))

  playMusic('prep', 50)
  const [prep] = of('prep')
  expect(prep).toMatchObject({ loop: true, paused: false, volume: 0.5 })
  prep.currentTime = 20
  playMusic('battle', 50)
  resume()
  expect(of('battle')[0].paused).toBe(true)
  vi.advanceTimersByTime(3000)
  expect(of('battle')[0]).toMatchObject({ loop: true, paused: false })
  expect(prep.paused).toBe(true)
  playMusic('prep', 30)
  vi.advanceTimersByTime(3000)
  expect(of('prep')).toHaveLength(1)
  expect(prep).toMatchObject({ paused: false, volume: 0.3, currentTime: 20 })

  playMusic('win', 30)
  const [win] = of('win')
  expect(win).toMatchObject({ loop: false, paused: false })
  win.paused = true
  win.currentTime = 3.6
  resume()
  playMusic('win', 40)
  expect(win.paused).toBe(true)
  playMusic('prep', 40)
  vi.advanceTimersByTime(3000)
  playMusic('win', 40)
  expect(win).toMatchObject({ paused: false, currentTime: 0 })
  playMusic('win', 0)
  vi.advanceTimersByTime(3000)
  expect(made.every((a) => a.paused)).toBe(true)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
