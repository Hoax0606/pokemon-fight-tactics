// 받아 둔 그림(sprites/)에서 게임이 쓰는 그림판을 만든다: node tools/roster/sheets.mjs
// 얼굴 초상화는 폴더마다 portrait.png 와 portrait-credits.txt 로 둔다 (SpriteCollab 의 portrait/<폴더>/Normal.png, credits.txt).
// 이로치는 폴더 안의 shiny/ 에 같은 이름으로 둔다 (SpriteCollab 의 <폴더>/0000/0001/). 있는 것만 src/assets/shiny/ 에 묶는다.
// 포켓몬마다 한 장. 왼쪽 방향은 게임에서 뒤집어 쓰므로 앞, 오른앞, 오른쪽, 오른뒤, 뒤 다섯 줄만 담는다.
import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const at = (path) => new URL(path, import.meta.url)
const ANIMS = ['Idle', 'Walk', 'Attack', 'Hurt']
// 상점에 없고 야생으로만 나온다. src/data/units.ts 의 WILDS 와 맞춘다.
const WILDS = { 꼬렛: '0019', 구구: '0016', 깨비드릴조: '0022', 레트라: '0020', 골뱃: '0042', 딱구리: '0076', 피죤투: '0018', 갸라도스: '0130' }
const people = new Map((await readFile(at('sprites/credit_names.txt'), 'utf8')).split('\n').map((l) => l.split('\t')).map(([name, id]) => [id, name]))
/** 지금 쓰는 그림(wanted)을 그린 사람과 이용 조건 */
async function drawnBy(path, wanted) {
  const rows = (await readFile(at(`sprites/${path}`), 'utf8')).split('\n').map((l) => l.split('\t'))
  return rows.filter(([, , state, , what]) => state === 'CUR' && wanted.some((w) => what.split(',').includes(w))).map(([, id, , license]) => [people.get(id) || id.replace(/<@!?(\d+)>/, 'Discord $1'), license])
}
const lines = [...JSON.parse(await readFile(at('season1.json'), 'utf8')), ...(await Promise.all(Object.entries(WILDS).map(wildLine)))]
// 원거리 포켓몬은 공격할 때 앞으로 뛰어나가지 않게 그림을 제자리로 당긴다. 역할을 바꾸면 다시 실행한다.
const units = await readFile(at('../../src/data/units.ts'), 'utf8')
const far = new Set([...units.matchAll(/'([^']+)', 'ranged'/g)].flatMap((m) => m[1].split(' ').map((form) => form.split(':')[1])))

/** 장마다 끝나는 시각(1/60초). 다른 동작의 복사본이면 원래 동작의 것을 읽는다. */
function ends(xml, name) {
  const block = xml.match(/<Anim>[\s\S]*?<\/Anim>/g).find((b) => b.includes(`<Name>${name}</Name>`))
  const copy = block.match(/<CopyOf>(\w+)<\/CopyOf>/)
  if (copy) return ends(xml, copy[1])
  let sum = 0
  return [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((m) => (sum += +m[1]))
}

/** 그림의 크기와 제작자를 받아 둔 폴더에서 읽는다. */
async function wildLine([name, folder]) {
  const xml = await readFile(at(`sprites/${folder}/AnimData.xml`), 'utf8')
  const size = (block, tag) => Number(block.match(new RegExp(`<${tag}>(\\d+)<`))[1])
  const anims = Object.fromEntries(ANIMS.map((anim) => {
    const find = (name) => xml.match(/<Anim>[\s\S]*?<\/Anim>/g).find((b) => b.includes(`<Name>${name}</Name>`))
    // 복사본은 그림 파일이 따로 없다.
    const from = find(anim).match(/<CopyOf>(\w+)</)?.[1] ?? anim
    const block = find(from)
    return [anim, { file: `${from}-Anim.png`, w: size(block, 'FrameWidth'), h: size(block, 'FrameHeight'), frames: ends(xml, anim).length }]
  }))
  return { names: [name], mons: [{ name, folder, anims, by: await drawnBy(`${folder}/credits.txt`, ANIMS) }] }
}

/** 브라우저 안에서 돈다. 방향마다 한 줄로 늘어놓고 빈 테두리를 잘라, 키 큰 줄부터 빈 곳에 채운다. */
async function pack(anims) {
  const PAD = 1
  const list = await Promise.all(
    anims.map(async (a) => {
      const img = await createImageBitmap(await (await fetch(a.src)).blob())
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      ctx.drawImage(img, 0, 0)
      const read = () => ctx.getImageData(0, 0, img.width, img.height).data
      if (!a.still) return { ...a, img, data: read() }
      const [data, { w, h }] = [read(), a]
      ctx.clearRect(0, 0, img.width, img.height)
      for (let row = 0; row < 5; row++) {
        const first = box({ data, img, w, h }, row, 0, 1)
        for (let f = 0; f < a.frames; f++) {
          const b = box({ data, img, w, h }, row, f, f + 1)
          if (b.w <= 0) continue
          const dx = Math.round(first.x + first.w / 2 - b.x - b.w / 2)
          const dy = first.y + first.h - b.y - b.h
          // 칸을 넘으면 옆 장에 번지므로 칸 안에서만 옮긴다.
          const [x, y] = [Math.min(w - b.w, Math.max(0, b.x + dx)), Math.min(h - b.h, Math.max(0, b.y + dy))]
          ctx.drawImage(img, f * w + b.x, row * h + b.y, b.w, b.h, f * w + x, row * h + y, b.w, b.h)
        }
      }
      return { ...a, img: ctx.canvas, data: read() }
    }),
  )
  function box({ data, img, w, h }, row, from, to) {
    let [x0, y0, x1, y1] = [w, h, 0, 0]
    for (let y = 0; y < h; y++)
      for (let x = from * w; x < to * w; x++)
        if (data[((row * h + y) * img.width + x) * 4 + 3]) {
          x0 = Math.min(x0, x % w); x1 = Math.max(x1, (x % w) + 1)
          y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1)
        }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }
  // 앞을 보고 선 첫 장의 발끝을 땅으로 삼는다. 칸의 가운데는 모든 동작에서 같은 자리다.
  const stand = box(list[0], 0, 0, 1)
  const ground = stand.y + stand.h - list[0].h / 2
  const strips = list.flatMap((a) => [0, 1, 2, 3, 4].map((row) => ({ a, row, b: box(a, row, 0, a.frames) })))
  const long = ({ a, b }) => a.frames * (b.w + PAD)
  const width = Math.max(...strips.map(long))
  const shelves = []
  let height = 0
  for (const s of [...strips].sort((p, q) => q.b.h - p.b.h)) {
    let shelf = shelves.find((f) => f.used + long(s) <= width)
    if (!shelf) {
      shelves.push((shelf = { y: height, used: 0 }))
      height += s.b.h + PAD
    }
    s.at = [shelf.used, shelf.y]
    shelf.used += long(s)
  }
  const out = new OffscreenCanvas(width, height)
  const ctx = out.getContext('2d')
  const mid = [0, 1, 2, 3, 4].map((row) => box(list[0], row, 0, 1)).map((b) => b.x + b.w / 2 - list[0].w / 2)
  const meta = { size: [width, height], tall: stand.h, mid }
  for (const a of list) meta[a.name.toLowerCase()] = { ends: a.ends, rows: [] }
  for (const { a, row, b, at } of strips) {
    for (let f = 0; f < a.frames; f++)
      ctx.drawImage(a.img, f * a.w + b.x, row * a.h + b.y, b.w, b.h, at[0] + f * (b.w + PAD), at[1], b.w, b.h)
    // [그림판 x, y, 너비, 높이, 몸 가운데에서 왼쪽 끝까지, 땅에서 위쪽 끝까지]
    meta[a.name.toLowerCase()].rows.push([...at, b.w, b.h, b.x - a.w / 2, ground + a.h / 2 - b.y])
  }
  const bytes = new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer())
  return { meta, png: btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join('')) }
}

