import { type CSSProperties, type FocusEvent as Focus, type PointerEvent as Press, useContext, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ITEM_COLORS } from '../board/art'
import { ITEM_ART } from '../board/itemArt'
import { REMOVER_ICON, REMOVER_NAME, VITAMINS, itemIcon, itemName, madeItem, ITEM } from '../data/items'
import { SYNERGIES } from '../data/synergies'
import { combine, isVitamin, itemStats } from '../game/items'
import type { ItemId, VitaminId } from '../game/types'
import { KeysContext } from './Kbd'
import { useEscape } from './useEscape'
import { keyName } from './keys'

const STAT: Record<VitaminId, string> = {
  hp: '체력', atk: '공격', def: '방어', spAtk: '특공', spDef: '특방', atkSpeed: '공속', mana: '기력', crit: '급소',
}
const PERCENT: VitaminId[] = ['atkSpeed', 'crit']

const REMOVES = '유닛의 아이템을 모두 빼서 돌려받습니다.'

/** 아이템 대신 제거기를 집었을 때의 번호 */
export const REMOVER = -1
/** 재료를 다른 재료 위에 이만큼(ms) 대고 있으면 합쳐진다. */
const BREW = 1000

/** 재료에서 온 능력치 */
export function itemStatText(item: ItemId): string {
  const sum = itemStats([item])
  return VITAMINS.filter((v) => sum[v])
    .map((v) => `${STAT[v]} +${PERCENT.includes(v) ? `${Math.round(sum[v] * 100)}%` : sum[v]}`)
    .join(', ')
}

/** 완성품이 더 하는 일. 재료면 없다. */
export function itemEffect(item: ItemId): string | null {
  const made = madeItem(item)
  if (!made) return null
  return made.text + (made.type ? ` ${SYNERGIES[made.type].name} 타입이 지니면 주는 피해 +${ITEM.typeBoost * 100}%.` : '')
}

export const itemText = (item: ItemId): string => [itemStatText(item), itemEffect(item)].filter(Boolean).join('. ')

/** 아이템 그림. 테두리는 재료의 색이고, 완성품은 두 색을 함께 쓴다. */
export function ItemTile({ item }: { item: ItemId }) {
  const parts = item.split('+') as VitaminId[]
  const [a, b = a] = parts.map((v) => ITEM_COLORS[v])
  return (
    <span className="item" data-made={!isVitamin(item)} style={{ borderImage: `linear-gradient(135deg, ${a} 50%, ${b} 50%) 1` }}>
      <img src={ITEM_ART[itemIcon(item)]} alt="" draggable={false} />
    </span>
  )
}

/** 아이템의 이름과 하는 일. 마우스를 올리거나 키보드로 고르면 바로 뜬다. 같은 말이 단추의 이름에 있어 화면 읽는 도구에는 숨긴다. */
export function About({ item, style }: { item: ItemId | null; style?: CSSProperties }) {
  const effect = item && itemEffect(item)
  return (
    <div className="popover about" style={style} aria-hidden="true">
      <h3>
        {item ? <ItemTile item={item} /> : <RemoverTile />}
        {item ? itemName(item) : REMOVER_NAME}
      </h3>
      {item && <b>{itemStatText(item)}</b>}
      {effect && <p>{effect}</p>}
      {!item && <p>{REMOVES}</p>}
    </div>
  )
}

export const RemoverTile = ({ count }: { count?: number }) => (
  <span className="item remover">
    <img src={ITEM_ART[REMOVER_ICON]} alt="" draggable={false} />
    {count !== undefined && <b>{count}</b>}
  </span>
)

interface Props {
  items: ItemId[]
  removers: number
  picked: number | null
  onPick: (index: number | null) => void
  onCombine: (a: number, b: number) => void
  /** 끌어다 보드에 놓았다. */
  onDrop: (index: number) => void
}

