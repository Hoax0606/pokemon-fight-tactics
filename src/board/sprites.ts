import { type BufferGeometry, NearestFilter, PlaneGeometry, SRGBColorSpace, Sphere, Texture, Vector3 } from 'three'
import { type Cell, SHEET_URLS, type Sheet } from './sheets'

const textures = new Map<string, Texture>()

async function load(texture: Texture, url: string) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${res.status}`)
    // 그리는 중에 압축을 풀면 화면이 멈칫하므로 미리 풀어 둔다.
    texture.image = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none' })
    texture.needsUpdate = true
  } catch {
    setTimeout(load, 3000, texture, url)
  }
}

/** 처음 쓸 때 받는다. 다 받기 전에는 아무것도 그리지 않는다. */
export function textureOf(dex: string): Texture {
  let texture = textures.get(dex)
  if (!texture) {
    texture = new Texture()
    texture.colorSpace = SRGBColorSpace
    texture.magFilter = NearestFilter
    texture.generateMipmaps = false
    texture.minFilter = NearestFilter
    texture.flipY = false
    textures.set(dex, texture)
    if (SHEET_URLS[dex]) void load(texture, SHEET_URLS[dex])
  }
  return texture
}

/** 상대 유닛이 늦게 나타나지 않게 나머지 그림을 브라우저에 받아 둔다. */
export function warmUp() {
  for (const url of Object.values(SHEET_URLS)) void fetch(url, { priority: 'low' }).then((r) => r.blob()).catch(() => {})
}

/** 장마다 크기가 달라 꼭짓점을 직접 옮기는 판 */
export function cellGeometry(): BufferGeometry {
  const geometry = new PlaneGeometry(1, 1)
  geometry.boundingSphere = new Sphere(new Vector3(), 8)
  return geometry
}

export function setCell(geometry: BufferGeometry, c: Cell, { size: [w, h] }: Sheet, dot: number) {
  const { position, uv } = geometry.attributes
  const [near, far] = c.flip ? [c.x + c.w, c.x] : [c.x, c.x + c.w]
  // 왼위, 오른위, 왼아래, 오른아래
  for (let i = 0; i < 4; i++) {
    const right = i % 2 === 1
    const low = i > 1
    position.setXY(i, (c.left + (right ? c.w : 0)) * dot, (c.top - (low ? c.h : 0)) * dot)
    uv.setXY(i, (right ? far : near) / w, (c.y + (low ? c.h : 0)) / h)
  }
  position.needsUpdate = uv.needsUpdate = true
}

let probe: CanvasRenderingContext2D | null = null

/** 누른 점의 도트 2개 안에 그림이 있는지. 빈 곳을 눌러 앞 유닛이 잡히지 않게 한다. */
export function isOpaque(texture: Texture, u: number, v: number): boolean {
  const image = texture.image as ImageBitmap | null
  if (!image) return true // 그림을 못 받아도 고르고 옮길 수 있어야 한다.
  probe ??= new OffscreenCanvas(5, 5).getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D
  probe.clearRect(0, 0, 5, 5)
  probe.drawImage(image, 2 - Math.floor(u * image.width), 2 - Math.floor(v * image.height))
  return probe.getImageData(0, 0, 5, 5).data.some((value, i) => i % 4 === 3 && value > 128)
}
