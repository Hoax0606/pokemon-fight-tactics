import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const FORBIDDEN =
  /Math\.(random|sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|pow|exp|log\w*|hypot|cbrt)\b|\*\*|\bDate\b|\bperformance\b|\b(window|document|localStorage)\b|from ['"](react|three|@react-three)/

const files = ['src/game', 'src/data', 'src/ai']
  .filter((d) => existsSync(d))
  .flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => join(d, f)))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

test('검사 규칙이 금지된 코드를 찾아낸다', () => {
  expect('const x = Math.random()').toMatch(FORBIDDEN)
  expect('const x = 2 ** 3').toMatch(FORBIDDEN)
  expect(stripComments('/** Date */ const x = 1 // Math.random')).not.toMatch(FORBIDDEN)
})

test('규칙 코드는 화면과 실행 환경에 의존하지 않는다', () => {
  expect(files).toContain(join('src/game', 'rng.ts'))
  for (const f of files) expect(stripComments(readFileSync(f, 'utf8')), f).not.toMatch(FORBIDDEN)
})
