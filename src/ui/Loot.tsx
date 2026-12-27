import { useEffect, useRef, useState } from 'react'
import { REMOVER_NAME, itemName } from '../data/items'
import { unitDef } from '../data/units'
import { fillBoard } from '../game/match'
import { openOrb } from '../game/orbs'
import type { MatchState, Orb, Player } from '../game/types'
import { ItemTile, RemoverTile } from './Items'
import { Coin, Portrait } from './bits'

interface Got {
  key: number
  orb: Orb
  /** 벤치가 가득 찼거나 이미 3성이라 골드로 받은 포켓몬 */
  sold: number[]
}
const SHOW = 3500

/** 방금 연 구체에서 나온 것. 걸어가서 줍든, 전투가 시작되며 저절로 들어오든 같은 곳에 알린다. */
export function Loot({ me, match: { pool, phase } }: { me: Player; match: MatchState }) {
  const [list, setList] = useState<Got[]>([])
  const last = useRef(me)
  const count = useRef(0)
  useEffect(() => {
    let before = last.current
    last.current = me
    const gone = (before.orbs ?? []).filter((o) => !me.orbs?.includes(o))
    if (!gone.length) return
    // 저절로 들어올 때는 벤치를 비운 다음에 연다.
    if (phase === 'battle') before = { ...before, units: fillBoard(before) }
    // 진짜 유닛과 겹치지 않는 번호
    let uid = 1e9
    const got = gone.map((orb): Got => {
      const { player, nextUid, sold } = openOrb(before, orb, { ...pool }, uid)
      before = player
      uid = nextUid
      return { key: count.current++, orb, sold }
    })
    setList((l) => [...l, ...got])
    const id = setTimeout(() => setList((l) => l.filter((g) => !got.includes(g))), SHOW)
    timers.current.push(id)
  }, [me, pool, phase])
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  return (
    <ul className="loot" role="status" aria-atomic="false" aria-label="구체에서 나온 것">
      {list.map(({ key, orb, sold }) => (
        <li key={key} data-look={orb.look}>
          {orb.gold > 0 && (
            <span>
              <Coin /> {orb.gold}골드
            </span>
          )}
          {orb.units.map((id, i) => (
            <span key={i}>
              <Portrait defId={id} star={1} /> {unitDef(id).names[0]}
              {sold.includes(i) && <small>{unitDef(id).cost}골드로 받음</small>}
            </span>
          ))}
          {orb.items.map((item, i) => (
            <span key={i}>
              <ItemTile item={item} /> {itemName(item)}
            </span>
          ))}
          {orb.removers > 0 && (
            <span>
              <RemoverTile /> {REMOVER_NAME}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
