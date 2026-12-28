import { itemIcon } from '../data/items'
import type { ItemId } from '../game/types'
import { INK } from './healthBar'

/** 이름으로 찾는 아이템 그림 */
export const ITEM_ART = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/items/*.png', { eager: true, import: 'default' })).map(([path, url]) => [path.split('/').at(-1)!.slice(0, -4), url]),
)

const small = new Map<string, Promise<Uint8ClampedArray>>()
/** 체력바에 붙일 한 변 size px 의 칸. 빈 둘레를 잘라 내고 줄인다. */
export function itemPixels(item: ItemId, size: number): Promise<Uint8ClampedArray> {
  const key = `${item} ${size}`
  let made = small.get(key)
  if (!made) small.set(key, (made = draw(ITEM_ART[itemIcon(item)], size)))
  return made
}
async function draw(url: string, size: number): Promise<Uint8ClampedArray> {
  const image = new Image()
  image.src = url
  const out = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d', { willReadFrequently: true })!
  out.fillStyle = INK
  out.fillRect(0, 0, size, size)
  out.fillStyle = '#4f8f80'
  out.fillRect(1, 1, size - 2, size - 2)
  // 그림을 못 불러오면 빈 칸으로 둔다. 몇 개를 들었는지는 보인다.
  if (!(await image.decode().then(() => true, () => false))) return out.getImageData(0, 0, size, size).data
  const { width: w, height: h } = image
  const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const { data } = ctx.getImageData(0, 0, w, h)
  const solid = Array.from({ length: w * h }, (_, i) => i).filter((i) => data[i * 4 + 3] > 0)
  const [xs, ys] = [solid.map((i) => i % w), solid.map((i) => Math.floor(i / w))]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  const [cw, ch] = [Math.max(...xs) + 1 - x, Math.max(...ys) + 1 - y]
  out.imageSmoothingQuality = 'high'
  const fit = (size - 2) / Math.max(cw, ch)
  out.drawImage(image, x, y, cw, ch, (size - cw * fit) / 2, (size - ch * fit) / 2, cw * fit, ch * fit)
  return out.getImageData(0, 0, size, size).data
}
