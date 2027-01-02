import { expect, test } from 'vitest'
import { createMatch } from './game/match'
import type { MatchState } from './game/types'
import { sceneOf, trackOf } from './music'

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
  expect(sceneOf(won, true, files)).toBe('win')
  expect(sceneOf(lost, true, files)).toBe('lose')
  const more = { ...files, './assets/music/result.mp3': '/r' }
  expect(sceneOf(won, true, more)).toBe('result')
  expect(sceneOf(lost, true, more)).toBe('result')
  expect(sceneOf(lost, false, more)).toBe('lose')
  expect(sceneOf(null, true, more)).toBe('lobby')
})

test('후반 전투 파일이 없으면 전투 파일을 쓰고, 나머지는 파일이 없으면 조용하다', () => {
  const files = { './assets/music/battle.mp3': '/b', './assets/music/lobby.ogg': '/l' }
  expect(trackOf('lobby', files)).toBe('/l')
  expect(trackOf('battle', files)).toBe('/b')
  expect(trackOf('late', files)).toBe('/b')
  expect(trackOf('prep', files)).toBeUndefined()
  expect(trackOf('late', { ...files, './assets/music/late.mp3': '/t' })).toBe('/t')
})
