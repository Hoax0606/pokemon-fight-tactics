import { CONFIG } from '../../data/config'
import { ITEMS, type MadeId } from '../../data/items'
import { UNITS } from '../../data/units'
import { distance } from '../hex'
import { Rng } from '../rng'
import type { BattleEvent, BattleSetup, Hex, Star, Unit } from '../types'

/** 테스트용: 앞줄 왼쪽부터 놓은 팀 */
export function team(...defs: (string | [string, Star])[]): BattleSetup {
  return {
    units: defs.map((d, i): Unit => {
      const [defId, star] = typeof d === 'string' ? [d, 1 as Star] : d
      return { uid: i + 1, defId, star, items: [], pos: { zone: 'board', row: Math.floor(i / 7), col: i % 7 } }
    }),
  }
}

const MADE = Object.keys(ITEMS) as MadeId[]
/** 테스트용: 무작위 유닛을 무작위 칸에 놓은 팀 */
export function randomTeam(rng: Rng, size: number): BattleSetup {
  const cells = Array.from({ length: CONFIG.boardRows * CONFIG.boardCols }, (_, i) => i)
  return {
    units: Array.from({ length: size }, (_, i): Unit => {
      const [cell] = cells.splice(rng.int(cells.length), 1)
      return {
        uid: i + 1,
        defId: rng.pick(UNITS).id,
        star: (1 + rng.int(3)) as Star,
        items: rng.int(2) ? [rng.pick(MADE), rng.pick(MADE), 'mana'] : [],
        pos: { zone: 'board', row: Math.floor(cell / 7), col: cell % 7 },
      }
    }),
  }
}

/** 테스트용: 사건 목록을 따라가며 규칙 위반을 찾는다. 없으면 빈 배열. */
export function violations(events: BattleEvent[]): string[] {
  const bad: string[] = []
  const at = new Map<number, Hex>()
  let t = 0
  for (const e of events) {
    if (e.t < t) bad.push(`시간이 거꾸로 감: ${t} -> ${e.t}`)
    t = e.t
    if (e.k === 'spawn' || e.k === 'move') {
      const to = e.k === 'spawn' ? e.at : e.to
      for (const [id, h] of at)
        if (id !== e.id && distance(h, to) === 0) bad.push(`${t}: ${e.id}와 ${id}가 같은 칸`)
      if (to.r < 0 || to.r > 7 || to.c < 0 || to.c > 6) bad.push(`${t}: ${e.id}가 판 밖`)
      at.set(e.id, to)
    } else if (e.k === 'death') at.delete(e.id)
    // 희망사항처럼 미리 걸어 둔 기술은 쓴 유닛이 쓰러진 뒤에도 닿는다.
    else if ('id' in e && !at.has(e.id) && !(e.k === 'cast' && e.again)) bad.push(`${t}: 쓰러진 ${e.id}의 ${e.k}`)
    if (e.k === 'hp' && !(e.hp >= 0 && e.shield >= 0)) bad.push(`${t}: 잘못된 HP ${e.hp}/${e.shield}`)
  }
  if (events.at(-1)?.k !== 'end') bad.push('end로 끝나지 않음')
  return bad
}
