import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { UNITS } from '../data/units'
import type { Star } from '../game/types'
import { drawUnit } from './art'
import type { Anim } from './player'

export interface Frame {
  texture: Texture
  u: number
  v: number
  w: number
  h: number
}

const CELL = 128
const COLS = 16
const ROWS = Math.ceil((UNITS.length * 3) / COLS)
let atlas: Texture | null = null
let pixels: ImageData

function load(): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL
  canvas.height = ROWS * CELL
  const ctx = canvas.getContext('2d')!
  UNITS.forEach((u, i) => {
    for (const star of [1, 2, 3] as const) {
      const n = i * 3 + star - 1
      drawUnit(ctx, u.id, star, (n % COLS) * CELL, Math.floor(n / COLS) * CELL, CELL)
    }
  })
  pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** 그림에서 투명하지 않은 곳인지. 빈 곳을 눌러 앞 유닛이 잡히지 않게 한다. */
export function isOpaque(u: number, v: number): boolean {
  const x = Math.min(pixels.width - 1, Math.floor(u * pixels.width))
  const y = Math.min(pixels.height - 1, Math.floor((1 - v) * pixels.height))
  return pixels.data[(y * pixels.width + x) * 4 + 3] > 128
}

/** 지금은 동작마다 그림이 하나다. 움직임은 UnitSprite가 만든다. */
export function frameOf(defId: string, star: Star, _anim: Anim, _seconds: number): Frame {
  atlas ??= load()
  const n = UNITS.findIndex((u) => u.id === defId) * 3 + star - 1
  return {
    texture: atlas,
    u: (n % COLS) / COLS,
    v: 1 - (Math.floor(n / COLS) + 1) / ROWS,
    w: 1 / COLS,
    h: 1 / ROWS,
  }
}
