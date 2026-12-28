import { useState } from 'react'
import { unitDef } from '../data/units'
import type { BattleLog, Tab } from '../game/battleLog'
import type { HpKind, Side } from '../game/types'
import { Portrait } from './bits'
import { useLog } from './UnitInfo'

const TABS: [Tab, string][] = [['dealt', '준 피해'], ['taken', '받은 피해'], ['healed', '회복량']]
const KINDS: [HpKind, string][] = [['physical', '물리'], ['special', '특수'], ['true', '고정'], ['heal', '회복'], ['shield', '보호막']]
const show = (n: number) => Math.round(n).toLocaleString('ko')

/** 전투 기록. 누가 얼마나 때리고 맞고 치유했는지 많은 순서로 보여 준다. */
export function Meter({ log, names }: { log: BattleLog; names: Record<Side, string> }) {
  useLog(log)
  const [tab, setTab] = useState<Tab>('dealt')
  const [side, setSide] = useState<Side>('a')
  const rows = log.meter(side, tab)
  const most = Math.max(1, rows[0]?.total ?? 0)
  return (
    <section className="meter" aria-label="전투 기록">
      <div className="meter-tabs">
        {TABS.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="meter-sides">
        {(['a', 'b'] as const).map((s) => (
          <button key={s} data-side={s} aria-pressed={side === s} onClick={() => setSide(s)}>
            <span>{names[s]}</span> <b>{show(log.meter(s, tab).reduce((sum, r) => sum + r.total, 0))}</b>
          </button>
        ))}
      </div>
      <ol tabIndex={0} aria-label="많은 순서">
        {rows.map((r) => {
          const u = r.id === null ? null : log.units.get(r.id)!
          const name = u ? `${unitDef(u.defId).names[u.star - 1]}${u.clone ? ' (분신)' : ''}${u.alive ? '' : ', 쓰러짐'}` : '시너지'
          const parts = KINDS.filter(([kind]) => r.parts[kind])
          return (
            <li key={r.id} data-out={!!u && !u.alive} title={[name, ...parts.map(([kind, label]) => `${label} ${show(r.parts[kind]!)}`)].join('\n')}>
              <span className="sr">{[name, ...parts.map(([kind, label]) => `${label} ${show(r.parts[kind]!)}`)].join(', ')}, 합계</span>
              {u ? <Portrait defId={u.defId} star={u.star} /> : <i className="hex" />}
              <span className="track">
                {parts.map(([kind]) => (
                  <i key={kind} data-kind={kind} style={{ width: `${(r.parts[kind]! / most) * 100}%` }} />
                ))}
              </span>
              <b>{show(r.total)}</b>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