/** 얼굴 초상화를 40px 칸에 폴더 이름 순서로 늘어놓는다. 칸의 자리는 src/board/sheets.ts 의 faceAt 이 센다. */
async function packFaces({ list, cols, side }) {
  const out = new OffscreenCanvas(cols * side, Math.ceil(list.length / cols) * side)
  const ctx = out.getContext('2d')
  for (const [i, src] of list.entries()) {
    const img = await createImageBitmap(await (await fetch(src)).blob())
    if (img.width !== side || img.height !== side) throw new Error(`초상화 ${i}: ${img.width}×${img.height}`)
    ctx.drawImage(img, (i % cols) * side, Math.floor(i / cols) * side)
  }
  const bytes = new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer())
  return btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(''))
}

/** 이자 받침대에 올리는 나옹 금 조각상. 정면으로 선 첫 장의 색만 금빛으로 바꾼다. 이마의 금화가 가장 밝다. */
async function statue(src) {
  const GOLD = {
    '0,0,0': '6b3d08', '119,63,0': 'a5650f', '167,95,31': 'c98412', '183,135,39': 'e09c18', '215,191,103': 'f7bd2a', '255,247,159': 'ffdc4a', '255,255,255': 'fff3b0',
    '255,247,0': 'fffde8', '223,183,0': 'fff0a0', '231,63,103': 'cf8a1a', '255,143,175': 'e8a820', '255,151,71': 'f7c038', '223,119,31': 'cf8a1a',
  }
  const out = new OffscreenCanvas(20, 20)
  const ctx = out.getContext('2d')
  ctx.drawImage(await createImageBitmap(await (await fetch(src)).blob()), -6, -1)
  const image = ctx.getImageData(0, 0, 20, 20)
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3]) continue
    const gold = GOLD[image.data.slice(i, i + 3).join()]
    if (!gold) throw new Error('나옹 그림의 색이 바뀌었다')
    image.data.set([0, 2, 4].map((n) => parseInt(gold.slice(n, n + 2), 16)), i)
  }
  ctx.putImageData(image, 0, 0)
  const bytes = new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer())
  return btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(''))
}

