import { SHINY_URLS } from '../board/sheets'
import { unitDef } from '../data/units'
import { Sprite } from '../site/Sprite'
import { type CSSProperties, type MouseEvent, useEffect, useRef, useState } from 'react'
import type { AccountView, Bought } from '../account/account'
import { account } from '../account/useAccount'
import stardust from '../assets/stardust.png'
import { trainerFace } from '../board/trainerSheets'
import { type Good, GOODS, MAP_NAMES } from '../data/shop'
import { STARTERS, TRAINERS, type TrainerId } from '../data/trainers'
import { TOOLS } from '../dev/tools'
import { type Shop, type Wear, balance, owns, uses, wearing, worn } from '../save/shop'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon } from './LobbyIcon'
import { Portrait } from './Profile'

const num = (n: number) => n.toLocaleString('ko-KR')

/** 별의모래 그림과 수 */
export const Dust = ({ n, plus = false, short = false }: { n: number; plus?: boolean; short?: boolean }) => (
  <span className="dust">
    <img src={stardust} alt="별의모래" width={32} height={32} draggable={false} />
    {plus && '+'}
    {num(n)}
    {short && ' 부족'}
  </span>
)

/** 상점 화면의 머리. 뒤로 단추와 바탕은 Title 의 Page 가 그린다. */
export const marketHead = (user: AccountView) => ({
  title: '상점',
  action: (
    <span className="purse">
      {TOOLS && (user.state === 'guest' || user.state === 'off') && <button onClick={() => account.give(1000)}>시험용 +1,000</button>}
      <Dust n={balance(user.shop)} />
    </span>
  ),
})

const SAID: Record<Bought, string> = {
  ok: '샀습니다.',
  owned: '이미 가지고 있습니다.',
  poor: '그사이 별의모래가 바뀌어 모자랍니다.',
  off: '사지 못했습니다. 별의모래는 그대로입니다. 잠시 뒤에 다시 해 주세요.',
  lost: '샀는지 확인하지 못했습니다. 다시 연결되면 여기에 보입니다.',
}

const AISLES = [
  { id: 'trainer', name: '트레이너', icon: 'trainer' },
  { id: 'map', name: '맵', icon: 'map' },
  { id: 'shiny', name: '이로치', icon: 'shiny' },
] as const
export type Aisle = Good['kind']

/** 왼쪽에서 종류를 고른다. */
export function Aisles({ at, onPick }: { at: Aisle; onPick: (a: Aisle) => void }) {
  return (
    <ul className="aisles" aria-label="종류">
      {AISLES.map((a) => (
        <li key={a.name}>
          <button aria-pressed={a.id === at} onClick={() => onPick(a.id)}>
            <LobbyIcon name={a.icon} width={48} />
            <b>{a.name}</b>
          </button>
        </li>
      ))}
    </ul>
  )
}

const MAP_SHOTS = import.meta.glob<string>('../assets/maps/*.webp', { eager: true, query: '?url', import: 'default' })
/** 맨 앞의 큰 칸에 거는 트레이너 */
const FRONT: TrainerId = 'heroine'

interface Ware {
  aisle: Aisle
  /** 트레이너, 맵, 계열의 이름표 */
  key: string
  name: string
  /** 처음부터 가진 것은 파는 것이 아니라 null */
  id: string | null
  price: number
  art: CSSProperties
  has: (shop: Shop) => boolean
}

const artOf = (aisle: Aisle, key: string) =>
  aisle === 'map' ? MAP_SHOTS[`../assets/maps/${key}.webp`]
  : aisle === 'shiny' ? SHINY_URLS[`${unitDef(key).dex[2]}-face`]
  : trainerFace(key as TrainerId)

/** 파는 것과 처음부터 가진 것 */
export function waresOf(aisle: Aisle, first: TrainerId | null): Ware[] {
  const mine = first ?? STARTERS[0]
  const ware = (key: string, name: string, id: string | null, price: number): Ware => ({
    aisle, key, name, id, price,
    art: { ['--art' as string]: `url("${artOf(aisle, key)}")` },
    has: (shop) => !id || owns(shop, id),
  })
  const sold = GOODS.filter((g) => g.kind === aisle).map((g) => ware(g.id.slice(aisle.length + 1), g.name, g.id, g.price))
  if (aisle === 'shiny') return sold
  if (aisle === 'map') return [...sold, ware('road', MAP_NAMES.road, null, 0)]
  return [...sold.sort((a, b) => +(b.key === FRONT) - +(a.key === FRONT)), ware(mine, TRAINERS.find((t) => t.id === mine)!.name, null, 0)]
}

/** 처음 고른 트레이너는 null 로 적는다. */
export const put = (wear: Wear, { aisle, id, key }: Ware): Wear => wearing(wear, aisle, aisle === 'trainer' && !id ? null : key)

interface MarketProps {
  user: AccountView
  /** 처음 고른 트레이너 */
  first: TrainerId | null
  wear: Wear
  onWear: (w: Wear) => void
}

