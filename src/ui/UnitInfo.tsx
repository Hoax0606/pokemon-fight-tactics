import { Kbd, KeysContext } from './Kbd'
import { Fragment, useContext, useEffect, useState } from 'react'
import { itemName } from '../data/items'
import { SYNERGIES } from '../data/synergies'
import { UNITS, unitDef } from '../data/units'
import { type BattleLog, type LogUnit, shiftOf } from '../game/battleLog'
import { skillText } from '../game/skillText'
import type { ItemId, StartStats, TypeId, Unit } from '../game/types'
import { sellPrice, unitStats } from '../game/units'
import { ItemTile, Recipes, itemEffect, itemStatText } from './Items'
import { StatIcon, type StatName } from './StatIcon'
import { Coin, Icon, Portrait, Stars, TypeChip, TypeIcon } from './bits'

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

/** 설명 속의 숫자를 도드라지게 한다. 별마다 다른 "a/b/c" 는 지금 별의 것만 밝게 한다. */
const marked = (text: string, star = 0) =>
  // 비율과 뒤의 값 "316%(180)" 은 다른 줄로 갈라지지 않는다.
  text.replace(/%\(/g, '%\u2060(').split(/(\d[\d.]*%?(?:\/\d[\d.]*%?){2}|\d[\d.]*(?:%|초|칸|마리|번)?)/).map((part, i) =>
    i % 2 === 0 ? part
    : !part.includes('/') ? <b key={i} className="num">{part}</b>
    : <span key={i} className="by-star">{part.split('/').map((n, k) => <Fragment key={k}>{k > 0 && '/'}{k === star - 1 ? <b className="num">{n}</b> : n}</Fragment>)}</span>,
  )

/** 기술 이름, 기력, 설명 */
export function SkillBox({ unit, by, stats }: { unit: Pick<Unit, 'defId' | 'star' | 'items'>; by?: string; stats?: StartStats }) {
  const def = unitDef(unit.defId)
  const whole: Unit = { uid: -1, pos: { zone: 'bench', slot: 0 }, ...unit }
  const s = stats ?? { ...unitStats(whole), skillPower: 1 }
  return (
    <div className="skill">
      <h3>
        <i className="skill-icon"><TypeIcon type={def.types[0]} /></i>
        <span>
          {def.skill.name}
          <small>{by && `${by} · `}기력 {s.manaMax}</small>
        </span>
      </h3>
      <p>{marked(skillText(whole, s), unit.star)}</p>
    </div>
  )
}

/** 타입을 누르면 기술 자리에 나오는 시너지 설명 */
function TypeBox({ type }: { type: TypeId }) {
  const { name, tiers, text } = SYNERGIES[type]
  return (
    <div className="skill">
      <h3>
        <i className="skill-icon"><TypeIcon type={type} /></i>
        <span>{name}<small>타입 시너지</small></span>
      </h3>
      <ol>
        {tiers.map((n, i) => (
          <li key={n}>
            <b className="num">{n}</b>{text[i]}
          </li>
        ))}
      </ol>
    </div>
  )
}

interface Props {
  unit: Pick<Unit, 'defId' | 'star' | 'items'>
  /** 싸우는 중이면 지금 체력과 기력을 보여 준다. */
  fighter?: LogUnit
  log: BattleLog | null
  /** 팔 수 없으면 없다. */
  onSell?: () => void
  onClose: () => void
  /** 상대의 유닛이나 곧 싸울 야생 포켓몬 */
  foe?: boolean
  /** 시너지까지 받은 능력치. 벤치에 있으면 없다. */
  stats?: StartStats
  /** 내 가방. 조합표에서 가진 재료를 밝게 보인다. */
  bag: ItemId[]
}

export function UnitInfo({ unit, fighter, log, onSell, onClose, foe = false, stats: boosted, bag }: Props) {
  useLog(fighter ? log : null)
  /** 기술 자리에 대신 보여 줄 것. 타입이거나 아이템 칸 번호다. */
  const [open, setOpen] = useState<TypeId | number | null>(null)
  const recipe = useContext(KeysContext)?.recipe
  /** 조합표를 펼친 아이템 칸 */
  const [table, setTable] = useState<number | null>(null)
  const toggle = (what: TypeId | number) => {
    setTable(null)
    setOpen(open === what ? null : what)
  }
  const def = unitDef(unit.defId)
  /** 마우스를 올린 아이템 칸. 누르지 않아도 그동안 설명이 보인다. */
  const [over, setOver] = useState<number | null>(null)
  const shown = over !== null && unit.items[over] ? over : open
  const item = typeof shown === 'number' ? unit.items[shown] : undefined
  const wild = !UNITS.includes(def)
  const whole: Unit = { uid: -1, pos: { zone: 'bench', slot: 0 }, ...unit }
  const s = fighter?.stats ?? boosted ?? { ...unitStats(whole), skillPower: 1 }
  const full = fighter?.maxHp ?? s.hp
  const stats: [StatName, string, string | number, string][] = [
    ['atk', '공격', Math.round(s.atk), '기본 공격과 물리 기술의 피해'],
    ['spd', '공속', s.atkSpeed.toFixed(2), '1초에 기본 공격을 하는 횟수'],
    ['def', '방어', Math.round(s.def), '물리 피해를 줄인다'],
    ['spAtk', '특공', Math.round(s.spAtk), '특수 기술의 위력(%)'],
    ['spDef', '특방', Math.round(s.spDef), '특수 피해를 줄인다'],
    ['range', '사거리', `${s.range}칸`, '기본 공격이 닿는 거리'],
    ['crit', '급소', `${Math.round(s.crit * 100)}% · 피해 ${Math.round(s.critMult * 100)}%`, '기본 공격이 급소에 맞을 확률과 그때의 피해'],
  ]
  return (
    <>
      <header>
        <Portrait defId={unit.defId} star={unit.star} />
        <div>
          <h2>{def.names[unit.star - 1]}</h2>
          <p className="grade" role="img" aria-label={`${unit.star}성`}>
            <Stars count={unit.star} />
          </p>
          {(foe || fighter?.side === 'b') && <b className="foe">상대</b>}
        </div>
        {!wild && (
          <span className={`cost cost-${def.cost}`} role="img" aria-label={`${def.cost}코스트`}>
            <Coin />
            {def.cost}
          </span>
        )}
        <button className="close" aria-label="닫기" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <ul className="types">
        {def.types.map((t) => (
          <li key={t}>
            <button aria-expanded={open === t} onClick={() => toggle(t)}>
              <TypeChip type={t} />
            </button>
          </li>
        ))}
      </ul>
      <Gauge name="체력" now={fighter?.hp ?? full} max={full} extra={fighter?.shield} />
      <Gauge name="기력" now={fighter?.mana ?? s.manaStart} max={s.manaMax} />
      <dl>
        {stats.map(([icon, name, value, title]) => {
          const shift = !fighter || icon === 'range' || icon === 'crit' ? 0 : shiftOf(fighter, icon === 'spd' ? 'atkSpeed' : icon)
          return (
          <div key={name} className="stat" tabIndex={0}>
            <dt>
              <StatIcon name={icon} /> {name}
            </dt>
            <dd data-shift={shift}>
              {shift !== 0 && <i role="img" aria-label={shift > 0 ? '오름' : '내림'}>{shift > 0 ? '▲' : '▼'}</i>}
              {value}
              <span className="tip">{title}</span>
            </dd>
          </div>
          )
        })}
      </dl>
      <div className="detail" role="status">
        {typeof shown === 'string' ? (
          <TypeBox type={shown} />
        ) : item ? (
          <div className="skill">
            <h3>
              <ItemTile item={item} />
              <span>{itemName(item)}<small>장착한 아이템</small></span>
            </h3>
            <p>{marked(itemStatText(item))}</p>
            {itemEffect(item) && <p>{marked(itemEffect(item)!)}</p>}
          </div>
        ) : (
          <SkillBox unit={unit} stats={s} />
        )}
      </div>
      <footer>
        <ul aria-label="장착한 아이템">
          {[0, 1, 2].map((n) => (
            <li key={n}>
              {unit.items[n] ? (
                <button aria-expanded={open === n} aria-label={itemName(unit.items[n])} onClick={() => toggle(n)} onPointerEnter={() => setOver(n)} onPointerLeave={() => setOver(null)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setTable(table === n ? null : n)
                  }}
                  onKeyDown={(e) => {
                    if (e.code === recipe && !e.repeat && !e.metaKey && !e.ctrlKey) setTable(table === n ? null : n)
                  }}
                >
                  <ItemTile item={unit.items[n]} />
                </button>
              ) : (
                <i role="img" aria-label="빈 칸" />
              )}
            </li>
          ))}
        </ul>
        {onSell && (
          <button className="sell" onClick={onSell}>
            판매 <Coin /> {sellPrice(whole)} <Kbd of="sell" />
          </button>
        )}
      </footer>
      {table !== null && unit.items[table] && <Recipes item={unit.items[table]} bag={bag} />}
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
