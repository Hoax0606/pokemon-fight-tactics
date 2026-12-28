import type { TrainerId } from '../data/trainers'

/** 한 칸의 크기(도트). 가로는 걷기, 서기, 걷기. 세로는 앞, 왼쪽, 오른쪽, 뒤 */
export const [TRAINER_W, TRAINER_H] = [16, 32]
export const [POSES, FACINGS] = [3, 4]

const URLS = import.meta.glob<string>('../assets/trainers/*.png', { eager: true, query: '?url', import: 'default' })
const FACES = import.meta.glob<string>('../assets/trainer-faces/*.png', { eager: true, query: '?url', import: 'default' })
/** 40×40 얼굴 초상화 */
export const trainerFace = (id: TrainerId): string => FACES[`../assets/trainer-faces/${id}.png`]
export const trainerUrl = (id: TrainerId): string => URLS[`../assets/trainers/${id}.png`]