export function Items({ items, removers, picked, onPick, onCombine, onDrop }: Props) {
  const recipe = useContext(KeysContext)?.recipe
  const [drag, setDrag] = useState<{ index: number; x: number; y: number } | null>(null)
  const ghost = useRef<HTMLSpanElement>(null)
  /** 마우스나 초점이 놓인 아이템 */
  const [over, setOver] = useState<number | null>(null)
  const point = (index: number) => ({
    onPointerEnter: () => setOver(index),
    onFocus: (e: Focus) => e.currentTarget.matches(':focus-visible') && setOver(index),
    onBlur: () => setOver(null),
  })
  /** 조합표를 펼친 아이템 */
  const [open, setOpen] = useState<number | null>(null)
  useEscape(over !== null, () => setOver(null))
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open === null) return
    const away = (e: Event) => (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) && setOpen(null)
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('keydown', away)
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('keydown', away)
    }
  }, [open])
  // 아이템을 쓰면 번호가 밀리므로 닫는다.
  useEffect(() => {
    setOpen(null)
    // 초점이 있던 단추가 사라지면 blur 가 오지 않는다.
    setOver(null)
  }, [items])
  const latest = useRef({ items, onCombine, onDrop })
  latest.current = { items, onCombine, onDrop }
  const moved = useRef(false)
  /** 끌던 재료를 대고 있는 다른 재료의 번호 */
  const [brew, setBrew] = useState<number | null>(null)
  /** 게이지가 다 차서, 여기서 놓으면 합쳐진다. */
  const [ready, setReady] = useState(false)
  const done = useRef<number | null>(null)
  useEffect(() => {
    if (brew === null || !drag) return
    const id = setTimeout(() => {
      done.current = brew
      setReady(true)
    }, BREW)
    return () => {
      clearTimeout(id)
      done.current = null
      setReady(false)
    }
  }, [brew, drag])
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      // 창 밖에서 떼어 놓친 것이면 그만둔다.
      if (!(e.buttons & 1)) return cancel()
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) moved.current = true
      const g = ghost.current!
      g.hidden = !moved.current
      g.style.translate = `${e.clientX - 22}px ${e.clientY - 18}px`
      const { items } = latest.current
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-item]')
      const b = over ? Number(over.dataset.item) : drag.index
      setBrew(moved.current && b !== drag.index && items[b] && items[drag.index] && combine(items[b], items[drag.index]) ? b : null)
    }
    const up = (e: PointerEvent) => {
      setDrag(null)
      if (!moved.current) return
      const under = document.elementFromPoint(e.clientX, e.clientY)
      if (under?.tagName === 'CANVAS') {
        // 마우스를 멈춘 사이에 유닛이 움직였을 수 있으므로 지금 누가 밑에 있는지 다시 가리킨다.
        flushSync(() => under.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType })))
        latest.current.onDrop(drag.index)
      }
      const over = under?.closest<HTMLElement>('[data-item]')
      if (over && done.current === Number(over.dataset.item)) latest.current.onCombine(drag.index, done.current)
    }
    const cancel = () => setDrag(null)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      setBrew(null)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
    }
  }, [drag])

  if (!items.length && !removers) return null
  const held = picked === null ? null : items[picked]
  /** 키보드로 고른다. 차례로 고르면 합쳐진다. 마우스로는 끌어다 놓아야만 한다. */
  const click = (i: number, byKey: boolean) => {
    if (!byKey) return
    if (picked === i) onPick(null)
    else if (held && i !== REMOVER && combine(held, items[i])) onCombine(picked!, i)
    else onPick(i)
  }
  const press = (index: number) => (e: Press) => {
    if (e.button !== 0) return
    moved.current = false
    setDrag({ index, x: e.clientX, y: e.clientY })
  }
  return (
    <section ref={box} className="items" aria-label="아이템 보관함">
      <ul onPointerLeave={() => setOver(null)}>
        {items.map((item, i) => (
          <li key={i}>
            <button
              data-item={i}
              data-brew={brew === i}
              aria-pressed={picked === i}
              aria-expanded={open === i}
              aria-label={`${itemName(item)}, ${itemText(item)}`}
              aria-keyshortcuts={recipe && keyName(recipe)}
              {...point(i)}
              onContextMenu={(e) => {
                e.preventDefault()
                setOpen(open === i ? null : i)
              }}
              onPointerDown={press(i)}
              onKeyDown={(e) => {
                if (e.code === recipe && !e.repeat && !e.metaKey && !e.ctrlKey) setOpen(open === i ? null : i)
              }}
              onClick={(e) => click(i, e.detail === 0)}
            >
              <ItemTile item={item} />
            </button>
          </li>
        ))}
        {removers > 0 && (
          <li>
            <button aria-pressed={picked === REMOVER} aria-label={`${REMOVER_NAME} ${removers}개, ${REMOVES}`} {...point(REMOVER)} onPointerDown={press(REMOVER)} onClick={(e) => click(REMOVER, e.detail === 0)}>
              <RemoverTile count={removers} />
            </button>
          </li>
        )}
      </ul>
      <p className="sr" role="status">
        {picked === null
          ? ''
          : held
            ? `${itemName(held)}: ${itemText(held).replace(/\.$/, '')}. 줄 유닛을 고르세요.${isVitamin(held) ? ' 다른 재료에서 Enter를 누르면 합쳐집니다.' : ''}`
            : `${REMOVER_NAME}: 아이템을 뺄 유닛을 고르세요.`}
      </p>
      {over !== null && open === null && !drag && (over === REMOVER ? removers > 0 : items[over]) && <About item={over === REMOVER ? null : items[over]}/>}
      {open !== null && items[open] && <Recipes item={items[open]} bag={items.filter((_, i) => i !== open)} />}
      {drag && brew !== null && items[brew] && (
        <div key={brew} className="popover brew" data-ready={ready}>
          <ItemTile item={combine(items[drag.index], items[brew])!} />
          <p>
            <b>{itemName(combine(items[drag.index], items[brew])!)}</b>
            <small>{ready ? '손을 놓으면 완성' : '조합 중'}</small>
          </p>
          <span>
            <i style={{ animationDuration: `${BREW}ms` }} />
          </span>
        </div>
      )}
      <span ref={ghost} className="item-ghost" hidden>
        {drag && (drag.index === REMOVER ? <RemoverTile /> : <ItemTile item={items[drag.index]} />)}
      </span>
    </section>
  )
}

