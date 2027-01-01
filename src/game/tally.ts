import { SYNERGIES } from '../data/synergies'
import { UNITS, unitDef } from '../data/units'
import { isVitamin } from './items'
import { countTypes, tierOf } from './synergy'
import type { Command, ItemId, Player, Star, Tally, TypeId, Unit } from './types'

export const newTally = (): Tally => ({
  orbs: 0, goldOrbs: 0, items: 0, xpBuys: 0, rerolls: 0, cost5: 0, star2: 0, star3: 0, star3c4: 0, star3c5: 0,
  streak: 0, spread: 0, board: 0, wonWith: [], fought: [], types: [], top: false, low: false,
})

const known = new Set(UNITS.map((u) => u.id))

/** 저장했던 것을 읽는다. 망가진 값은 0이나 빈 목록으로 본다. */
export function checkTally(raw: unknown): Tally {
  const r = (raw ?? {}) as Record<string, unknown>
  const list = (v: unknown, ok: (x: string) => boolean) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && ok(x)))] : [])
  const types = (v: unknown) => list(v, (x) => Object.hasOwn(SYNERGIES, x)) as TypeId[]
  const did = newTally()
  for (const k of Object.keys(did) as (keyof Tally)[]) {
    const v = r[k]
    if (typeof did[k] === 'number' && Number.isInteger(v) && (v as number) >= 0) Object.assign(did, { [k]: v })
  }
  return {
    ...did,
    wonWith: Array.isArray(r.wonWith) ? r.wonWith.map(types) : [],
    fought: list(r.fought, (x) => known.has(x)),
    types: types(r.types),
    top: r.top === true,
    low: r.low === true,
  }
}

type Bag = Pick<Player, 'units' | 'items'>

const made = (items: ItemId[]) => items.filter((i) => !isVitamin(i)).length
const madeIn = ({ units, items }: Bag) => made([...items, ...units.flatMap((u) => u.items)])

/** 합쳐져 새로 생긴 별과 완성품. given 은 완성된 채로 받은 아이템의 수다. 파는 것에는 쓰지 않는다. */
export function afterMerge(did: Tally, before: Bag, after: Bag, given = 0): Tally {
  const more = (star: Star, cost?: number) => {
    const count = ({ units }: Bag) => units.filter((u) => u.star === star && (!cost || unitDef(u.defId).cost === cost)).length
    return count(after) - count(before)
  }
  const star3 = more(3)
  return {
    ...did,
    items: did.items + madeIn(after) - madeIn(before) - given,
    // 3성 하나에는 2성 셋이 들어갔다.
    star2: did.star2 + more(2) + 3 * star3,
    star3: did.star3 + star3,
    star3c4: did.star3c4 + more(3, 4),
    star3c5: did.star3c5 + more(3, 5),
  }
}

/** 받아들여진 명령 하나를 센다. */
export function afterCommand(did: Tally, before: Player, after: Player, cmd: Command): Tally {
  switch (cmd.t) {
    case 'reroll':
      return { ...did, rerolls: did.rerolls + 1 }
    case 'buyXp':
      return { ...did, xpBuys: did.xpBuys + 1 }
    case 'buy': {
      const { cost } = unitDef(before.shop[cmd.slot]!)
      const bought = cost === 5 ? (before.gold - after.gold) / cost : 0
      return afterMerge({ ...did, cost5: did.cost5 + bought }, before, after)
    }
    case 'collect': {
      const orb = before.orbs!.find((o) => o.id === cmd.id)!
      const opened = orb.look === 'loose' ? did : { ...did, orbs: did.orbs + 1, goldOrbs: did.goldOrbs + Number(orb.look === 'gold') }
      return afterMerge(opened, before, after, made(orb.items))
    }
    case 'combine':
    case 'equip':
      return afterMerge(did, before, after)
    default:
      return did
  }
}

/** team 은 전투를 시작할 때의 팀, after 는 체력과 연승을 정산한 뒤 */
export function afterFight(did: Tally, team: Unit[], after: Pick<Player, 'hp' | 'streak'>, won: boolean, pvp: boolean): Tally {
  const ids = team.filter((u) => u.pos.zone === 'board').map((u) => u.defId)
  const tiers = (Object.entries(countTypes(team)) as [TypeId, number][])
    .map(([type, n]) => ({ type, tier: tierOf(type, n) }))
    .filter(({ tier }) => tier > 0)
  return {
    ...did,
    streak: Math.max(did.streak, after.streak),
    spread: Math.max(did.spread, tiers.length),
    board: Math.max(did.board, ids.length),
    wonWith: won && pvp ? [...did.wonWith, tiers.filter(({ tier }) => tier > 1).map(({ type }) => type)] : did.wonWith,
    fought: [...new Set([...did.fought, ...ids])],
    types: [...new Set([...did.types, ...tiers.map(({ type }) => type)])],
    top: did.top || tiers.some(({ type, tier }) => tier === SYNERGIES[type].tiers.length),
    low: did.low || (after.hp > 0 && after.hp <= 10),
  }
}
