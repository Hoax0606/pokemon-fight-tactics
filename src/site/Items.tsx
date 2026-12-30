import { useRef, useState } from 'react'
import { ITEM_ART } from '../board/itemArt'
import { ITEMS, type MadeId, VITAMINS, itemIcon, itemName } from '../data/items'
import { itemEffect, itemStatText } from '../game/itemText'
import { combine } from '../game/items'
import type { ItemId, VitaminId } from '../game/types'
import { marked } from '../ui/SkillBox'

const MADE = Object.keys(ITEMS) as MadeId[]
const Art = ({ item }: { item: ItemId }) => <img className="art" src={ITEM_ART[itemIcon(item)]} alt="" />

export function Items() {
  /** 고른 재료나 완성품. 없으면 모두 보인다. */
  const [pick, setPick] = useState<ItemId | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const toggle = (item: ItemId) => {
    setPick(pick === item ? null : item)
    // 좁은 화면에서는 완성품이 표보다 한참 아래에 있다.
    if (pick !== item && matchMedia('(max-width: 1100px)').matches) title.current?.scrollIntoView()
  }
  const shown = MADE.filter((m) => !pick || m === pick || m.split('+').includes(pick))
  const head = (v: VitaminId) => (
    <button aria-pressed={pick === v} aria-label={itemName(v)} title={itemName(v)} onClick={() => toggle(v)}><Art item={v} /></button>
  )
  return (
    <main>
      <h1 tabIndex={-1}>아이템</h1>
      <p className="lead">재료 둘을 합치면 완성품이 됩니다. 표에서 재료나 완성품을 고르면 그것만 보입니다.</p>
      <div className="items-page">
        <table className="recipes">
          <caption className="sr">아이템 조합표</caption>
          <thead>
            <tr><td />{VITAMINS.map((v) => <th key={v} scope="col">{head(v)}</th>)}</tr>
          </thead>
          <tbody>
            {VITAMINS.map((a) => (
              <tr key={a}>
                <th scope="row">{head(a)}</th>
                {VITAMINS.map((b) => {
                  const made = combine(a, b)!
                  return <td key={b} data-lit={!!pick && shown.includes(made as MadeId)}><button aria-pressed={pick === made} aria-label={itemName(made)} title={itemName(made)} onClick={() => toggle(made)}><Art item={made} /></button></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div>
          <section>
            <h2>재료 <small>{VITAMINS.length}가지</small></h2>
            <ul className="parts">
              {VITAMINS.map((v) => <li key={v}><Art item={v} /><b>{itemName(v)}</b>{itemStatText(v)}</li>)}
            </ul>
          </section>
          <section>
            <h2 ref={title} tabIndex={-1}>{pick && VITAMINS.includes(pick as VitaminId) ? `${itemName(pick)} 완성품` : '완성품'} <small role="status">{shown.length}가지</small></h2>
            {pick && <button className="link" onClick={() => { setPick(null); title.current?.focus() }}>모두 보기</button>}
            <ul className="made">
              {shown.map((m) => {
                const [a, b] = m.split('+') as VitaminId[]
                return (
                  <li key={m}>
                    <Art item={m} />
                    <div>
                      <h3>{itemName(m)}</h3>
                      <p>{itemStatText(m)}</p>
                      <p>{marked(itemEffect(m)!)}</p>
                    </div>
                    <p className="recipe"><Art item={a} /><Art item={b} /><span>{itemName(a)} + {itemName(b)}</span></p>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </div>
    </main>
  )
}
