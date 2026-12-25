import { useEffect, useState } from 'react'
import { itemName } from '../data/items'
import { unitDef } from '../data/units'
import type { BattleLog, LogUnit } from '../game/battleLog'
import { skillText } from '../game/skillText'
import type { Unit } from '../game/types'
import { sellPrice, unitStats } from '../game/units'
import { itemText } from './Items'
import { Ball, Portrait, TypeChip, reachOf } from './bits'

/** 유닛 하나를 가리킨다. 전투 중인 유닛은 전투 안의 번호로 센다. */
export type Target = { on: 'unit' | 'fighter'; id: number }
export const same = (a: Target | null, b: Target | null) => a?.on === b?.on && a?.id === b?.id

const versionOf = (log: BattleLog) => log.version
/** 읽은 값이 바뀔 때만, 1초에 다섯 번까지 다시 그린다. */
export function useLog(log: BattleLog | null, read = versionOf): void {
  const [, setSeen] = useState(0)
  useEffect(() => {
    if (!log) return
    const id = setInterval(() => setSeen(read(log)), 200)
    return () => clearInterval(id)
  }, [log, read])
}

function Gauge({ name, now, max, extra = 0 }: { name: string; now: number; max: number; extra?: number }) {
  const total = Math.max(max, now + extra)
  return (
    <p className="gauge" data-kind={name}>
      <span>{name}</span>
      <span className="track">
        <i style={{ width: `${(now / total) * 100}%` }} />
        <i style={{ width: `${(extra / total) * 100}%` }} />
      </span>
      <b>
        {Math.round(now)}
        {extra > 0 && ` +${Math.round(extra)}`} / {Math.round(max)}
      </b>
    </p>
  )
}

interface Props {
  unit: Pick<Unit, 'defId' | 'star' | 'items'>
  /** 싸우는 중이면 지금 체력과 기력을 보여 준다. */
  fighter?: LogUnit
  log: BattleLog | null
  canSell: boolean
  /** 곧 싸울 야생 포켓몬 */
  foe?: boolean
}

export function UnitInfo({ unit, fighter, log, canSell, foe = false }: Props) {
  useLog(fighter ? log : null)
  const def = unitDef(unit.defId)
  const whole: Unit = { uid: -1, pos: { zone: 'bench', slot: 0 }, ...unit }
  const s = unitStats(whole)
  const stats: [string, string | number][] = [
    ['공격', Math.round(s.atk)],
    ['방어', s.def],
    ['공속', s.atkSpeed.toFixed(2)],
    ['특공', s.spAtk],
    ['특방', s.spDef],
    [reachOf(s.range), s.range],
  ]
  return (
    <>
      <header>
        <Portrait defId={unit.defId} star={unit.star} />
        <div>
          <h2>
            {def.names[unit.star - 1]} <Ball star={unit.star} /> <small>{unit.star}성</small>
          </h2>
          <p>
            {def.types.map((t) => (
              <TypeChip key={t} type={t} />
            ))}
            {(foe || fighter?.side === 'b') && <b className="foe">상대</b>}
          </p>
        </div>
      </header>
      <Gauge name="체력" now={fighter?.hp ?? s.hp} max={fighter?.maxHp ?? s.hp} extra={fighter?.shield} />
      <Gauge name="기력" now={fighter?.mana ?? s.manaStart} max={s.manaMax} />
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
          {def.skill.name} {def.ultimate && unit.star === 3 && <em>강화</em>}
        </h3>
        <p>{skillText(whole)}</p>
        {def.ultimate && unit.star < 3 && <p className="ultimate"><b>3성이 되면</b> (기력 {def.ultimate.mana}) {skillText({ ...whole, star: 3 })}</p>}
      </div>
      {unit.items.length > 0 && (
        <ul className="equipped" aria-label="장착한 아이템">
          {unit.items.map((i, n) => (
            <li key={n}>
              <b>{itemName(i)}</b> {itemText(i)}
            </li>
          ))}
        </ul>
      )}
      {canSell && (
        <p className="sell">
          <kbd>E</kbd> 또는 상점으로 끌어 {sellPrice(whole)}골드에 판매
        </p>
      )}
    </>
  )
}

export interface Entry {
  target: Target
  label: string
}

/** 키보드와 화면 낭독기로 유닛을 고르는 목록. 초점이 들어올 때만 보인다. */
export function UnitList({ entries, selected, onSelect }: { entries: Entry[]; selected: Target | null; onSelect: (t: Target) => void }) {
  return (
    <ul className="panel unit-list" aria-label="유닛 목록">
      {entries.map(({ target, label }) => {
        const on = same(selected, target)
        return (
          <li key={`${target.on}${target.id}`}>
            <button aria-pressed={on} aria-describedby={on ? 'unit-info' : undefined} onClick={() => onSelect(target)}>
              {label}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
