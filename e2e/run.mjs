// 빌드한 게임을 띄우고 검사를 동시에 돌린다.
// npm run e2e               조작, 회귀, 화면 사진
// npm run e2e -- full       한 판을 끝까지 자동으로 (약 5분)
// npm run e2e -- perf       성능 측정 (창은 뜨지 않는다. 다른 검사와 함께 돌리지 않는다)
import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = fileURLToPath(new URL('.', import.meta.url))
const dist = join(here, 'out/dist')
const jobs = process.argv.length > 2 ? process.argv.slice(2) : ['play', 'regress', 'feedback', 'look', 'login', 'a11y', 'rejoin', 'site', 'shop', 'pass']
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }

await mkdir(join(here, 'out'), { recursive: true })
// 시험용 단추가 있어야 기다리지 않고 전투를 시작한다. 배포용과 다른 것은 그 단추뿐이다 (src/dev/tools.ts).
await build({ mode: 'e2e', logLevel: 'error', build: { outDir: dist, emptyOutDir: true, chunkSizeWarningLimit: 2000 } })
const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname)
  const file = join(dist, path.endsWith('/') ? `${path}index.html` : path)
  const body = await readFile(file).catch(() => null)
  res.writeHead(body ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const env = { ...process.env, URL: `http://127.0.0.1:${server.address().port}/` }

const results = await Promise.all(
  jobs.map(
    (name) =>
      new Promise((done) => {
        let log = ''
        const child = spawn(process.execPath, [join(here, `${name}.mjs`)], { env })
        for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (log += d))
        child.on('close', (code) => {
          console.log(`\n== ${name} ${code ? '실패' : '통과'}\n${log.trim()}`)
          done(code)
        })
      }),
  ),
)
server.close()
process.exit(results.some(Boolean) ? 1 : 0)
