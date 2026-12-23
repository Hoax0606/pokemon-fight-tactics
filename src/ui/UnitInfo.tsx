import { itemName } from '../data/items'
import { unitDef } from '../data/units'
import { itemStats } from '../game/items'
import type { Unit, UnitDef } from '../game/types'
import { sellPrice, starScale } from '../game/units'
import { ItemTile, itemText } from './Items'
import { Portrait, Stars, TypeChip } from './bits'

function skillText({ skill }: UnitDef, amount: number): string {
  const n = Math.round(amount)
  if (skill.kind === 'shield') return `자신에게 ${n} 보호막`
  if (skill.kind === 'heal') return `가장 다친 아군의 체력 ${n} 회복`
  return skill.radius ? `대상과 주변 ${skill.radius}칸의 적에게 특수 피해 ${n}` : `대상에게 특수 피해 ${n}`
}

export function UnitInfo({ unit, onSell }: { unit: Unit | null; onSell?: () => void }) {
  if (!unit)
    return (
      <section className="panel info" aria-label="유닛 정보">
        <h2>유닛 정보</h2>
        <p className="hint">유닛을 누르면 능력치와 기술이 보입니다. 끌어서 옮길 수 있습니다.</p>
      </section>
    )
  const def = unitDef(unit.defId)
  const item = itemStats(unit.items)
  const k = starScale(unit.star)
  const spAtk = def.stats.spAtk + item.spAtk
  const stats: [string, string | number][] = [
    ['체력', Math.round(def.stats.hp * k + item.hp)],
    ['공격', Math.round(def.stats.atk * k + item.atk)],
    ['방어', def.stats.def + item.def],
    ['특공', spAtk],
    ['특방', def.stats.spDef + item.spDef],
    ['공속', (def.stats.atkSpeed * (1 + item.atkSpeed)).toFixed(2)],
    ['사거리', def.stats.range],
    ['기력', `${Math.min(def.stats.manaMax, def.stats.manaStart + item.mana)}/${def.stats.manaMax}`],
  ]
  return (
    <section className="panel info" aria-label="유닛 정보">
      <header>
        <Portrait defId={unit.defId} star={unit.star} />
        <div>
          <h2>
            {def.names[unit.star - 1]} <Stars star={unit.star} />
          </h2>
          <p>
            {def.types.map((t) => (
              <TypeChip key={t} type={t} />
            ))}
          </p>
        </div>
      </header>
      <dl>
        {stats.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="skill">
        <b>기술</b> {skillText(def, def.skill.power * (spAtk / 100) * k)}
      </p>
      {unit.items.length > 0 && (
        <ul className="equipped" aria-label="장착한 아이템">
          {unit.items.map((i, n) => (
            <li key={n} title={`${itemName(i)}\n${itemText(i)}`}>
              <ItemTile item={i} />
            </li>
          ))}
        </ul>
      )}
      {onSell && (
        <button className="btn" onClick={onSell}>
          {sellPrice(unit)}골드에 판매 <kbd>E</kbd>
        </button>
      )}
    </section>
  )
}

/** 키보드와 화면 낭독기로 유닛을 고르는 목록. 초점이 들어올 때만 보인다. */
export function UnitList({ units, selected, onSelect }: { units: Unit[]; selected: number | null; onSelect: (uid: number) => void }) {
  return (
    <ul className="panel unit-list" aria-label="유닛 목록">
      {units.map((u) => (
        <li key={u.uid}>
          <button aria-pressed={selected === u.uid} onClick={() => onSelect(u.uid)}>
            {unitDef(u.defId).names[u.star - 1]} {u.star}성, {u.pos.zone === 'board' ? '보드' : '벤치'}
          </button>
        </li>
      ))}
    </ul>
  )
}
