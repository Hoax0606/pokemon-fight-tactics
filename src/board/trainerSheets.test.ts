import { expect, test } from 'vitest'
import { TRAINERS } from '../data/trainers'
import { FACINGS, POSES, TRAINER } from './trainerSheets'

const SHEETS = import.meta.glob<string>('../assets/trainers/*.png', { eager: true, query: '?inline', import: 'default' })
const FACES = import.meta.glob<string>('../assets/trainer-faces/*.png', { eager: true, query: '?inline', import: 'default' })

/** PNG 머리말에 적힌 가로와 세로 */
const sizeOf = (url: string) => {
  const b = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
  const at = (i: number) => new DataView(b.buffer).getUint32(i)
  return [at(16), at(20)]
}

test('트레이너 열하나의 그림이 모두 같은 크기다', () => {
  for (const { id } of TRAINERS) {
    expect(sizeOf(SHEETS[`../assets/trainers/${id}.png`]), id).toEqual([TRAINER.w * POSES, TRAINER.h * FACINGS])
    expect(sizeOf(FACES[`../assets/trainer-faces/${id}.png`]), id).toEqual([40, 40])
  }
})
