import { existsSync, statSync } from 'node:fs'
import { expect, test } from 'vitest'
import { UNITS, WILDS, unitDef } from '../data/units'
import { sizeOf } from './player'
import { GOODS, monOf } from '../data/shop'
import { STATUE_URLS, barTop, dirOf, faceAt, formOf, frameAt, sheetOf, shinyUrls, unitSize } from './sheets'

const STARS = [1, 2, 3] as const

test('모든 유닛의 별마다 그림 파일이 있고 25MiB보다 작다', () => {
  for (const u of [...UNITS, ...WILDS])
    for (const star of STARS) {
      const file = `src/assets/sprites/${u.dex[star - 1]}.png`
      expect(existsSync(file), `${u.names[star - 1]}: node tools/roster/sheets.mjs 를 실행하세요`).toBe(true)
      expect(statSync(file).size).toBeLessThan(25 * 1024 * 1024)
    }
})

test('이자 받침대에 올릴 나옹 조각상 그림이 있다', () => {
  expect(existsSync('src/assets/sprites/statue.png'), 'node tools/roster/sheets.mjs 를 실행하세요').toBe(true)
})

test('모든 동작의 모든 장이 그림판 안에 있다', () => {
  for (const u of [...UNITS, ...WILDS])
    for (const star of STARS) {
      const s = sheetOf(u.id, star)
      for (const anim of ['idle', 'walk', 'attack', 'hurt', 'faint'] as const)
        for (let dir = 0; dir < 8; dir++)
          for (const t of [0, 0.1, 0.3, 5]) {
            const f = frameAt(s, anim, dir, t)
            expect(f.w * f.h, u.id).toBeGreaterThan(0)
            expect(f.x >= 0 && f.y >= 0 && f.x + f.w <= s.size[0] && f.y + f.h <= s.size[1], `${u.id} ${anim} ${dir}`).toBe(true)
          }
    }
})

test('방향은 앞에서 시작해 오른쪽으로 돈다', () => {
  expect([[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([x, z]) => dirOf(x, z))).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
})

test('왼쪽은 오른쪽 그림을 뒤집는다', () => {
  const s = sheetOf('charizard', 3)
  const [right, left] = [frameAt(s, 'idle', 2, 0), frameAt(s, 'idle', 6, 0)]
  expect([right.flip, left.flip]).toEqual([false, true])
  expect([left.x, left.y, left.w]).toEqual([right.x, right.y, right.w])
  expect(left.left).toBe(-(right.left + right.w))
})

test('원거리는 제자리에서 쏜다', () => {
  // 공격 그림의 폭이 서 있는 폭보다 한참 넓으면 앞으로 뛰어나갔다는 뜻이다.
  for (const u of UNITS.filter((u) => u.stats.range > 1))
    for (const star of STARS) {
      const { attack, idle } = sheetOf(u.id, star)
      const drift = attack.rows[2][4] + attack.rows[2][2] / 2 - (idle.rows[2][4] + idle.rows[2][2] / 2)
      expect(Math.abs(drift), u.names[star - 1]).toBeLessThan(Math.max(8, idle.rows[2][2] / 4))
    }
})

test('대기는 되풀이되고, 공격은 정해진 시간에 한 번 끝난다', () => {
  const s = sheetOf('charizard', 3)
  const loop = s.idle.ends.at(-1)! / 60
  expect(frameAt(s, 'idle', 0, loop + 0.001)).toEqual(frameAt(s, 'idle', 0, 0.001))
  const [x, , w] = s.attack.rows[0]
  expect(frameAt(s, 'attack', 0, 0).x).toBe(x)
  expect(frameAt(s, 'attack', 0, 9).x).toBe(x + (s.attack.ends.length - 1) * (w + 1))
})

test('포켓몬은 알아볼 만큼 크고 한 칸을 넘지 않는다', () => {
  for (const u of [...UNITS, ...WILDS])
    for (const star of STARS) {
      const s = sheetOf(u.id, star)
      const height = s.tall * unitSize(s, sizeOf(u, star))
      expect(height, u.id).toBeGreaterThanOrEqual(0.63)
      expect(height, u.id).toBeLessThanOrEqual(1.2)
    }
})

test('체력바를 맞출 그림 한가운데가 방향마다 있고, 서 있는 그림 폭 안에 있다', () => {
  for (const def of [...UNITS, ...WILDS])
    for (const star of [1, 2, 3] as const) {
      const { mid, idle } = sheetOf(def.id, star)
      expect(mid).toHaveLength(5)
      mid.forEach((x, dir) => {
        const [, , w, , left] = idle.rows[dir]
        expect(x).toBeGreaterThan(left)
        expect(x).toBeLessThan(left + w)
      })
    }
})

test('체력바는 보고 있는 방향의 그림 바로 위에 온다', () => {
  // 파치리스는 앞에서만 꼬리가 높이 올라온다.
  const s = sheetOf('pachirisu', 1)
  expect(barTop(s, 0) - barTop(s, 4)).toBe(10)
  expect(barTop(s, 5)).toBe(barTop(s, 3))
  for (const def of [...UNITS, ...WILDS])
    for (const star of STARS) {
      const sheet = sheetOf(def.id, star)
      for (let dir = 0; dir < 8; dir++) {
        const gap = barTop(sheet, dir) - sheet.idle.rows[dir > 4 ? 8 - dir : dir][5]
        expect(gap, def.id).toBeLessThanOrEqual(3)
        // 막대는 이 자리보다 조금 위에 그려져 -4 까지는 거의 닿지 않는다.
        expect(gap, def.id).toBeGreaterThanOrEqual(-4)
        if (def.id === 'pachirisu' || def.id === 'fearow') expect(gap, def.id).toBe(-2)
      }
    }
})

test('파는 이로치와 패스에서 주는 이로치는 모든 단계의 그림이 있고, 없는 것은 원래 색이다', () => {
  const sold = GOODS.filter((g) => g.kind === 'shiny').map((g) => g.id.slice(6))
  expect(sold).toHaveLength(16)
  for (const id of sold)
    for (const star of [1, 2, 3] as const) {
      const [plain, shiny] = [formOf(id, star), formOf(id, star, true)]
      expect(plain.sheet, id).toBe(sheetOf(id, star))
      expect(shiny.url, `${id} ${star}`).toBeTruthy()
      expect(shiny.url, `${id} ${star}`).not.toBe(plain.url)
      // 키가 다르면 체력바의 자리와 크기가 달라진다.
      expect(shiny.sheet.tall, `${id} ${star}`).toBe(plain.sheet.tall)
    }
  expect(formOf('pachirisu', 1, true)).toEqual(formOf('pachirisu', 1))
  expect(shinyUrls(['palkia', 'charizard', 'later', '__proto__'])).toHaveLength(4)
})

test('조각상과 프로필 아이콘마다 그림이 있다', () => {
  for (const { id, kind } of GOODS) {
    const key = id.slice(kind.length + 1)
    if (kind === 'statue') expect(STATUE_URLS[key], id).toBeTruthy()
    if (kind !== 'face') continue
    const { defId, star } = monOf(key)
    expect(faceAt(unitDef(defId).dex[star - 1])[0], id).toBeGreaterThanOrEqual(0)
  }
})
