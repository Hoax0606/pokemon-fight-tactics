// 화면 없이 뽑기. 실행: node tools/roster/pick.mjs [번호]
// 목록(lines.json)은 PokeAPI 와 PMDCollab 자료로 만들었다 (2026-12-24).
import { readFileSync } from 'node:fs'
import { KO, MUST, NEED, count, draw, short } from './draw.mjs'

const no = Number(process.argv[2] ?? Math.floor(Math.random() * 1e6))
if (!Number.isInteger(no)) throw new Error('번호는 정수로 적어 주세요.')
const lines = JSON.parse(readFileSync(new URL('./lines.json', import.meta.url)))
const must = MUST.map((n) => lines.find((l) => l.names.includes(n)))
const team = draw(lines, must, no), n = count(team)
const label = (l) => l.names.join('→') + (must.includes(l) ? ' ★' : '') + (l.legend ? ' [전설]' : '') + (l.original ? ' (원작 그림)' : '')
console.log(`번호 ${no} · ${team.length}계열 · 모자란 칸 ${short(team)}\n원작 그림 ${team.filter((l) => l.original).length} · 팬 그림 ${team.filter((l) => !l.original).length} · 전설 ${team.filter((l) => l.legend).length}\n`)
for (const t of Object.keys(KO)) console.log(`${KO[t]} ${n[t]}/${NEED[t]}: ${team.filter((l) => l.types.includes(t)).map((l) => l.names.at(-1)).join(', ')}`)
console.log('\n전체 목록')
for (const l of team) console.log(`- ${label(l)}: ${l.types.map((t) => KO[t]).join('/')}`)
