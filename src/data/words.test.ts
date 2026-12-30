import { expect, test } from 'vitest'
import { ITEMS, type MadeId } from './items'
import { SYNERGIES } from './synergies'
import { UNITS } from './units'
import { itemText } from '../game/itemText'
import { skillText } from '../game/skillText'

/** 같은 것을 다르게 부르던 말. 앞의 것 대신 뒤의 것을 쓴다. */
const USE: Record<string, string> = {
  계열: '마리', '\\d명': '마리', 특수공격: '특공', 특수방어: '특방', 공속: '공격 속도', 아군: '우리 편', '적 전체': '적 모두',
  중첩: '번 쌓임', 회피: '피함', 빙결: '얼어붙음', 속박: '기절', 마비: '기절', 무적: '피해를 받지 않음', '\\d종당': '하나마다', '주변 적': '옆의 적',
}

test('시너지, 아이템, 기술 설명은 같은 것을 같은 말로 부른다', () => {
  const all = [
    ...Object.values(SYNERGIES).flatMap((s) => s.text),
    ...(Object.keys(ITEMS) as MadeId[]).map(itemText),
    ...UNITS.map((u) => skillText({ uid: 1, defId: u.id, star: 1, items: [], pos: { zone: 'bench', slot: 0 } })),
  ]
  expect(all.filter((text) => new RegExp(Object.keys(USE).join('|')).test(text))).toEqual([])
})
