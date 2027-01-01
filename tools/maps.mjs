// 상점과 꾸미기에 쓰는 맵 그림을 만든다. src/board/maps.ts, typeMaps.ts, mapKit.ts 를 고친 뒤 돌린다: node tools/maps.mjs
// 땅과 그 위에 세운 것을 위에서 본 모습으로 도트 그대로 그린다.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ mode: 'e2e', logLevel: 'error', server: { port: 5199, strictPort: true, open: false } })
await server.listen()
const b = await chromium.launch({ channel: 'chrome', headless: true })
const p = await b.newPage()
await p.route('http://localhost:5199/blank', (r) => r.fulfill({ contentType: 'text/html', body: '' }))
await p.goto('http://localhost:5199/blank')
const made = await p.evaluate(async () => {
  const { MAPS } = await import('/src/board/maps.ts')
  const { MAP } = await import('/src/board/mapKit.ts')
  const { formOf, frameAt, unitSize } = await import('/src/board/sheets.ts')
  const { sizeOf } = await import('/src/board/player.ts')
  const { unitDef } = await import('/src/data/units.ts')
  const PX = 16
  const [w, h, x0, z0] = [640, 360, -20, -11.5]
  return Promise.all(Object.entries(MAPS).map(async ([id, m]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const ctx = c.getContext('2d')
    ctx.drawImage(m.ground().canvas, (MAP.x0 - x0) * PX, (MAP.z0 - z0) * PX)
    const stands = m.props.flatMap(({ art, at }) => { const { canvas } = art(); return at.map((a) => ({ ...a, canvas })) })
    for (const { defId, star, dir, x, z } of m.mons ?? []) {
      const { url, sheet } = formOf(defId, star)
      const f = frameAt(sheet, 'idle', dir, 0)
      const k = unitSize(sheet, sizeOf(unitDef(defId), star)) * PX
      const img = Object.assign(new Image(), { src: url })
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(f.w * k), height: Math.round(f.h * k) })
      const to = canvas.getContext('2d')
      to.imageSmoothingEnabled = false
      if (f.flip) to.setTransform(-1, 0, 0, 1, canvas.width, 0)
      to.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, canvas.width, canvas.height)
      stands.push({ x, z, canvas })
    }
    for (const s of stands.sort((a, b) => a.z - b.z)) ctx.drawImage(s.canvas, Math.round((s.x - x0) * PX - s.canvas.width / 2), Math.round((s.z - z0) * PX - s.canvas.height))
    return [id, c.toDataURL('image/webp', 1).split(',')[1]]
  }))
})
for (const [id, data] of made) await writeFile(new URL(`../src/assets/maps/${id}.webp`, import.meta.url), Buffer.from(data, 'base64'))
await b.close()
await server.close()
