// 받아 둔 그림(sprites/)에서 게임이 쓰는 그림판을 만든다: node tools/roster/sheets.mjs
// 얼굴 초상화는 폴더마다 portrait.png 와 portrait-credits.txt 로 둔다 (SpriteCollab 의 portrait/<폴더>/Normal.png, credits.txt).
// 포켓몬마다 한 장. 왼쪽 방향은 게임에서 뒤집어 쓰므로 앞, 오른앞, 오른쪽, 오른뒤, 뒤 다섯 줄만 담는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const at = (path) => new URL(path, import.meta.url)
const anim = (name, w, h, frames) => [name, { file: `${name}-Anim.png`, w, h, frames }]
// 상점에 없고 야생으로만 나온다.
const RATTATA = {
  names: ['꼬렛'],
  mons: [{
    name: '꼬렛', folder: '0019', by: [['CHUNSOFT', 'Unspecified']],
    anims: Object.fromEntries([anim('Idle', 32, 32, 8), anim('Walk', 48, 40, 7), anim('Attack', 64, 72, 10), anim('Hurt', 56, 56, 2)]),
  }],
}
const lines = [...JSON.parse(await readFile(at('season1.json'), 'utf8')), RATTATA]
// 원거리 포켓몬은 공격할 때 앞으로 뛰어나가지 않게 그림을 제자리로 당긴다. 사거리를 바꾸면 다시 실행한다.
const units = await readFile(at('../../src/data/units.ts'), 'utf8')
const far = new Set([...units.matchAll(/'([^']+)', 'far'/g)].flatMap((m) => m[1].split(' ').map((form) => form.split(':')[1])))
const ANIMS = ['Idle', 'Walk', 'Attack', 'Hurt']

/** 장마다 끝나는 시각(1/60초). 다른 동작의 복사본이면 원래 동작의 것을 읽는다. */
function ends(xml, name) {
  const block = xml.match(/<Anim>[\s\S]*?<\/Anim>/g).find((b) => b.includes(`<Name>${name}</Name>`))
  const copy = block.match(/<CopyOf>(\w+)<\/CopyOf>/)
  if (copy) return ends(xml, copy[1])
  let sum = 0
  return [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((m) => (sum += +m[1]))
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
  const meta = { size: [width, height], tall: stand.h }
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
    '0,0,0': '4a2a0a', '119,63,0': '7a4610', '167,95,31': '9a5c12', '183,135,39': 'b87a1c', '215,191,103': 'd99a26', '255,247,159': 'f7c440', '255,255,255': 'ffe9a0',
    '255,247,0': 'fffbe0', '223,183,0': 'ffe88a', '231,63,103': 'a8641a', '255,143,175': 'c8841d', '255,151,71': 'e0a030', '223,119,31': 'a8641a',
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

/** 지금 초상화(Normal)를 그린 사람과 이용 조건 */
const people = new Map((await readFile(at('sprites/credit_names.txt'), 'utf8')).split('\n').map((l) => l.split('\t')).map(([name, id]) => [id, name]))
async function faceBy(folder) {
  const rows = (await readFile(at(`sprites/${folder}/portrait-credits.txt`), 'utf8')).split('\n').map((l) => l.split('\t'))
  return rows.filter(([, , state, , what]) => state === 'CUR' && what.split(',').includes('Normal')).map(([, id, , license]) => [people.get(id) || id.replace(/<@!?(\d+)>/, 'Discord $1'), license])
}

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
const sheets = {}
await mkdir(at('../../src/assets/sprites/'), { recursive: true })
for (const mon of lines.flatMap((l) => l.mons)) {
  const dir = `sprites/${mon.folder}/`
  const xml = await readFile(at(`${dir}AnimData.xml`), 'utf8')
  const anims = await Promise.all(
    ANIMS.map(async (name) => {
      const { file, w, h, frames } = mon.anims[name]
      const still = name === 'Attack' && far.has(mon.folder.replace('/', '-'))
      const e = ends(xml, name)
      if (e.length !== frames) throw new Error(`${mon.name} ${name}: 그림 ${frames}장, 시간 ${e.length}개`)
      return { name, w, h, frames, still, ends: e, src: `data:image/png;base64,${await readFile(at(dir + file), 'base64')}` }
    }),
  )
  const { meta, png } = await page.evaluate(pack, anims)
  const id = mon.folder.replace('/', '-')
  sheets[id] = meta
  await writeFile(at(`../../src/assets/sprites/${id}.png`), Buffer.from(png, 'base64'))
}
const mons = lines.flatMap((l) => l.mons)
const folders = Object.fromEntries(mons.map((m) => [m.folder.replace('/', '-'), m.folder]))
const faces = await Promise.all(Object.keys(folders).sort().map(async (id) => `data:image/png;base64,${await readFile(at(`sprites/${folders[id]}/portrait.png`), 'base64')}`))
await writeFile(at('../../src/assets/sprites/faces.png'), Buffer.from(await page.evaluate(packFaces, { list: faces, cols: 12, side: 40 }), 'base64'))
await writeFile(at('../../src/assets/sprites/statue.png'), Buffer.from(await page.evaluate(statue, `data:image/png;base64,${await readFile(at('sprites/0052/Idle-Anim.png'), 'base64')}`), 'base64'))
for (const m of mons) m.by = [...m.by, ...(await faceBy(m.folder))]
await browser.close()
// 게임 안 제작자 화면에 쓰는 자료
const names = [...new Set(lines.map((l) => l.names.at(-1)))]
if (names.length !== lines.length) throw new Error('이름이 겹치는 계열이 있다')
await writeFile(
  at('../../src/data/credits.json'),
  `{\n${lines.map((l) => `"${l.names.at(-1)}": ${JSON.stringify([...new Map(l.mons.flatMap((m) => m.by).map((c) => [c.join(), c])).values()])}`).join(',\n')}\n}\n`,
)
await writeFile(at('../../src/board/sheets.json'), `{\n${Object.entries(sheets).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
console.log(`${Object.keys(sheets).length}마리`)
