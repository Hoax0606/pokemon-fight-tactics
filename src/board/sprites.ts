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
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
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
