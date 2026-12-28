import { type ReactNode, useId, useState } from 'react'
import { CONFIG } from '../data/config'
import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import { income, interest, streakGold } from '../game/economy'
import type { Command, Player, Unit } from '../game/types'
import { buyCount, copies, sellPrice, upgradeTo } from '../game/units'
import { CardArt, Coin, Icon, Portrait, Stars, TypeChip, reachOf } from './bits'
import { Kbd } from './Kbd'
import { IncomeText } from './InterestTip'
import { SkillBox } from './UnitInfo'
import { useEscape } from './useEscape'

interface Props {
  me: Player
  send: (c: Command) => void
  /** 끌고 있는 유닛. 상점에 놓으면 판다. */
  selling: Unit | null
  round: number
  fighting: boolean
  /** 짜 둔 팀. 여기에 든 포켓몬은 카드에 표시한다. */
  plan: string[]
  /** 마우스를 올린 카드의 자리 */
  onPoint: (slot: number | null) => void
}

/** 마우스를 올리거나 초점을 주면 설명이 뜨는 아이콘 */
function Hint({ label, className = '', tip, children }: { label: string; className?: string; tip: ReactNode; children: ReactNode }) {
  const id = useId()
  /** Esc 로 닫았다. 벗어났다 돌아오면 다시 뜬다. */
  const [shut, setShut] = useState(false)
  useEscape(!shut, () => setShut(true))
  return (
    <span className={`hint-icon ${className}`} tabIndex={0} role="img" aria-label={label} aria-describedby={id} data-shut={shut} onPointerEnter={() => setShut(false)} onFocus={() => setShut(false)}>
      {children}
      <span id={id} className="tip">{tip}</span>
    </span>
  )
}

