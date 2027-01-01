import { UNITS, unitDef } from '../data/units'
import { checkTally } from '../game/tally'
import type { MatchState, Star, Tally, Unit } from '../game/types'

/** 끝낸 판 하나. at 은 끝난 시각(ms)이고 판을 구별하는 번호로도 쓴다. */
export interface Game {
  at: number
  place: number
  team: [defId: string, star: Star][]
}
/** 방금 끝났거나 아직 계정에 보내지 못한 판. did 가 없으면 기권한 판이다. */
export interface Done extends Game {
  did?: Tally
}
/** 전적. places 는 1위부터 8위까지 몇 번인지다. */
export interface Career {
  places: number[]
  recent: Game[]
}
/** 목록에 보이는 판 수. 끊긴 동안 이보다 많이 했으면, 다시 보낼 때 두 번 더하지 않게 시각만 MARKS 까지 더 남긴다. */
export const KEPT = 20
const MARKS = 60
export const NO_CAREER: Career = { places: Array<number>(8).fill(0), recent: [] }

/** 이미 있는 판은 다시 더하지 않는다. */
export function addGames(c: Career, games: Game[]): Career {
  const fresh = games.filter((g) => !c.recent.some((old) => old.at === g.at))
  if (!fresh.length) return c
  const late = (a: Game, b: Game) => b.at - a.at
  const added = fresh.map(({ at, place, team }) => ({ at, place, team })).sort(late)
  return {
    places: c.places.map((n, i) => n + fresh.filter((g) => g.place === i + 1).length),
    // 방금 더한 판이 목록의 판보다 오래됐어도 남긴다. 답을 못 받고 다시 보낼 때 이미 더한 판인지 여기서 본다.
    recent: [...added, ...c.recent].slice(0, Math.min(Math.max(KEPT, added.length), MARKS)).sort(late).map((g, i) => (i < KEPT ? g : { ...g, team: [] })),
  }
}

export function totals({ places }: Career) {
  const games = places.reduce((sum, n) => sum + n, 0)
  const top4 = places.slice(0, 4).reduce((sum, n) => sum + n, 0)
  return { games, average: places.reduce((sum, n, i) => sum + n * (i + 1), 0) / games, wins: places[0], top4: top4 / games }
}

const cost = (id: string) => unitDef(id).cost

/** 보드의 유닛. 코스트가 높은 것부터, 같으면 별이 많은 것부터 */
export const boardOf = (units: Unit[]): Unit[] =>
  units.filter((u) => u.pos.zone === 'board').sort((a, b) => cost(b.defId) - cost(a.defId) || b.star - a.star)

export const gameOf = (units: Unit[], place: number): Omit<Game, 'at'> => ({
  place,
  team: boardOf(units).map((u): [string, Star] => [u.defId, u.star]),
})

/** 기권한 판. 그 자리에서 탈락한 것으로 보고, 남은 사람 가운데 꼴찌로 친다. */
export const givenUp = ({ players }: MatchState): Omit<Game, 'at'> =>
  gameOf(players.find((p) => p.human)!.units, players.filter((p) => p.place === null).length)

const known = new Set(UNITS.map((u) => u.id))

export function checkGames(raw: unknown): Game[] {
  if (!Array.isArray(raw)) return []
  return (raw as (Partial<Game> | null)[]).flatMap((g) =>
    g && Number.isFinite(g.at) && [1, 2, 3, 4, 5, 6, 7, 8].includes(g.place!) && Array.isArray(g.team)
      ? [{ at: g.at!, place: g.place!, team: g.team.filter((u) => Array.isArray(u) && known.has(u[0]) && [1, 2, 3].includes(u[1])) }]
      : [],
  )
}

export const checkDone = (raw: unknown): Done[] =>
  (Array.isArray(raw) ? raw : []).flatMap((r: Partial<Done> | null) => checkGames([r]).map((g) => (r!.did === undefined ? g : { ...g, did: checkTally(r!.did) })))

export function checkCareer(raw: unknown): Career {
  const c = raw as Partial<Career> | null | undefined
  const places = Array.isArray(c?.places) && c.places.length === 8 && c.places.every((n) => Number.isInteger(n) && n >= 0) ? c.places : NO_CAREER.places
  return { places, recent: checkGames(c?.recent).slice(0, MARKS) }
}
