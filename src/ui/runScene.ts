import { LEAF, TUFT, crown, hash, ramp, tone } from '../board/plants'
import { SHEET_URLS, frameAt, sheetOf } from '../board/sheets'
import { unitDef } from '../data/units'
import type { Star } from '../game/types'

type Runner = readonly [defId: string, star: Star]
/** 달리는 포켓몬. 원작 그림이라 공개하기 전에 바꾼다. */
const TEAM: Runner[] = [['blastoise', 1], ['venusaur', 1], ['charizard', 1]]
const RIGHT = 2
/** 주인공이라 배경보다 두 배 크게 그린다. */
const SIZE = 2
/** 이어 붙여도 끊기지 않는 그림 한 장의 폭(도트) */
const LOOP = 768
const [SKY, HILL, FAR] = [ramp('8fc7e8', 'a4d5ee', 'bce3f0', 'd6f0ee', 'ecf8e2'), ramp('6fae8c', '7fbd90', '93cc98'), ramp('8bb9d0', '9dc8d8', 'b2d7de')]
const [CLOUD, GRASS, SOIL] = [ramp('c4def0', 'e4f2f8', 'ffffff'), ramp('4f9c4a', '62b052', '78c462', '98d974'), ramp('a87a4c', 'c89a64', 'd8ae78', 'e6c392')]

type Put = (x: number, y: number, color: number) => void
function strip(h: number, paint: (put: Put) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = LOOP
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(LOOP, h)
  const buf = new Uint32Array(image.data.buffer)
  paint((x, y, color) => {
    const [i, j] = [((Math.round(x) % LOOP) + LOOP) % LOOP, Math.round(y)]
    if (j >= 0 && j < h) buf[j * LOOP + i] = color
  })
  ctx.putImageData(image, 0, 0)
  return canvas
}
/** 산등성이 높이. 정수 번 물결치므로 이음매가 없다. */
const ridge = (x: number, waves: readonly (readonly [times: number, size: number])[]) =>
  waves.reduce((sum, [times, size], i) => sum + Math.sin((x / LOOP) * Math.PI * 2 * times + i * 1.7) * size, 0)
const ridges = (colors: readonly number[], base: number, waves: readonly (readonly [number, number])[]) =>
  strip(120, (put) => {
    for (let x = 0; x < LOOP; x++) {
      const top = Math.round(base - ridge(x, waves))
      for (let y = top; y < 120; y++) put(x, y, y < top + 2 ? colors[2] : colors[(x * 3 + y * 5 + (hash(x >> 2, y >> 1) > 0.5 ? 9 : 0)) % 40 < 14 ? 0 : 1])
    }
  })
const clouds = () =>
  strip(90, (put) => {
    for (const [cx, cy, size] of [[70, 58, 1], [250, 30, 0.7], [400, 66, 1.2], [590, 36, 0.9], [700, 74, 0.6]])
      for (const [dx, dy, r] of [[-22, 0, 9], [-8, -7, 13], [10, -4, 11], [24, 1, 8]])
        for (let y = -r * size; y <= Math.min(r * size, (4 - dy) * size); y++)
          for (let x = -r * size; x <= r * size; x++)
            if (x * x + y * y <= (r * size) ** 2) put(cx + dx * size + x, cy + dy * size + y, CLOUD[dy * size + y > 0 ? 0 : dy * size + y > -5 * size ? 1 : 2])
  })
const forest = () =>
  strip(64, (put) => {
    // 뒷줄을 먼저 그려 앞줄 나무가 덮는다.
    for (const [row, y] of [[0, 54], [1, 62]])
      for (let i = 0; i < 24; i++) for (const [dx, dy, color] of crown((i + row) % 4)) put(i * 32 + row * 16 + dx, y + dy, color)
  })
