/** 보드 옆에 서는 트레이너. 모습만 다르고 규칙에는 영향을 주지 않는다. 그림은 src/assets/trainers 에 같은 이름으로 있다. */
export const TRAINERS = [
  { id: 'boy', name: '초록 가방 소년' },
  { id: 'girl', name: '땋은 머리 소녀' },
  { id: 'adventurer', name: '모험가' },
  { id: 'heroine', name: '파란 머리핀' },
  { id: 'professor', name: '젊은 박사' },
  { id: 'catgirl', name: '양갈래 소녀' },
  { id: 'cooldude', name: '선글라스' },
  { id: 'florist', name: '꽃집 주인' },
  { id: 'beachcomber', name: '바닷가 소년' },
  { id: 'red', name: '레드' },
  { id: 'green', name: '그린' },
] as const
export type TrainerId = (typeof TRAINERS)[number]['id']

/** 가입할 때 고르는 둘. 나머지는 상점에서 팔고, AI 도 쓴다. */
export const STARTERS: readonly TrainerId[] = ['boy', 'girl']
/** 시즌 패스와 패스 상점에서만 얻는 둘. AI 는 쓰지 않는다. */
export const SEASON_TRAINERS: readonly TrainerId[] = ['red', 'green']
const OTHERS = TRAINERS.map((t) => t.id).filter((id) => !STARTERS.includes(id) && !SEASON_TRAINERS.includes(id))

/** 아직 고르지 않았거나 저장된 값이 이상하면 null */
export const checkTrainer = (saved: unknown): TrainerId | null => TRAINERS.find((t) => t.id === saved)?.id ?? null

/**
 * 자리마다의 트레이너 여덟. 0번은 내가 쓰는 것이고, 나머지는 저마다 다르다.
 * 처음 고른 것(first)은 쉬고 있어도 상대로 나오지 않는다.
 */
export const castOf = (mine: TrainerId, first: TrainerId | null): TrainerId[] => [mine, ...[...OTHERS, ...STARTERS].filter((id) => id !== mine && id !== first).slice(0, 7)]