/** 시즌 패스의 금 조각상. 정면으로 선 첫 장의 밝기를 금빛 여섯 단계로 바꿔, 28px 칸의 아래 가운데에 세운다. */
async function gilded({ src, w, h }) {
  const RAMP = ['6b3d08', 'a5650f', 'c98412', 'f0ac20', 'ffdc4a', 'fff3b0'].map((c) => [0, 2, 4].map((n) => parseInt(c.slice(n, n + 2), 16)))
  const SIDE = 28
  const ctx = new OffscreenCanvas(w, h).getContext('2d')
  ctx.drawImage(await createImageBitmap(await (await fetch(src)).blob()), 0, 0)
  const image = ctx.getImageData(0, 0, w, h)
  const lit = (i) => image.data[i] * 0.3 + image.data[i + 1] * 0.59 + image.data[i + 2] * 0.11
  const solid = []
  for (let i = 0; i < image.data.length; i += 4) if (image.data[i + 3]) solid.push(i)
  const xs = solid.map((i) => (i / 4) % w)
  const ys = solid.map((i) => Math.floor(i / 4 / w))
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  if (right - left >= SIDE || bottom - top >= SIDE) throw new Error('조각상이 칸보다 크다')
  const tones = solid.map(lit)
  const [dark, bright] = [Math.min(...tones), Math.max(...tones)]
  solid.forEach((i, n) => image.data.set(RAMP[Math.min(5, Math.floor(((tones[n] - dark) / (bright - dark)) * 6))], i))
  ctx.putImageData(image, 0, 0)
  const out = new OffscreenCanvas(SIDE, SIDE)
  out.getContext('2d').drawImage(ctx.canvas, Math.floor((SIDE - (right - left + 1)) / 2) - left, SIDE - 1 - bottom)
  const bytes = new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer())
  return btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(''))
}
// 패스에서 주거나 패스 상점에서 파는 조각상. src/data/shop.ts 의 statue 와 맞춘다.
const STATUES = { 'sylveon-1': '0133', 'raichu-2': '0025', 'dragonite-1': '0147', 'lucario-2': '0448', 'mimikyu-1': '0778' }

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
/** 네 가지 움직임을 한 장으로 묶어 into 에 적고, 장면의 자리를 돌려준다. */
async function sheet(mon, id, into) {
  const dir = `sprites/${mon.folder}/`
  const xml = await readFile(at(`${dir}AnimData.xml`), 'utf8')
  const anims = await Promise.all(
    ANIMS.map(async (name) => {
      const { file, w, h, frames } = mon.anims[name]
      const still = name === 'Attack' && far.has(id)
      const e = ends(xml, name)
      if (e.length !== frames) throw new Error(`${mon.name} ${name}: 그림 ${frames}장, 시간 ${e.length}개`)
      return { name, w, h, frames, still, ends: e, src: `data:image/png;base64,${await readFile(at(dir + file), 'base64')}` }
    }),
  )
  const { meta, png } = await page.evaluate(pack, anims)
  await mkdir(at(into), { recursive: true })
  await writeFile(at(`${into}${id}.png`), Buffer.from(png, 'base64'))
  return meta
}
const mons = lines.flatMap((l) => l.mons)
const [sheets, shinies] = [{}, {}]
for (const mon of mons) {
  const id = mon.folder.replace('/', '-')
  sheets[id] = await sheet(mon, id, '../../src/assets/sprites/')
  const folder = `${mon.folder}/shiny`
  if (!(await access(at(`sprites/${folder}`)).then(() => true, () => false))) continue
  const shiny = (await wildLine([mon.name, folder])).mons[0]
  shinies[id] = await sheet(shiny, id, '../../src/assets/shiny/')
  await copyFile(at(`sprites/${folder}/portrait.png`), at(`../../src/assets/shiny/${id}-face.png`))
  mon.shinyBy = [...shiny.by, ...(await drawnBy(`${folder}/portrait-credits.txt`, ['Normal']))]
}
const folders = Object.fromEntries(mons.map((m) => [m.folder.replace('/', '-'), m.folder]))
const faces = await Promise.all(Object.keys(folders).sort().map(async (id) => `data:image/png;base64,${await readFile(at(`sprites/${folders[id]}/portrait.png`), 'base64')}`))
await writeFile(at('../../src/assets/sprites/faces.png'), Buffer.from(await page.evaluate(packFaces, { list: faces, cols: 12, side: 40 }), 'base64'))
await writeFile(at('../../src/assets/sprites/statue.png'), Buffer.from(await page.evaluate(statue, `data:image/png;base64,${await readFile(at('sprites/0052/Idle-Anim.png'), 'base64')}`), 'base64'))
await mkdir(at('../../src/assets/statues/'), { recursive: true })
for (const [key, folder] of Object.entries(STATUES)) {
  const { file, w, h } = mons.find((m) => m.folder === folder).anims.Idle
  const src = `data:image/png;base64,${await readFile(at(`sprites/${folder}/${file}`), 'base64')}`
  await writeFile(at(`../../src/assets/statues/${key}.png`), Buffer.from(await page.evaluate(gilded, { src, w, h }), 'base64'))
}
for (const m of mons) m.by = [...m.by, ...(await drawnBy(`${m.folder}/portrait-credits.txt`, ['Normal'])), ...(m.shinyBy ?? [])]
await browser.close()
// 게임 안 제작자 화면에 쓰는 자료
const names = [...new Set(lines.map((l) => l.names.at(-1)))]
if (names.length !== lines.length) throw new Error('이름이 겹치는 계열이 있다')
await writeFile(
  at('../../src/data/credits.json'),
  `{\n${lines.map((l) => `"${l.names.at(-1)}": ${JSON.stringify([...new Map(l.mons.flatMap((m) => m.by).map((c) => [c.join(), c])).values()])}`).join(',\n')}\n}\n`,
)
for (const [name, all] of Object.entries({ sheets, shinySheets: shinies }))
  await writeFile(at(`../../src/board/${name}.json`), `{\n${Object.entries(all).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
console.log(`${Object.keys(sheets).length}마리, 이로치 ${Object.keys(shinies).length}마리`)
