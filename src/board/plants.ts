/** 처음 화면의 마을과 로딩 화면이 함께 쓰는 도트 나무와 풀. Three.js 를 쓰지 않아 먼저 받을 수 있다. */
export type Ramp = readonly number[]
/** 어두운 색부터 밝은 색까지. 캔버스 메모리 순서(ABGR)로 바꿔 둔다. */
export const ramp = (...hex: string[]): Ramp => hex.map((h) => (0xff000000 | (parseInt(h.slice(4), 16) << 16) | (parseInt(h.slice(2, 4), 16) << 8) | parseInt(h.slice(0, 2), 16)) >>> 0)
export const LEAF = ramp('1f4a3c', '2c6b46', '3f8a4c', '5aa952', '80c65c', 'b0e070')

export const hash = (x: number, y: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export const tone = (r: Ramp, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))]

const PUFFS = [[-13, -17, 9], [13, -17, 9], [0, -18, 12], [-10, -27, 11], [11, -27, 11], [0, -30, 13], [-6, -39, 10], [7, -38, 9]]
export type Dot = [x: number, y: number, color: number]
/** 둥근 나무. 밑동이 (0, 0)이다. */
export function crown(kind: number): Dot[] {
  const k = 1.05
  const dots: Dot[] = []
  for (let y = -52 * k; y <= -7 * k; y++)
    for (let x = -24 * k; x <= 24 * k; x++) {
      let [z, edge, light] = [-1e9, -1, 0]
      for (const [px, py, pr] of PUFFS) {
        const [dx, dy, r] = [x - px * k, y - py * k, pr * k]
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d > r) continue
        edge = Math.max(edge, r - d)
        const depth = Math.sqrt(r * r - d * d)
        if (depth + py * 0.25 < z) continue
        z = depth + py * 0.25
        light = 0.5 + (-dx * 0.34 - dy * 0.52) / r + (depth / r - 0.6) * 0.18
      }
      if (edge < 0) continue
      // 잎 뭉치 결
      const leaf = hash((kind * 98 + x) >> 1, (kind * 34 + y) >> 1)
      const fleck = leaf > 0.84 ? 0.13 : leaf < 0.16 ? -0.13 : 0
      dots.push([x, y, edge < 1.2 ? LEAF[0] : tone(LEAF, Math.max(0.18, light * 0.72 + 0.1 - (y / k + 28) * 0.007 + fleck))])
    }
  return dots
}
/** 키 큰 풀 한 포기. 왼쪽 아래가 (0, 0)이다. */
export const TUFT = ['.....l......', '..l..ml..l..', '..ml.ml.lm..', 'l..mlmmlm..l', 'ml.mmmmmm.lm', 'dmlmdmmdmlmd', '.dmmddddmmd.', '..dddddddd..'].flatMap((line, j) =>
  [...line].flatMap((c, i): Dot[] => (c === '.' ? [] : [[i, j - 8, LEAF[c === 'l' ? 5 : c === 'm' ? 3 : 1]]])),
)
