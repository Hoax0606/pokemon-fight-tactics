import { expect, test } from 'vitest'
import { UNITS } from '../data/units'
import { ALL, findUnits, routeOf } from './route'

test('주소가 화면을 정하고, 모르는 주소는 포켓몬 목록이다', () => {
  expect(routeOf('')).toEqual({ page: 'pokemon' })
  expect(routeOf('#/pokemon/charizard')).toEqual({ page: 'pokemon', id: 'charizard' })
  expect(routeOf('#/pokemon/pidgey')).toEqual({ page: 'pokemon' })
  expect(routeOf('#/synergy')).toEqual({ page: 'synergy' })
  expect(routeOf('#/synergy/fire')).toEqual({ page: 'synergy', id: 'fire' })
  expect(routeOf('#/synergy/constructor')).toEqual({ page: 'synergy' })
  expect(routeOf('#/items')).toEqual({ page: 'items' })
  expect(routeOf('#/credits')).toEqual({ page: 'credits' })
  expect(routeOf('#/%E0%A4%A')).toEqual({ page: 'pokemon' })
})

test('이름, 진화 전 이름, 기술 이름, 코스트, 타입으로 찾는다', () => {
  const ids = (look: Partial<typeof ALL>) => findUnits({ ...ALL, ...look }).map((u) => u.id)
  expect(ids({})).toHaveLength(UNITS.length)
  expect(ids({ find: ' 파이리 ' })).toEqual(['charizard'])
  expect(ids({ find: '공간절단' })).toEqual(['palkia'])
  expect(ids({ find: '폴리곤z' })).toEqual(['porygon-z'])
  expect(ids({ cost: 5, type: 'dragon' }).sort()).toEqual(['dragonite', 'palkia'])
  expect(ids({ find: '없는이름' })).toEqual([])
})
