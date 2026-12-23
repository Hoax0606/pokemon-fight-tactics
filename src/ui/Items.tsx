import { VITAMINS, VITAMIN_STATS, itemName } from '../data/items'
import { isVitamin, itemStats } from '../game/items'
import type { ItemId, VitaminId } from '../game/types'

const STAT: Record<VitaminId, string> = {
  hp: '체력', atk: '공격', def: '방어', spAtk: '특공', spDef: '특방', atkSpeed: '공속', mana: '기력',
}

export function itemText(item: ItemId): string {
  const sum = itemStats([item])
  return VITAMINS.filter((v) => sum[v])
    .map((v) => `${STAT[v]} +${v === 'atkSpeed' ? `${Math.round(sum[v] * 100)}%` : sum[v]}`)
    .join(', ')
}

/** 재료의 능력치 이름을 짧게 보여 준다. */
export function ItemTile({ item }: { item: ItemId }) {
  return (
    <span className="item" data-made={!isVitamin(item)}>
      {(item.split('+') as VitaminId[]).map((v, i) => (
        <span key={i}>{STAT[v]}</span>
      ))}
    </span>
  )
}

interface Props {
  items: ItemId[]
  picked: number | null
  onPick: (index: number | null) => void
  onCombine: (a: number, b: number) => void
}

export function Items({ items, picked, onPick, onCombine }: Props) {
  const held = picked === null ? null : items[picked]
  const click = (i: number) => {
    if (picked === i) onPick(null)
    else if (held && isVitamin(held) && isVitamin(items[i])) onCombine(picked!, i)
    else onPick(i)
  }
  return (
    <section className="panel items" aria-label="아이템 보관함">
      <h2>아이템</h2>
      <ul>
        {items.map((item, i) => (
          <li key={i}>
            <button
              aria-pressed={picked === i}
              aria-label={`${itemName(item)}, ${itemText(item)}`}
              title={`${itemName(item)}\n${itemText(item)}`}
              onClick={() => click(i)}
            >
              <ItemTile item={item} />
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">
        {held
          ? `${itemName(held)}: ${itemText(held)}. 줄 유닛을 누르세요.${isVitamin(held) ? ' 다른 영양제를 누르면 합쳐집니다.' : ''}`
          : items.length
            ? '아이템을 누른 다음 유닛을 누르면 장착합니다.'
            : `야생 라운드에서 이기면 영양제가 나올 수 있습니다. (예: ${itemName('hp')}, 체력 +${VITAMIN_STATS.hp})`}
      </p>
    </section>
  )
}
