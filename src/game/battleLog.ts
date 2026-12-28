import type { BattleEvent, HpKind, ItemId, ModStat, Side, Star, StartStats } from './types'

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
  /** 시너지와 전투 중에 바뀐 것까지 반영한 지금 능력치 */
  stats?: StartStats
  /** 시작할 때의 능력치. 싸우는 중에 받은 아이템은 더한다. */
  base?: StartStats
}

/** 지금 능력치가 바탕보다 올랐으면 1, 내렸으면 -1 */
export function shiftOf({ stats, base }: LogUnit, stat: ModStat): -1 | 0 | 1 {
  if (!stats || !base) return 0
  const [gap, slack] = [stats[stat] - base[stat], base[stat] * 0.02 + 0.001]
  return gap > slack ? 1 : gap < -slack ? -1 : 0
}

/** 아이템을 받은 뒤의 바탕. 엔진처럼 방어는 더한 만큼, 나머지는 곱한 만큼 옮긴다. */
function rebase(base: StartStats, was: StartStats, now: StartStats): StartStats {
  const out = { ...now }
  for (const k of ['def', 'spDef'] as const) out[k] = base[k] + now[k] - was[k]
  for (const k of ['atk', 'spAtk', 'atkSpeed'] as const) out[k] = was[k] ? (base[k] * now[k]) / was[k] : now[k]
  return out
}

export type Tab = 'dealt' | 'taken' | 'healed'

export interface MeterRow {
  /** null이면 주인이 없는 시너지 효과 */
  id: number | null
  total: number
  parts: Partial<Record<HpKind, number>>
}

/** 재생되는 전투 사건을 하나씩 받아 누가 얼마나 때리고 맞고 치유했는지 모은다. */
export class BattleLog {
  readonly units = new Map<number, LogUnit>()
  /** 바뀔 때마다 커진다. 화면은 이 값을 보고 다시 그린다. */
  version = 0
  /** 전투가 시작되고 지난 시간(초). 재생하는 쪽이 적는다. */
  time = 0
  private readonly rows = new Map<string, MeterRow>()

  add(e: BattleEvent): void {
    this.version++
    if (e.k === 'spawn') {
      const { id, side, defId, star, clone, items, hp, stats } = e
      this.units.set(id, { id, side, defId, star, clone, items, hp, maxHp: hp, shield: 0, mana: 0, alive: true, stats, base: stats })
      for (const tab of ['dealt', 'taken', 'healed'] as const) this.row(side, tab, id)
      return
    }
    if (!('id' in e)) return
    const u = this.units.get(e.id)
    if (!u) return
    if (e.k === 'mana') u.mana = e.mana
    else if (e.k === 'stats') u.stats = u.stats && { ...u.stats, ...e.now }
    else if (e.k === 'gear') {
      if (u.base && u.stats) u.base = rebase(u.base, u.stats, e.stats)
      ;[u.items, u.hp, u.maxHp, u.stats] = [e.items, e.hp, e.maxHp, e.stats]
    }
    else if (e.k === 'revive') [u.hp, u.shield] = [e.hp, 0]
    else if (e.k === 'death') [u.hp, u.alive] = [0, false]
    else if (e.k === 'hp') {
      ;[u.hp, u.shield] = [e.hp, e.shield]
      if (!e.by) return
      const { from, kind, amount } = e.by
      const add = (side: Side, tab: Tab, id: number | null) => {
        const row = this.row(side, tab, id)
        row.total += amount
        row.parts[kind] = (row.parts[kind] ?? 0) + amount
      }
      if (kind === 'heal' || kind === 'shield') return add(u.side, 'healed', from)
      add(u.side, 'taken', u.id)
      // 반동처럼 자기 편에게 준 피해는 준 피해로 세지 않는다.
      if (from === null || this.units.get(from)!.side !== u.side) add(u.side === 'a' ? 'b' : 'a', 'dealt', from)
    }
  }

  private row(side: Side, tab: Tab, id: number | null): MeterRow {
    const key = `${side}/${tab}/${id}`
    let row = this.rows.get(key)
    if (!row) this.rows.set(key, (row = { id, total: 0, parts: {} }))
    return row
  }

  /** 많은 순서로 늘어놓은 줄. 아무것도 하지 않은 유닛도 들어간다. */
  meter(side: Side, tab: Tab): MeterRow[] {
    return [...this.rows].filter(([key]) => key.startsWith(`${side}/${tab}/`)).map(([, row]) => row).sort((a, b) => b.total - a.total)
  }
}
