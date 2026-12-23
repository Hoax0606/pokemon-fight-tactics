import { UNITS, unitDef } from '../data/units'
import type { Star, TypeId } from '../game/types'

export const TYPE_COLORS: Record<TypeId, string> = {
  normal: '#a8a090', fire: '#e8643c', water: '#3f8fd8', grass: '#4fa648', electric: '#f0c02c', ice: '#74cbd6',
  fighting: '#c0453a', poison: '#9b55b0', ground: '#c99a55', flying: '#8aa5e6', psychic: '#ec6490', bug: '#98ae2c',
  rock: '#a58c56', ghost: '#6a5a9c', dragon: '#5a56d2', dark: '#54483f', steel: '#8b9db0', fairy: '#ea9ac6',
}

const INK = '#24302c'

/** 사용자가 포켓몬을 정하기 전까지 쓰는 임시 그림. 오른쪽을 본다. */
export function drawUnit(ctx: CanvasRenderingContext2D, defId: string, star: Star, x: number, y: number, size: number) {
  const i = UNITS.findIndex((u) => u.id === defId)
  const [main, sub] = unitDef(defId).types.map((t) => TYPE_COLORS[t])
  const accent = sub ?? main
  ctx.save()
  ctx.translate(x + size / 2, y + size * 0.94)
  ctx.scale(size / 100, size / 100)
  ctx.lineWidth = 4
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = INK
  if (star === 3) {
    ctx.shadowColor = '#ffcf33'
    ctx.shadowBlur = size / 12
  }
  const part = (color: string, path: () => void) => {
    ctx.fillStyle = color
    ctx.beginPath()
    path()
    ctx.fill()
    ctx.stroke()
  }
  const oval = (cx: number, cy: number, rx: number, ry: number, turn = 0) => () => ctx.ellipse(cx, cy, rx, ry, turn, 0, 7)
  const poly = (...p: number[]) => () => {
    ctx.moveTo(p[0], p[1])
    for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1])
    ctx.closePath()
  }
  const grow = 0.8 + star * 0.066
  ctx.scale(grow, grow)

  // 꼬리
  if (i % 3 === 0) part(accent, poly(-22, -18, -44, -34, -38, -14))
  if (i % 3 === 1) part(accent, oval(-32, -20, 12, 8, 0.5))
  // 귀와 뿔
  if (i % 5 === 0) for (const s of [-1, 1]) part(main, poly(s * 24, -58, s * 26, -84, s * 7, -68))
  if (i % 5 === 1) for (const s of [-1, 1]) part(main, oval(s * 18, -72, 8, 17, s * 0.25))
  if (i % 5 === 2) part(accent, poly(-7, -68, 4, -90, 10, -66))
  if (i % 5 === 3) for (const s of [-1, 1]) part(main, oval(s * 22, -66, 11, 11))
  if (i % 5 === 4) part(accent, poly(-20, -64, -14, -84, -4, -68, 4, -88, 10, -68, 20, -80, 20, -60))
  if (star > 1) for (const s of [-1, 1]) part(accent, poly(s * 28, -40, s * 46, -52, s * 44, -28))
  // 몸
  for (const s of [-1, 1]) part(main, oval(s * 15, -5, 11, 6))
  part(main, i % 2 ? oval(0, -36, 27, 33) : oval(0, -36, 33, 31))
  ctx.shadowBlur = 0
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.ellipse(4, -21, 17, 13, 0, 0, 7)
  ctx.fill()
  // 눈
  for (const ex of [0, 19]) {
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.ellipse(ex, -45, 6.5, 8.5, 0, 0, 7)
    ctx.fill()
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.ellipse(ex + 2, -44, 3.4, 5, 0, 0, 7)
    ctx.fill()
  }
  ctx.restore()
}

const portraits = new Map<string, string>()

/** 상점과 정보 창에 쓰는 그림 주소 */
export function portrait(defId: string, star: Star): string {
  const key = `${defId}/${star}`
  let url = portraits.get(key)
  if (!url) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    drawUnit(canvas.getContext('2d')!, defId, star, 0, 0, 128)
    url = canvas.toDataURL()
    portraits.set(key, url)
  }
  return url
}
