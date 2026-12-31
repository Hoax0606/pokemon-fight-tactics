import { STARTERS, type TrainerId } from '../data/trainers'

/** 가로는 걷기, 서기, 걷기. 세로는 앞, 왼쪽, 오른쪽, 뒤 */
export const [POSES, FACINGS] = [3, 4]
/** 한 칸의 크기(도트)와 보드에서 머리 꼭대기의 높이. 직접 그린 기본 트레이너 둘은 머리가 커서 칸이 다르다. */
const DRAWN = { w: 20, h: 30, head: 1.42 }
const TUXEMON = { w: 16, h: 32, head: 1.12 }
export const trainerSize = (id: TrainerId) => (STARTERS.includes(id) ? DRAWN : TUXEMON)

const URLS = import.meta.glob<string>('../assets/trainers/*.png', { eager: true, query: '?url', import: 'default' })
const FACES = import.meta.glob<string>('../assets/trainer-faces/*.png', { eager: true, query: '?url', import: 'default' })
/** 40×40 얼굴 초상화 */
export const trainerFace = (id: TrainerId): string => FACES[`../assets/trainer-faces/${id}.png`]
export const trainerUrl = (id: TrainerId): string => URLS[`../assets/trainers/${id}.png`]
