import { expect, it } from 'vitest'
import { MAPS } from './maps'

it.each(Object.entries(MAPS))('%s: 세워 둔 것이 유닛과 대기석을 가리지 않는다', (_, map) => {
  const spots = map.props.flatMap((p) => p.at)
  expect(spots.length).toBeGreaterThan(0)
  expect(spots.filter((p) => Math.abs(p.x) < 7 && p.z > -7 && p.z < 9)).toEqual([])
})
