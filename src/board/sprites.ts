import { type BufferGeometry, NearestFilter, PlaneGeometry, SRGBColorSpace, Sphere, Texture, Vector3, type Vector4 } from 'three'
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

/** 그림 둘레에 테두리를 그릴 자리(px). 옆 장까지 들어가므로 셰이더가 지금 장 밖을 지운다. */
export const EDGE = 2

/** 장마다 크기가 달라 꼭짓점을 직접 옮기는 판 */
export function cellGeometry(): BufferGeometry {
  const geometry = new PlaneGeometry(1, 1)
  geometry.boundingSphere = new Sphere(new Vector3(), 8)
  return geometry
}

export function setCell(geometry: BufferGeometry, c: Cell, { size: [w, h] }: Sheet, dot: number) {
  const { position, uv } = geometry.attributes
  const [near, far] = c.flip ? [c.x + c.w + EDGE, c.x - EDGE] : [c.x - EDGE, c.x + c.w + EDGE]
  // 왼위, 오른위, 왼아래, 오른아래
  for (let i = 0; i < 4; i++) {
    const right = i % 2 === 1
    const low = i > 1
    position.setXY(i, (c.left + (right ? c.w + EDGE : -EDGE)) * dot, (c.top - (low ? c.h + EDGE : -EDGE)) * dot)
    uv.setXY(i, (right ? far : near) / w, (c.y + (low ? c.h + EDGE : -EDGE)) / h)
  }
  position.needsUpdate = uv.needsUpdate = true
}

let probe: CanvasRenderingContext2D | null = null

/** 누른 점의 도트 2개 안에 지금 장(cell)의 그림이 있는지. 빈 곳을 눌러 앞 유닛이 잡히지 않게 한다. */
export function isOpaque(texture: Texture, u: number, v: number, { x, y, z: w, w: h }: Vector4): boolean {
  const image = texture.image as ImageBitmap | null
  if (!image) return true // 그림을 못 받아도 고르고 옮길 수 있어야 한다.
  probe ??= new OffscreenCanvas(5, 5).getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D
  probe.clearRect(0, 0, 5, 5)
  probe.drawImage(image, x, y, w, h, x + 2 - Math.floor(u * image.width), y + 2 - Math.floor(v * image.height), w, h)
  return probe.getImageData(0, 0, 5, 5).data.some((value, i) => i % 4 === 3 && value > 128)
}
