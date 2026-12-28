import { CONFIG } from '../data/config'
import { madeItem } from '../data/items'
import { unitDef } from '../data/units'
import { equip, isVitamin } from '../game/items'
import type { Rng } from '../game/rng'
import type { BoardPos, Command, ItemId, MatchState, Player, TypeId, Unit } from '../game/types'
import { freeSlot, samePos, upgradeTo } from '../game/units'
import type { Personality } from './personalities'

export interface PublicPlayer {
  id: number
  hp: number
  level: number
  board: Unit[]
  place: number | null
}

/** AI가 볼 수 있는 정보. 사람이 화면에서 볼 수 있는 것만 담는다. */
export interface AiView {
  me: Player
  others: PublicPlayer[]
  round: number
}

const onBoard = (u: Unit) => u.pos.zone === 'board'

export function viewOf(state: MatchState, id: number): AiView {
  return {
    me: state.players[id],
    others: state.players
      .filter((p) => p.id !== id)
      .map(({ id, hp, level, units, place }) => ({ id, hp, level, place, board: units.filter(onBoard) })),
    round: state.round,
  }
}

/** 체력이 이보다 낮으면 골드를 아끼지 않는다. */
const DANGER_HP = 30

/** 별을 올리는 AI 도 이 라운드부터는 레벨을 올린다. 계속 뽑기만 하면 레벨 5에 머문다. */
const REROLL_UNTIL = 10

/** 레벨을 서두르는 AI 가 경험치를 사고도 남겨 두는 골드 */
const FAST_KEEPS = 40

/** 가장 많이 모은 타입 2개. 같으면 좋아하는 타입이 앞선다. */
function mainTypes(me: Player, p: Personality): TypeId[] {
  const score = new Map<TypeId, number>(p.favorite.map((t, i) => [t, 0.9 - i * 0.1]))
  for (const id of new Set(me.units.map((u) => u.defId)))
    for (const t of unitDef(id).types) score.set(t, (score.get(t) ?? 0) + 1)
  return [...score].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => t)
}

/** 순서대로 늘어놓은 후보에서 고른다. 가끔 두 번째를 고르는 실수를 한다. */
const choose = <T>(ranked: T[], rng: Rng): T | undefined =>
  ranked.length > 1 && rng.float() < CONFIG.aiMistake ? ranked[1] : ranked[0]

function buy(me: Player, main: TypeId[], reserve: number, rng: Rng): Command | null {
  const room = freeSlot(me.units) !== null
  const weakest = Math.min(...me.units.filter(onBoard).map((u) => power(u, main)))
  const offers = me.shop.flatMap((id, slot) => {
    if (!id) return []
    const def = unitDef(id)
    const owned = me.units.filter((u) => u.defId === id)
    const merges = upgradeTo(owned, id) !== null
    if (def.cost > me.gold || (!room && !merges) || owned.some((u) => u.star === 3)) return []
    const short = me.units.length < me.level
    const fits = def.types.filter((t) => main.includes(t)).length
    // 타입이 안 맞아도 보드의 가장 약한 유닛보다 세면 바꿀 만하다.
    const better = strength(def.cost, 1) * (1 + 0.3 * fits) > weakest
    const score = (merges ? 100 : 0) + (owned.length ? 20 : 0) + fits * 10 + (short ? 5 : 0) + def.cost
    const wanted = merges || short || ((owned.length > 0 || fits > 0 || better) && me.gold - def.cost >= reserve)
    return wanted ? [{ slot, score }] : []
  })
  const pick = choose(offers.sort((a, b) => b.score - a.score), rng)
  return pick ? { t: 'buy', slot: pick.slot } : null
}

function spend(me: Player, p: Personality, reserve: number, round: number): Command | null {
  const levelReserve = p.style === 'fast' ? Math.min(reserve, FAST_KEEPS) : reserve
  const rerolling = p.style === 'reroll' && me.level >= 5 && me.level < 8 && reserve > 0 && round < REROLL_UNTIL
  if (me.level < CONFIG.maxLevel && !rerolling && me.gold - CONFIG.xpCost >= levelReserve) return { t: 'buyXp' }
  if (me.gold - CONFIG.rerollCost >= reserve && freeSlot(me.units) !== null) return { t: 'reroll' }
  return null
}

/** 1성 5코스트는 마릿수로 치는 것보다 이만큼 세다. 2성 2코스트와 2성 3코스트 사이다. */
const RARE = 1.6
const strength = (cost: number, star: number) => cost * CONFIG.starCopies[star - 1] * (cost === 5 && star === 1 ? RARE : 1)

