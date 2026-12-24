import { itemName } from '../data/items'
import { unitDef } from '../data/units'
import { skillText } from '../game/skillText'
import type { Unit } from '../game/types'
import { sellPrice, unitStats } from '../game/units'
import { ItemTile, itemText } from './Items'
import { Portrait, Stars, TypeChip, reachOf } from './bits'

export function UnitInfo({ unit, onSell }: { unit: Unit | null; onSell?: () => void }) {
  if (!unit)
    return (
      <section className="panel info" aria-label="유닛 정보">
        <h2>유닛 정보</h2>
        <p className="hint">유닛을 누르면 능력치와 기술이 보입니다. 끌어서 옮길 수 있습니다.</p>
      </section>
    )
  const def = unitDef(unit.defId)
  const s = unitStats(unit)
  const stats: [string, string | number][] = [
    ['체력', Math.round(s.hp)],
    ['공격', Math.round(s.atk)],
    ['방어', s.def],
    ['특공', s.spAtk],
    ['특방', s.spDef],
    ['공속', s.atkSpeed.toFixed(2)],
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
            <small>
              {reachOf(s.range)} {s.range}
            </small>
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
      <div className="skill">
        <h3>
          {def.skill.name} <small>기력 {s.manaStart}/{s.manaMax}</small>
        </h3>
        <p>{skillText(unit)}</p>
      </div>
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
