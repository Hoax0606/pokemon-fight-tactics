export type Paint = (x: number, y: number, w?: number, h?: number) => void
export interface Sprite {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  /** 색을 고르면 그 색으로 네모를 찍는 붓 */
  ink: (color: string) => Paint
}

export function sprite(w: number, h: number): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const ink = (color: string): Paint => (x, y, pw = 1, ph = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), pw, ph)
  }
  return { canvas, ctx, ink }
}

/** 글자 하나가 도트 하나다. 색표에 없는 글자는 비워 둔다. */
export function stamp({ ink }: Pick<Sprite, 'ink'>, rows: string[], colors: Record<string, string>, x0 = 0, y0 = 0) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => colors[ch] && ink(colors[ch])(x0 + x, y0 + y)))
}