/** 별의모래로 사고, 가진 것을 쓴다. 왼쪽은 종류, 오른쪽은 그림이 칸을 채우는 상품이다. */
export function Market({ user, first, wear, onWear }: MarketProps) {
  const [aisle, setAisle] = useState<Aisle>('trainer')
  const now = worn(user.shop, wear, first)
  const using = (g: Ware) => uses(now, g.aisle, g.key)
  const [open, setOpen] = useState<{ ware: Ware; at: number } | null>(null)

  return (
    <div className="market">
      <Aisles at={aisle} onPick={setAisle} />
      <ul className="wares" key={aisle} data-aisle={aisle} aria-label="상품">
        {waresOf(aisle, first).map((g) => {
          const has = g.has(user.shop)
          return (
            <li key={g.key} data-state={using(g) ? 'using' : has ? 'owned' : g.price > balance(user.shop) ? 'short' : 'sale'}>
              <button onClick={(e) => setOpen({ ware: g, at: e.timeStamp })}>
                <span className="art" style={g.art} />
                <b>{g.name}</b>
                {has ? (
                  <small>
                    <LobbyIcon name="check" width={20} />
                    {using(g) ? '쓰는 중' : '보유 중'}
                  </small>
                ) : (
                  <Dust n={g.price} short={g.price > balance(user.shop)} />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {open && (
        <Counter
          user={user}
          ware={open.ware}
          since={open.at}
          has={open.ware.has(user.shop)}
          using={using(open.ware)}
          onUse={() => onWear(put(wear, open.ware))}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

/** 원래 색과 이로치를 진화 단계마다 나란히 보인다. */
function Colors({ defId }: { defId: string }) {
  const { dex, names } = unitDef(defId)
  const stages = ([1, 2, 3] as const).filter((star) => dex.indexOf(dex[star - 1]) === star - 1)
  return (
    <div className="colors">
      {[false, true].map((shiny) => (
        <figure key={String(shiny)}>
          <div role="img" aria-label={`${stages.map((star) => names[star - 1]).join(', ')} ${shiny ? '이로치' : '원래 색'}`}>
            {stages.map((star) => (
              <Sprite key={star} defId={defId} star={star} shiny={shiny} />
            ))}
          </div>
          <figcaption>{shiny ? '이로치' : '원래 색'}</figcaption>
        </figure>
      ))}
    </div>
  )
}

interface CounterProps {
  user: AccountView
  ware: Ware
  /** 이 창을 연 때 */
  since: number
  has: boolean
  using: boolean
  onUse: () => void
  onClose: () => void
}

/** 고른 것을 크게 보고 사거나 쓰는 창 */
function Counter({ user, ware, since, has, using, onUse, onClose }: CounterProps) {
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Bought | null>(null)
  const short = ware.price - balance(user.shop)
  const cut = user.state === 'offline' || user.state === 'loading'

  // 사고 나면 단추가 쓰기로 바뀐다. 그 자리의 단추로 초점을 옮긴다.
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (said) (panel.current?.querySelector<HTMLElement>('button') ?? panel.current?.querySelector('p'))?.focus()
  }, [said])

  const buy = async (e: MouseEvent) => {
    // 칸을 빠르게 두 번 누르면 두 번째가 이 단추에 닿는다. 잠깐 받지 않는다. 키보드로 누르면 detail 이 0이다.
    if (busy || (e.detail > 0 && e.timeStamp - since < 500)) return
    setBusy(true)
    setSaid(null)
    setSaid(await account.buy(ware.id!))
    setBusy(false)
  }
  // 확인하지 못했다가 다시 읽어 보니 산 것이면 단추가 말해 준다.
  const note = said && !(has && said === 'lost') ? SAID[said] : has ? '' : user.state === 'loading' ? '불러오는 중입니다.' : cut ? '인터넷에 연결되면 살 수 있습니다.' : short > 0 ? `별의모래 ${num(short)}이 더 필요합니다.` : ''

  return (
    <LobbyDialog title={ware.name} className={`counter ${ware.aisle}`} describedBy="counter-note" onClose={onClose}>
      {ware.aisle === 'shiny' ? <Colors defId={ware.key} /> : <div className="art" role="img" aria-label={`${ware.name} 그림`} style={ware.art} />}
      <div ref={panel}>
        {ware.aisle === 'trainer' && (
          <div className="stand">
            {/* 직접 그린 기본 둘은 몸이 칸을 거의 채우고, 나머지는 머리 위가 비어 있어 배율을 달리해 키를 맞춘다. */}
            <Portrait look={ware.key as TrainerId} scale={ware.id ? 7 : 6} walking />
          </div>
        )}
        <p id="counter-note" role="status" tabIndex={-1}>
          {note}
        </p>
        {has ? (
          <button
            className="main"
            aria-disabled={using && ware.aisle !== 'shiny'}
            onClick={() => {
              if (using && ware.aisle !== 'shiny') return
              setSaid(null)
              onUse()
            }}
          >
            {!using ? '쓰기' : ware.aisle === 'shiny' ? '그만 쓰기' : '쓰는 중'}
          </button>
        ) : (
          !cut &&
          short <= 0 && (
            <>
              {user.state === 'guest' && <small id="guest">산 것은 새로 가입하면 옮겨집니다. 이미 있는 계정에는 옮겨지지 않습니다.</small>}
              <button className="main" aria-describedby={user.state === 'guest' ? 'guest' : undefined} aria-disabled={busy} onClick={(e) => void buy(e)}>
                {busy ? '사는 중' : <>별의모래 {num(ware.price)}으로 사기</>}
              </button>
            </>
          )
        )}
      </div>
    </LobbyDialog>
  )
}