const power = (u: Unit, main: TypeId[]) =>
  strength(unitDef(u.defId).cost, u.star) * (1 + 0.3 * unitDef(u.defId).types.filter((t) => main.includes(t)).length) +
  u.items.length

function sell(me: Player, main: TypeId[]): Command | null {
  if (freeSlot(me.units) !== null) return null
  const spare = me.units
    .filter((u) => !onBoard(u) && me.units.filter((o) => o.defId === u.defId && o.star === u.star).length === 1)
    .sort((a, b) => power(a, main) - power(b, main))
  return spare[0] ? { t: 'sell', uid: spare[0].uid } : null
}

/** 근접은 앞 두 줄, 원거리는 뒤 두 줄의 가운데부터 놓는다. */
function freeCell(units: Unit[], melee: boolean): BoardPos | undefined {
  const rows = melee ? [0, 1] : [3, 2]
  const cols = [3, 2, 4, 1, 5, 0, 6]
  return rows
    .flatMap((row) => cols.map((col): BoardPos => ({ zone: 'board', row, col })))
    .find((c) => !units.some((u) => samePos(u.pos, c)))
}

const isMelee = (u: Unit) => unitDef(u.defId).stats.range === 1

function arrange(me: Player, main: TypeId[]): Command | null {
  const strong = me.units.filter(onBoard).sort((a, b) => power(b, main) - power(a, main))
  // 같은 계열은 시너지에 한 번만 세므로, 보드에서 가장 센 한 마리 말고는 타입 점수 없이 낮게 본다.
  const worth = (u: Unit) => {
    const first = strong.find((o) => o.defId === u.defId)
    return first && first !== u ? power(u, []) * 0.7 : power(u, main)
  }
  const board = strong.toSorted((a, b) => worth(a) - worth(b))
  const [best] = me.units.filter((u) => !onBoard(u)).sort((a, b) => worth(b) - worth(a))
  if (best && board.length < me.level) {
    const to = freeCell(me.units, isMelee(best))
    if (to) return { t: 'move', uid: best.uid, to }
  }
  if (best && board[0] && worth(best) > worth(board[0])) return { t: 'move', uid: best.uid, to: board[0].pos }
  for (const u of board) {
    if (u.pos.zone !== 'board' || u.pos.row < 2 === isMelee(u)) continue
    const to = freeCell(me.units, isMelee(u))
    if (to) return { t: 'move', uid: u.uid, to }
  }
  return null
}

/** 이 유닛에게 얼마나 어울리는 아이템인지. 막는 도구는 방어형, 공격과 특공은 그 능력치를 쓰는 기술을 먼저 본다. */
export function suits(item: ItemId, defId: string): number {
  const { role, skill } = unitDef(defId)
  const guard = isVitamin(item) ? ['hp', 'def', 'spDef'].includes(item) : !!madeItem(item)?.guard
  const parts = item.split('+')
  const uses = (parts.includes('atk') && skill.steps.some((s) => s.physical)) || (parts.includes('spAtk') && skill.steps.some((s) => s.special))
  return (guard === (role === 'tank') ? 2 : 0) + (uses ? 1 : 0)
}

function giveItem(me: Player, main: TypeId[]): Command | null {
  const board = me.units.filter(onBoard).sort((a, b) => power(b, main) - power(a, main))
  for (const [item, id] of me.items.entries()) {
    // 재료가 합쳐지면 합쳐진 것으로 따진다. 똑같이 어울리면 센 유닛이 먼저다.
    const worth = (b: Unit) => suits(equip(b.items, id)!.find((i, n) => i !== b.items[n])!, b.defId)
    const [u] = board.filter((b) => equip(b.items, id)).sort((a, b) => worth(b) - worth(a))
    if (u) return { t: 'equip', item, uid: u.uid }
  }
  return null
}

/** 다음 명령 하나를 고른다. 할 일이 없으면 null. */
export function decide(view: AiView, p: Personality, rng: Rng): Command | null {
  const { me } = view
  const main = mainTypes(me, p)
  const reserve = me.hp <= DANGER_HP ? 0 : p.saveGold
  if (me.offer) return { t: 'pick', index: 0 }
  return (
    buy(me, main, Math.min(reserve, 10), rng) ??
    spend(me, p, reserve, view.round) ??
    arrange(me, main) ??
    sell(me, main) ??
    giveItem(me, main)
  )
}
