import type { BattleEvent, Cause, HpKind, ItemId, Side, Star } from './types'

export interface LogUnit {
  id: number
  side: Side
  defId: string
  star: Star
  clone: boolean
  items: ItemId[]
  hp: number
  maxHp: number
  shield: number
  mana: number
  alive: boolean
  kills: number
}

/** 같은 유닛이 같은 대상에게 같은 원인으로 준 것을 더한 줄 */
interface Entry {
  from: number | null
  to: number
  cause: Cause
  kind: HpKind
  amount: number
  count: number
}

export type Tab = 'dealt' | 'taken' | 'healed'
const heals = (kind: HpKind) => kind === 'heal' || kind === 'shield'

/** 재생되는 전투 사건을 하나씩 받아 누가 누구에게 무엇을 얼마나 했는지 모은다. */
export class BattleLog {
  readonly units = new Map<number, LogUnit>()
  readonly entries = new Map<string, Entry>()
  /** 바뀔 때마다 커진다. 화면은 이 값을 보고 다시 그린다. */
  version = 0
  private readonly lastHit = new Map<number, number | null>()

  add(e: BattleEvent): void {
    this.version++
    if (e.k === 'spawn') {
      const { id, side, defId, star, clone, items, hp } = e
      this.units.set(id, { id, side, defId, star, clone, items, hp, maxHp: hp, shield: 0, mana: 0, alive: true, kills: 0 })
      return
    }
    if (!('id' in e)) return
    const u = this.units.get(e.id)
    if (!u) return
    if (e.k === 'mana') u.mana = e.mana
    else if (e.k === 'revive') {
      ;[u.hp, u.shield] = [e.hp, 0]
      this.lastHit.delete(e.id)
    } else if (e.k === 'death') {
      ;[u.hp, u.alive] = [0, false]
      const killer = this.units.get(this.lastHit.get(e.id) ?? -1)
      if (killer && killer.side !== u.side) killer.kills++
    } else if (e.k === 'hp') {
      ;[u.hp, u.shield] = [e.hp, e.shield]
      if (!e.by) return
      const { from, cause, kind, amount } = e.by
      if (!heals(kind)) this.lastHit.set(e.id, from)
      const key = `${from}/${e.id}/${cause}/${kind}`
      const old = this.entries.get(key)
      if (old) {
        old.amount += amount
        old.count++
      } else this.entries.set(key, { from, to: e.id, cause, kind, amount, count: 1 })
    }
  }
}

/** 이 탭에서 side 쪽 줄에 들어가는 기록과, 그 줄의 주인 */
function* pick(log: BattleLog, side: Side, tab: Tab): Generator<{ owner: number | null; other: number | null; e: Entry }> {
  for (const e of log.entries.values()) {
    const to = log.units.get(e.to)!.side
    const from = e.from === null ? null : log.units.get(e.from)!.side
    if (tab === 'healed') {
      if (heals(e.kind) && to === side) yield { owner: e.from, other: e.to, e }
    } else if (heals(e.kind)) continue
    else if (tab === 'taken') {
      if (to === side) yield { owner: e.to, other: e.from, e }
    } else if (to !== side && from !== to) yield { owner: e.from, other: e.to, e }
  }
}

export interface MeterRow {
  /** null이면 주인이 없는 시너지 효과 */
  id: number | null
  total: number
  parts: Partial<Record<HpKind, number>>
  kills: number
}

/** 많은 순서로 늘어놓은 줄. 아무것도 하지 않은 유닛도 들어간다. */
export function meter(log: BattleLog, side: Side, tab: Tab): MeterRow[] {
  const rows = new Map<number | null, MeterRow>()
  for (const u of log.units.values()) if (u.side === side) rows.set(u.id, { id: u.id, total: 0, parts: {}, kills: u.kills })
  for (const { owner, e } of pick(log, side, tab)) {
    let row = rows.get(owner)
    if (!row) rows.set(owner, (row = { id: owner, total: 0, parts: {}, kills: 0 }))
    row.total += e.amount
    row.parts[e.kind] = (row.parts[e.kind] ?? 0) + e.amount
  }
  return [...rows.values()].sort((a, b) => b.total - a.total)
}

export interface CauseLine {
  /** 이 원인을 일으킨 유닛. 기술 이름을 찾는 데 쓴다. */
  from: number | null
  cause: Cause
  kind: HpKind
  amount: number
  count: number
}
export interface Detail {
  causes: CauseLine[]
  others: { id: number | null; amount: number; causes: CauseLine[] }[]
}

function sumCauses(list: Entry[]): CauseLine[] {
  const sum = new Map<string, CauseLine>()
  for (const { from, cause, kind, amount, count } of list) {
    // 기술은 쓴 유닛마다 이름이 다르므로 나눈다.
    const key = `${cause}/${kind}/${cause === 'skill' ? from : ''}`
    const old = sum.get(key)
    if (old) {
      old.amount += amount
      old.count += count
    } else sum.set(key, { from, cause, kind, amount, count })
  }
  return [...sum.values()].sort((a, b) => b.amount - a.amount)
}

/** 한 줄의 내역: 무엇으로, 그리고 누구에게(받은 피해면 누가) */
export function detail(log: BattleLog, side: Side, tab: Tab, id: number | null): Detail {
  const mine = [...pick(log, side, tab)].filter((p) => p.owner === id)
  const others = [...new Set(mine.map((p) => p.other))].map((other) => {
    const list = mine.filter((p) => p.other === other).map((p) => p.e)
    return { id: other, amount: list.reduce((s, e) => s + e.amount, 0), causes: sumCauses(list) }
  })
  return { causes: sumCauses(mine.map((p) => p.e)), others: others.sort((a, b) => b.amount - a.amount) }
}
