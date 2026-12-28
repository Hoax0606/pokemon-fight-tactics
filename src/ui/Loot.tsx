import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { REMOVER_NAME, itemName } from '../data/items'
import { unitDef } from '../data/units'
import { fillBoard } from '../game/match'
import { openOrb } from '../game/orbs'
import type { MatchState, Player } from '../game/types'
import { ItemTile, RemoverTile } from './Items'
import { Coin, Portrait } from './bits'

interface Gain {
  text: string
  art: ReactNode
  /** 가방으로 날아간다. */
  bag?: boolean
}
interface Float extends Gain {
  key: number
  style: CSSProperties
}
const SHOW = 1300
/** 한꺼번에 받을 때 하나씩 띄우는 간격(ms) */
const GAP = 130

const coins = (n: number): Gain => ({ text: `${n}골드`, art: <><Coin /> +{n}</> })

/** 주운 것. 골드와 포켓몬은 트레이너 머리 위에 떠오르고, 아이템은 가방으로 날아간다. */
export function Loot({ me, match: { pool, phase } }: { me: Player; match: MatchState }) {
  const [floats, setFloats] = useState<Float[]>([])
  const [said, setSaid] = useState({ key: 0, text: '' })
  const root = useRef<HTMLDivElement>(null)
  const last = useRef({ me, phase })
  const count = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    let before = last.current.me
    // 전투가 시작되면 남은 것이 저절로 들어온다. 그때는 벤치를 비운 다음에 연다.
    const swept = phase === 'battle' && last.current.phase === 'prep'
    last.current = { me, phase }
    // 싸우는 중에 아이템을 주면 아직 떨어지지 않은 구체의 때가 바뀐다. 쓰러뜨리지 못한 것은 받지 않고 사라진다.
    const gone = (before.orbs ?? []).filter((o) => o.t !== Infinity && !me.orbs?.some((n) => n === o || (!swept && n.id === o.id)))
    if (!gone.length) return
    if (swept) before = { ...before, units: fillBoard(before) }
    // 진짜 유닛과 겹치지 않는 번호
    let uid = 1e9
    let gold = 0
    const things = gone.flatMap((orb): Gain[] => {
      // 저절로 열린 구체의 골드는 바닥에 떨어졌고, 아직 받은 것이 아니다.
      const got = swept || orb.look === 'loose' ? orb : { ...orb, gold: 0 }
      const { player, nextUid, sold } = openOrb(before, got, { ...pool }, uid, phase === 'battle' && !swept)
      before = player
      uid = nextUid
      gold += got.gold
      return [
        ...got.units.map((id, i): Gain => {
          const { names, cost } = unitDef(id)
          if (sold.includes(i)) return { text: `${names[0]} 대신 ${cost}골드`, art: <><Portrait defId={id} star={1} /> <Coin /> +{cost}</> }
          return { text: names[0], art: <><Portrait defId={id} star={1} /> {names[0]}</> }
        }),
        ...got.items.map((item): Gain => ({ text: itemName(item), art: <ItemTile item={item} />, bag: true })),
        ...(got.removers ? [{ text: REMOVER_NAME, art: <RemoverTile />, bag: true }] : []),
      ]
    })
    const gains = [...(gold ? [coins(gold)] : []), ...things]
    if (!gains.length) return
    const box = root.current!.getBoundingClientRect()
    const head = document.querySelector('.trainer-tag:not([data-foe="true"])')?.getBoundingClientRect() ?? box
    const slot = [...document.querySelectorAll('.items > ul button')].at(-1)?.getBoundingClientRect() ?? box
    const [x, y] = [head.x - box.x, head.y - box.y - 36]
    // 머리 위에 뜨는 것은 한꺼번에 받아도 겹치지 않게 위로 쌓는다.
    let row = 0
    const fresh = gains.map((g, i): Float => ({
      ...g,
      key: count.current++,
      style: { left: x, top: g.bag ? y : y - 36 * row++, animationDelay: `${i * GAP}ms`, ['--dx' as string]: `${slot.x + slot.width / 2 - box.x - x}px`, ['--dy' as string]: `${slot.y + slot.height / 2 - box.y - y}px` },
    }))
    setSaid({ key: count.current, text: `받음: ${gains.map((g) => g.text).join(', ')}` })
    setFloats((l) => [...l, ...fresh])
    timers.current.push(setTimeout(() => setFloats((l) => l.filter((f) => !fresh.includes(f))), SHOW + gains.length * GAP))
  }, [me, pool, phase])
  return (
    <div ref={root} className="loot">
      {/* 같은 것을 이어서 받아도 다시 읽히게 새로 만든다. */}
      <p className="sr" role="status"><span key={said.key}>{said.text}</span></p>
      {floats.map(({ key, art, bag, style }) => (
        <span key={key} data-bag={!!bag} style={style} aria-hidden="true">
          {art}
        </span>
      ))}
    </div>
  )
}
