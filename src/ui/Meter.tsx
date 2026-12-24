import { useState } from 'react'
import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import { type BattleLog, type CauseLine, type Tab, detail, meter } from '../game/battleLog'
import type { HpKind, Side } from '../game/types'
import { Portrait } from './bits'
import { useLog } from './UnitInfo'

const TABS: [Tab, string][] = [['dealt', '데미지'], ['taken', '받은 피해'], ['healed', '치유량']]
const KINDS: [HpKind, string][] = [['physical', '물리'], ['special', '특수'], ['true', '고정'], ['heal', '회복'], ['shield', '보호막']]
const KIND_NAME = Object.fromEntries(KINDS) as Record<HpKind, string>
const OTHERS: Record<Tab, string> = { dealt: '누구에게', taken: '누구에게서', healed: '누구를' }
const show = (n: number) => Math.round(n).toLocaleString('ko')

const nameOf = (log: BattleLog, id: number | null) => {
  const u = id === null ? null : log.units.get(id)!
  return u ? `${unitDef(u.defId).names[u.star - 1]}${u.clone ? ' (분신)' : ''}` : '시너지'
}

function causeName(log: BattleLog, { cause, from }: CauseLine): string {
  if (cause === 'attack') return '기본 공격'
  if (cause === 'skill') return unitDef(log.units.get(from!)!.defId).skill.name
  if (cause === 'burn') return '화상'
  if (cause === 'poison') return '독'
  if (cause === 'recoil') return '반동'
  return `${SYNERGIES[cause].name} 시너지`
}

function Face({ log, id }: { log: BattleLog; id: number | null }) {
  const u = id === null ? null : log.units.get(id)!
  return u ? <Portrait defId={u.defId} star={u.star} /> : <i className="hex" />
}

/** 전투 기록. 줄을 누르면 무엇으로 누구에게 얼마나 했는지 펼친다. */
export function Meter({ log }: { log: BattleLog }) {
  useLog(log)
  const [tab, setTab] = useState<Tab>('dealt')
  const [side, setSide] = useState<Side>('a')
  const [open, setOpen] = useState<number | null | undefined>()
  const rows = meter(log, side, tab)
  const most = Math.max(1, rows[0]?.total ?? 0)
  const row = rows.find((r) => r.id === open)
  const more = row && detail(log, side, tab, row.id)
  return (
    <section className="meter" aria-label="전투 기록" onKeyDown={(e) => e.key === 'Escape' && setOpen(undefined)}>
      <div className="meter-tabs">
        {TABS.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
        <button
          className="side"
          data-side={side}
          aria-label={`${side === 'a' ? '우리' : '상대'} 편을 보는 중, 바꾸기`}
          onClick={() => {
            setSide(side === 'a' ? 'b' : 'a')
            setOpen(undefined)
          }}
        >
          {side === 'a' ? '우리' : '상대'}
        </button>
      </div>
      <ol>
        {rows.map((r) => (
          <li key={r.id}>
            <button
              data-out={r.id !== null && !log.units.get(r.id)!.alive}
              aria-expanded={open === r.id}
              aria-label={`${nameOf(log, r.id)} ${show(r.total)}`}
              onClick={() => setOpen(open === r.id ? undefined : r.id)}
            >
              <Face log={log} id={r.id} />
              <span className="track">
                {KINDS.map(([kind]) => r.parts[kind] && <i key={kind} data-kind={kind} style={{ width: `${(r.parts[kind] / most) * 100}%` }} />)}
              </span>
              <b>{show(r.total)}</b>
            </button>
          </li>
        ))}
      </ol>
      {row && more && (
        <div className="popover" role="region" aria-label={`${nameOf(log, row.id)} 내역`}>
          <h3>
            {nameOf(log, row.id)} <span>{row.kills > 0 && `처치 ${row.kills}`}</span>
          </h3>
          {more.causes.length === 0 && <p className="hint">아직 기록이 없습니다.</p>}
          <ul>
            {more.causes.map((c) => (
              <li key={`${c.cause}${c.kind}${c.from}`}>
                <i data-kind={c.kind} />
                <span>
                  {causeName(log, c)} <small>{KIND_NAME[c.kind]} · {c.count}회</small>
                </span>
                <b>{show(c.amount)}</b>
              </li>
            ))}
          </ul>
          {more.others.length > 0 && <h4>{OTHERS[tab]}</h4>}
          <ul>
            {more.others.map((o) => (
              <li key={o.id}>
                <Face log={log} id={o.id} />
                <span>
                  {nameOf(log, o.id)}
                  <small>{o.causes.map((c) => `${causeName(log, c)} ${show(c.amount)}`).join(', ')}</small>
                </span>
                <b>{show(o.amount)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
