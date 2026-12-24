import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import { interest } from '../game/economy'
import type { Command, Player } from '../game/types'
import { nearMerge } from '../game/units'
import { Icon, Portrait, TypeChip, reachOf } from './bits'

interface Props {
  me: Player
  send: (c: Command) => void
  /** 끌고 있는 유닛의 값. 상점에 놓으면 판다. */
  selling: number | null
}

export function Shop({ me, send, selling }: Props) {
  const max = me.level >= CONFIG.maxLevel
  const need = CONFIG.xpToNext[me.level - 1]
  return (
    <section className="shop" aria-label="상점">
      {selling !== null && <p className="sell-zone">여기에 놓으면 {selling}골드에 판매</p>}
      <div className="shop-side">
        <p className="level">
          <b>레벨 {me.level}</b>
          <span>{max ? '최대' : `경험치 ${me.xp}/${need}`}</span>
        </p>
        <div className="xp-bar">
          <i style={{ width: `${max ? 100 : (me.xp / need) * 100}%` }} />
        </div>
        <button className="btn" disabled={max || me.gold < CONFIG.xpCost} onClick={() => send({ t: 'buyXp' })}>
          경험치 +{CONFIG.xpGain} <Price value={CONFIG.xpCost} /> <kbd>F</kbd>
        </button>
      </div>
      <ul className="cards">
        {me.shop.map((id, slot) => {
          // 산 뒤에도 키보드 초점이 남도록 빈 칸도 같은 버튼으로 둔다.
          if (!id)
            return (
              <li key={slot}>
                <button className="card empty" aria-disabled="true" aria-label="빈 칸" />
              </li>
            )
          const def = unitDef(id)
          const same = me.units.filter((u) => u.defId === id)
          const merges = nearMerge(same, id)
          return (
            <li key={slot}>
              <button
                className={`card cost-${def.cost}`}
                data-poor={me.gold < def.cost}
                onClick={() => send({ t: 'buy', slot })}
              >
                <Portrait defId={id} star={1} />
                <span className="card-body">
                  <b>{def.names[0]}</b>
                  {def.types.map((t) => (
                    <TypeChip key={t} type={t} />
                  ))}
                </span>
                <span className="card-foot">
                  <span>{reachOf(def.stats.range)}</span>
                  <span className="owned">{me.gold < def.cost ? '골드 부족' : merges ? '승급 가능' : same.length ? `보유 ${same.length}` : ''}</span>
                  <Price value={def.cost} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="shop-side">
        <p className="gold">
          <Icon name="coin" />
          <b aria-label={`${me.gold}골드`}>{me.gold}</b>
          <span>이자 +{interest(me.gold)}</span>
        </p>
        <button className="btn" disabled={me.gold < CONFIG.rerollCost} onClick={() => send({ t: 'reroll' })}>
          <Icon name="reroll" /> 새로고침 <Price value={CONFIG.rerollCost} /> <kbd>D</kbd>
        </button>
        <button className="btn" aria-pressed={me.locked} onClick={() => send({ t: 'toggleLock' })}>
          <Icon name={me.locked ? 'lock' : 'unlock'} /> {me.locked ? '상점 잠김' : '상점 잠그기'}
        </button>
      </div>
    </section>
  )
}

function Price({ value }: { value: number }) {
  return (
    <span className="price" aria-label={`${value}골드`}>
      <Icon name="coin" />
      {value}
    </span>
  )
}
