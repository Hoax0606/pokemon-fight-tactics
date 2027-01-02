import { expect, it } from 'vitest'
import { GOODS, MAP_NAMES } from '../data/shop'
import { UNITS, unitDef } from '../data/units'
import { MAPS, mapOf } from './maps'

it.each(Object.entries(MAPS))('%s: 세워 둔 것이 유닛과 대기석을 가리지 않는다', (_, map) => {
  const spots = map.props.flatMap((p) => p.at)
  expect(spots.length).toBeGreaterThan(0)
  spots.push(...(map.mons ?? []))
  expect(spots.filter((p) => Math.abs(p.x) < 7 && p.z > -7 && p.z < 9)).toEqual([])
})

it('타입마다 맵이 하나씩 있고, 둘레의 포켓몬은 모두 그 타입이다', () => {
  const typed = Object.entries(MAPS).filter(([, m]) => m.type)
  expect(typed.map(([, m]) => m.type).sort()).toEqual([...new Set(UNITS.flatMap((u) => u.types))].sort())
  for (const [id, { type, mons }] of typed) {
    expect(mons!.length, id).toBeGreaterThan(4)
    expect(new Set(mons!.map((m) => m.defId)).size, id).toBe(mons!.length)
    for (const m of mons!) expect(unitDef(m.defId).types, `${id} ${m.defId}`).toContain(type)
  }
})

it.each(Object.entries(MAPS).filter(([, m]) => m.mons))('%s: 소품이 둘레의 포켓몬 앞을 막지 않는다', (_, { mons, props }) => {
  // 키 큰 풀은 발목만 가린다.
  const spots = props.filter((p) => p.at.length < 40).flatMap((p) => p.at)
  for (const m of mons!) expect(spots.filter((p) => Math.abs(p.x - m.x) < 1.3 && p.z > m.z && p.z < m.z + 2.6), m.defId).toEqual([])
})

it('파는 맵마다 그림이 있고, 모르는 맵은 1번 도로다', () => {
  expect(Object.keys(MAP_NAMES).sort()).toEqual(Object.keys(MAPS).sort())
  for (const id of ['moon', '', '__proto__', 'toString']) expect(mapOf(id)).toBe(MAPS.road)
  expect(mapOf('sea')).toBe(MAPS.sea)
  expect(GOODS.filter((g) => g.kind === 'map' && g.pay === 'dust').map((g) => g.id)).toEqual(Object.keys(MAP_NAMES).filter((id) => !['road', 'pallet'].includes(id)).map((id) => `map:${id}`))
  expect(Object.keys(MAP_NAMES)[0]).toBe('road')
  const shots = Object.keys(import.meta.glob('../assets/maps/*.webp')).map((f) => f.split('/').pop()!.slice(0, -5))
  expect(shots.sort()).toEqual(Object.keys(MAPS).sort())
})