/** 풀밭, 흙길, 앞쪽 풀밭 */
const ROAD = [14, 58]
const ground = () =>
  strip(140, (put) => {
    for (let y = 0; y < 140; y++)
      for (let x = 0; x < LOOP; x++) {
        const edge = Math.round(ridge(x, [[24, 1], [57, 1]]))
        const [top, low] = [ROAD[0] + edge, ROAD[1] - edge]
        const grain = hash(x >> 1, y)
        if (y < top || y > low) put(x, y, y === 0 ? GRASS[3] : tone(GRASS, grain > 0.93 ? 0.9 : grain < 0.07 ? 0.1 : 0.6))
        else put(x, y, y < top + 2 ? SOIL[0] : y === low ? SOIL[3] : grain > 0.965 ? SOIL[1] : grain < 0.03 ? SOIL[3] : SOIL[2])
      }
    // 앞쪽 키 큰 풀
    for (let row = 0; row < 9; row++) for (let i = 0; i < 64; i++) for (const [dx, dy, color] of TUFT) put(i * 12 + Math.floor(hash(i, row) * 8) + dx, ROAD[1] + 14 + row * 8 + Math.floor(hash(row, i) * 5) + dy, row ? color : color === LEAF[1] ? LEAF[2] : color)
  })

/** 그림, 땅에서 잰 높이, 1초에 지나가는 도트 */
const paintLayers = () => ([[clouds(), 214, 5], [ridges(FAR, 62, [[2, 16], [5, 9], [11, 4]]), 118, 9], [ridges(HILL, 74, [[3, 9], [7, 5]]), 100, 18], [forest(), 52, 42], [ground(), 0, 96]] as const)
let painted: ReturnType<typeof paintLayers> | undefined

/** 포켓몬들이 도로를 달리는 그림을 그린다. land 는 화면 아래에서 땅까지의 도트다. 돌려주는 함수를 부르면 멈춘다. */
export function runScene(canvas: HTMLCanvasElement, runners = TEAM, land = 138): () => void {
  const ctx = canvas.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const layers = (painted ??= paintLayers())
  const team = runners.map(([id, star]) => {
    const image = new Image()
    image.src = SHEET_URLS[unitDef(id).dex[star - 1]] ?? ''
    return { sheet: sheetOf(id, star), image }
  })
  let frame = 0
  const draw = (now: number) => {
    const time = calm ? 0 : now / 1000
    // 도트는 늘 정수 배로 키워 굵기를 고르게 한다.
    const dot = Math.max(1, Math.round(Math.min(innerWidth / 640, innerHeight / 360)))
    const [w, h] = [Math.ceil(innerWidth / dot), Math.ceil(innerHeight / dot)]
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      canvas.style.width = `${w * dot}px`
    }
    ctx.imageSmoothingEnabled = false
    const floor = h - land
    SKY.forEach((_, i) => {
      ctx.fillStyle = ['#8fc7e8', '#a4d5ee', '#bce3f0', '#d6f0ee', '#ecf8e2'][i]
      ctx.fillRect(0, Math.floor((floor * i) / SKY.length), w, h)
    })
    for (const [image, up, speed] of layers) for (let x = -Math.floor((time * speed) % LOOP); x < w; x += LOOP) ctx.drawImage(image, x, floor - up)
    const gap = Math.min(72, Math.floor(w / (team.length + 0.5)))
    for (const [i, { sheet, image }] of team.entries()) {
      const x = Math.round((i - (team.length - 1) / 2) * gap)
      const [cx, foot] = [Math.round(w / 2) + x, floor + 48]
      ctx.fillStyle = '#4a2c2855'
      ctx.fillRect(cx - 18, foot - 3, 36, 6)
      ctx.fillRect(cx - 14, foot - 5, 28, 10)
      if (!image.naturalWidth) continue
      const c = frameAt(sheet, 'walk', RIGHT, time * 1.4 + i * 0.37)
      ctx.drawImage(image, c.x, c.y, c.w, c.h, cx + Math.round(c.left) * SIZE, foot - Math.round(c.top) * SIZE, c.w * SIZE, c.h * SIZE)
    }
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