export function Shop({ me, send, selling, round, fighting, plan, onPoint }: Props) {
  const [over, setShown] = useState<number | null>(null)
  const setOver = (slot: number | null) => {
    setShown(slot)
    onPoint(slot)
  }
  useEscape(over !== null, () => setOver(null))
  // 새 카드가 깔릴 때마다 한 장씩 나눠 주는 움직임을 다시 보여 준다. 산 자리가 비는 것은 새로 깔린 것이 아니다.
  const [dealt, setDealt] = useState({ shop: me.shop, times: 0 })
  if (dealt.shop !== me.shop) setDealt({ shop: me.shop, times: dealt.times + (me.shop.some((id, i) => id && id !== dealt.shop[i]) ? 1 : 0) })
  const max = me.level >= CONFIG.maxLevel
  const need = CONFIG.xpToNext[me.level - 1]
  const streak = Math.abs(me.streak)
  const run = `${streak}${me.streak > 0 ? '연승' : '연패'}`
  return (
    <section className="shop" aria-label="상점">
      {selling && (
        <div className="sell-zone">
          <Portrait defId={selling.defId} star={selling.star} />
          <p>
            {unitDef(selling.defId).names[selling.star - 1]} 판매
            <b><Coin /> {sellPrice(selling)}</b>
          </p>
        </div>
      )}
      <div className="level">
        <b>레벨 {me.level}</b>
        {!max && <span>{me.xp}/{need}</span>}
        <span className="xp-bar">
          <i style={{ width: `${max ? 100 : (me.xp / need) * 100}%` }} />
        </span>
      </div>
      <div className="shop-bar">
        <ol className="odds" aria-label={`레벨 ${me.level} 등장 확률`}>
          {CONFIG.odds[me.level - 1].map((p, i) => (
            <li key={i} className={`cost-${i + 1}`} aria-label={`${i + 1}코스트 ${p}%`} title={`${i + 1}코스트`} data-none={p === 0}>
              <i />{p}%
            </li>
          ))}
        </ol>
        <Hint className="gold" label={`${me.gold}골드, 이자 ${interest(me.gold)}골드, 다음 라운드 예상 수입 ${income(round + 1, me.gold, me.streak)}골드`} tip={<IncomeText round={round} gold={me.gold} streak={me.streak} />}>
          <Coin />
          <b key={me.gold}>{me.gold}</b>
        </Hint>
        <div className="shop-icons">
          {streak >= 2 && (
            <Hint
              className={me.streak > 0 ? 'streak win' : 'streak lose'}
              label={`${run}, 추가 ${streakGold(me.streak)}골드`}
              tip={
                <>
                  <b>{run} +{streakGold(me.streak)}</b>
                  연승이나 연패가 이어지면 라운드마다 더 받습니다. 2~4번 1골드, 5번 2골드, 6번부터 3골드. 야생은 세지 않습니다.
                </>
              }
            >
              {me.streak > 0 && <Icon name="flame" />}
              {run}
            </Hint>
          )}
          <button className="lock" aria-pressed={me.locked} aria-label="상점 잠그기" title={me.locked ? '다음 라운드에도 이 상점을 그대로 둡니다' : '상점 잠그기'} onClick={() => send({ t: 'toggleLock' })}>
            <Icon name={me.locked ? 'lock' : 'unlock'} />
          </button>
        </div>
      </div>
      <div className="shop-side">
        <button className="btn buy-xp" aria-disabled={max} data-poor={max || me.gold < CONFIG.xpCost} onClick={() => send({ t: 'buyXp' })}>
          <span>{max ? '최고 레벨' : '경험치 구매'}</span>
          {!max && <Price value={CONFIG.xpCost} />}
          <Icon name="up" />
          <Kbd of="buyXp" />
        </button>
        <button className="btn reroll" data-poor={me.gold < CONFIG.rerollCost} onClick={() => send({ t: 'reroll' })}>
          <span>새로고침</span>
          <Price value={CONFIG.rerollCost} />
          <Icon name="reroll" />
          <Kbd of="reroll" />
        </button>
      </div>
      <ul className="cards" data-deal={dealt.times % 2} onMouseLeave={() => setOver(null)}>
        {me.shop.map((id, slot) => {
          // 산 뒤에도 키보드 초점이 남도록 빈 칸도 같은 버튼으로 둔다.
          if (!id)
            return (
              <li key={slot} onMouseEnter={() => setOver(null)}>
                <button className="card empty" aria-disabled="true" aria-label="빈 칸" onBlur={() => setOver(null)} />
              </li>
            )
          const def = unitDef(id)
          const owned = me.units.filter((u) => u.defId === id).reduce((sum, u) => sum + copies(u), 0)
          // 벤치가 가득 차면 같은 카드를 함께 사서 합친다. 값과 별도 그만큼으로 보인다.
          const n = Math.max(1, buyCount(me.units, id, me.shop.filter((s) => s === id).length, fighting))
          const extra = Array.from({ length: n - 1 }, (_, i): Unit => ({ uid: -1 - i, defId: id, star: 1, items: [], pos: { zone: 'bench', slot: -1 } }))
          const next = upgradeTo([...me.units, ...extra], id)
          const price = def.cost * n
          return (
            <li key={slot} onMouseEnter={() => setOver(slot)}>
              <button
                className={`card cost-${def.cost}`}
                aria-label={[def.names[0], def.types.map((t) => SYNERGIES[t].name).join(' '), reachOf(def.stats.range), n > 1 && `${n}장 함께`, `${price}골드`, owned && `보유 ${owned}`, next && `사면 ${next}성`, plan.includes(id) && '짜 둔 팀', me.gold < price && '골드 부족'].filter(Boolean).join(', ')}
                aria-describedby={over === slot && !selling ? 'card-tip' : undefined}
                data-poor={me.gold < price}
                data-owned={owned > 0}
                data-next={next ?? undefined}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOver(slot)}
                onBlur={() => setOver(null)}
                onClick={() => send({ t: 'buy', slot })}
              >
                <CardArt defId={id} />
                {plan.includes(id) && <span className="plan-mark">팀</span>}
                <span className="card-body">
                  {next && <Stars count={2} />}
                  {def.types.map((t) => (
                    <TypeChip key={t} type={t} />
                  ))}
                </span>
                <span className="card-foot">
                  <b>{def.names[0]}</b>
                  <small>{reachOf(def.stats.range)}</small>
                  <Price value={price} />
                </span>
              </button>
              {/* 셋째 별은 2성의 별 둘 위에 얹혀 카드 밖으로 나온다. */}
              {next === 3 && <Stars count={1} />}
              {over === slot && !selling && (
                <div className="card-tip" id="card-tip" role="tooltip">
                  <SkillBox unit={{ defId: id, star: 1, items: [] }} by={def.names[0]} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Price({ value }: { value: number }) {
  return (
    <span className="price" aria-label={`${value}골드`}>
      <Coin />
      {value}
    </span>
  )
}