/** 아이템을 우클릭하면 나오는 조합표. 한 줄이 재료 + 재료 = 완성품이다. 재료면 만들 수 있는 여덟 줄이고 다른 재료가 가방(bag)에 있으면 밝게, 완성품이면 그것을 만드는 한 줄이 보인다. */
export function Recipes({ item, bag }: { item: ItemId; bag: ItemId[] }) {
  const rows = isVitamin(item) ? VITAMINS.map((v) => [item, v]) : [item.split('+') as VitaminId[]]
  return (
    <div className="popover recipes" role="region" aria-label={`${itemName(item)} 조합표`}>
      <h3>
        {itemName(item)} <span>조합표</span>
      </h3>
      <ul>
        {rows.map(([first, v]) => {
          const have = isVitamin(item) && bag.includes(v)
          const made = combine(first, v)!
          return (
            <li key={v} data-have={have}>
              <ItemTile item={first} />
              <span aria-hidden="true">+</span>
              <ItemTile item={v} />
              <span aria-hidden="true">=</span>
              <ItemTile item={made} />
              <span>
                <b>{itemName(made)}</b>
                <i>{itemName(first)} + {itemName(v)}</i>
                {have && <em>재료 있음</em>}
                <small>{isVitamin(item) ? itemEffect(made) : itemText(made)}</small>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** 아이템 라운드에 셋 중 하나를 고르는 창 */
export function Offer({ offer, onPick }: { offer: VitaminId[]; onPick: (index: number) => void }) {
  const box = useRef<HTMLElement>(null)
  // 고르지 않고 "다음"으로 지나치지 않게, 뜨면 키보드와 화면 읽는 도구를 이 창으로 데려온다.
  // 기다리는 화면이 덮고 있으면 초점을 못 받으므로 받을 때까지 다시 해 본다.
  const reached = useRef(false)
  useEffect(() => {
    if (reached.current) return
    box.current?.focus()
    reached.current = document.activeElement === box.current
  })
  return (
    <section ref={box} tabIndex={-1} className="offer" aria-label="아이템 고르기">
      <h2>아이템을 하나 고르세요</h2>
      <ul>
        {offer.map((v, i) => (
          <li key={v}>
            <button onClick={() => onPick(i)}>
              <ItemTile item={v} />
              <b>{itemName(v)}</b>
              <span>{itemText(v)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
