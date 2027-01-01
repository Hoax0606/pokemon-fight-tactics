import heartScale from '../assets/heart-scale.png'
import { SHEET_URLS, SHINY_URLS, STATUE_URLS } from '../board/sheets'
import { unitDef } from '../data/units'
import { Sprite } from '../site/Sprite'
import { type CSSProperties, type MouseEvent, useEffect, useRef, useState } from 'react'
import type { AccountView, Bought } from '../account/account'
import { account } from '../account/useAccount'
import stardust from '../assets/stardust.png'
import { trainerFace } from '../board/trainerSheets'
import { type Good, GOODS, MAP_NAMES, SEASON } from '../data/shop'
import { STARTERS, TRAINERS, type TrainerId } from '../data/trainers'
import { TOOLS } from '../dev/tools'
import { type Shop, type Wear, type Worn, balance, owns, scales, uses, wearing, worn } from '../save/shop'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon } from './LobbyIcon'
import { Badge, Face, Portrait, iconArt, playerName } from './Profile'

const num = (n: number) => n.toLocaleString('ko-KR')

type Coin = 'dust' | 'scale'
const COIN = { dust: { name: '별의모래', img: stardust }, scale: { name: '하트비늘', img: heartScale } }
const purse = (user: AccountView, coin: Coin) => (coin === 'dust' ? balance : scales)(user.shop, user.pass)

/** 별의모래나 하트비늘의 그림과 수 */
export const Dust = ({ n, coin = 'dust', plus = false, short = false }: { n: number; coin?: Coin; plus?: boolean; short?: boolean }) => (
  <span className="dust">
    <img src={COIN[coin].img} alt={COIN[coin].name} width={32} height={32} draggable={false} />
    {plus && '+'}
    {num(n)}
    {short && ' 부족'}
  </span>
)

/** 상점 화면의 머리. 뒤로 단추와 바탕은 Title 의 Page 가 그린다. */
export const marketHead = (user: AccountView, coin: Coin) => ({
  title: coin === 'dust' ? '상점' : '패스 상점',
  action: (
    <span className="purse">
      {TOOLS && coin === 'dust' && <button onClick={() => void account.ownAll()}>시험용 모두 가지기</button>}
      {TOOLS && coin === 'dust' && (user.state === 'guest' || user.state === 'off') && <button onClick={() => account.give(1000)}>시험용 +1,000</button>}
      <Dust n={purse(user, coin)} coin={coin} />
    </span>
  ),
})

const saidOf = (coin: string): Record<Bought, string> => ({
  ok: '샀습니다.',
  owned: '이미 가지고 있습니다.',
  poor: `그사이 가진 ${coin} 수가 바뀌어 모자랍니다.`,
  off: `사지 못했습니다. 가진 ${coin} 수는 그대로입니다. 잠시 뒤에 다시 해 주세요.`,
  lost: '샀는지 확인하지 못했습니다. 다시 연결되면 여기에 보입니다.',
})

const AISLES = [
  { id: 'trainer', name: '트레이너', icon: 'trainer' },
  { id: 'map', name: '맵', icon: 'map' },
  { id: 'shiny', name: '이로치', icon: 'shiny' },
  { id: 'face', name: '프로필 아이콘', icon: 'face' },
  { id: 'title', name: '칭호', icon: 'badge' },
  { id: 'statue', name: '조각상', icon: 'statue' },
] as const
export type Aisle = Good['kind']

/** 왼쪽에서 종류를 고른다. only 를 주면 그것만 보인다. */
export function Aisles({ at, only, onPick }: { at: Aisle; only?: readonly Aisle[]; onPick: (a: Aisle) => void }) {
  return (
    <ul className="aisles" aria-label="종류">
      {AISLES.filter((a) => !only || only.includes(a.id)).map((a) => (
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
  /** 이름표에서 종류를 뺀 것. 처음 모습은 빈 글자다. */
  key: string
  name: string
  /** 처음부터 가진 것은 null */
  id: string | null
  price: number
  art: CSSProperties
  has: (shop: Shop) => boolean
}

const picture = (url: string) => ({ ['--art' as string]: `url("${url}")` })
const ART: Record<Aisle, (key: string) => CSSProperties> = {
  trainer: (key) => picture(trainerFace(key as TrainerId)),
  map: (key) => picture(MAP_SHOTS[`../assets/maps/${key}.webp`]),
  shiny: (key) => picture(SHINY_URLS[`${unitDef(key).dex[0]}-face`]),
  face: iconArt,
  title: () => ({}),
  statue: (key) => picture(STATUE_URLS[key]),
}

/** 그림까지 있는 것. 시즌 트레이너와 시즌 맵은 그림을 그리면 보인다. */
const drawn = ({ id }: Good) => !(id in SEASON)

const wareOf = (g: Good): Ware => {
  const key = g.id.slice(g.kind.length + 1)
  return { aisle: g.kind, key, name: g.name, id: g.id, price: g.price, art: ART[g.kind](key), has: (shop) => owns(shop, g.id) }
}
/** 누구나 처음부터 가진 모습 */
function startOf(aisle: Aisle, first: TrainerId | null): Ware[] {
  const look = first ?? STARTERS[0]
  const plain = (key: string, name: string, art: CSSProperties): Ware[] => [{ aisle, key, name, id: null, price: 0, art, has: () => true }]
  return {
    trainer: () => plain(look, TRAINERS.find((t) => t.id === look)!.name, ART.trainer(look)),
    map: () => plain('road', MAP_NAMES.road, ART.map('road')),
    shiny: () => [],
    face: () => plain('', '트레이너 얼굴', { backgroundImage: `url("${trainerFace(look)}")`, backgroundSize: '100%' }),
    title: () => plain('', '칭호 없음', {}),
    statue: () => plain('', '나옹', { ...picture(SHEET_URLS.statue), backgroundSize: 'calc(var(--z) * 20px)' }),
  }[aisle]()
}

/** 그 상점에 놓는 것. 일반 상점에는 처음부터 가진 트레이너와 맵도 놓는다. */
const soldFor = (coin: Coin, aisle: Aisle, first: TrainerId | null): Ware[] => {
  const sold = GOODS.filter((g) => g.kind === aisle && g.pay === coin).map(wareOf)
  return sold.length ? [...sold.sort((a, b) => +(b.key === FRONT) - +(a.key === FRONT)), ...(coin === 'dust' ? startOf(aisle, first) : [])] : []
}
/** 가진 것과 처음 모습 */
export const ownedWares = (aisle: Aisle, shop: Shop, first: TrainerId | null): Ware[] => [
  ...GOODS.filter((g) => g.kind === aisle && drawn(g) && owns(shop, g.id)).map(wareOf),
  ...startOf(aisle, first),
]

/** 처음 모습은 null 로 적는다. 맵은 늘 이름을 적는다. */
export const put = (wear: Wear, { aisle, id, key }: Ware): Wear => wearing(wear, aisle, aisle !== 'map' && !id ? null : key)

interface MarketProps {
  user: AccountView
  /** 무엇으로 사는 상점인가. scale 이면 패스 상점이다. */
  coin: Coin
  /** 처음 고른 트레이너 */
  first: TrainerId | null
  wear: Wear
  onWear: (w: Wear) => void
}

/** 사고, 가진 것을 쓴다. 왼쪽은 종류, 오른쪽은 그림이 칸을 채우는 상품이다. */
export function Market({ user, coin, first, wear, onWear }: MarketProps) {
  const aisles = AISLES.map((a) => a.id).filter((id) => soldFor(coin, id, first).length)
  const [aisle, setAisle] = useState<Aisle>(aisles[0])
  const money = purse(user, coin)
  const now = worn(user.shop, wear, first)
  const using = (g: Ware) => uses(now, g.aisle, g.key)
  const [open, setOpen] = useState<{ ware: Ware; at: number } | null>(null)

  return (
    <div className="market">
      <Aisles at={aisle} only={aisles} onPick={setAisle} />
      <ul className="wares" key={aisle} data-aisle={aisle} aria-label="상품">
        {soldFor(coin, aisle, first).map((g) => {
          const has = g.has(user.shop)
          return (
            <li key={g.key} data-state={using(g) ? 'using' : has ? 'owned' : g.price > money ? 'short' : 'sale'}>
              <button onClick={(e) => setOpen({ ware: g, at: e.timeStamp })}>
                <span className="art" style={g.art} />
                <b>{g.name}</b>
                {has ? (
                  <small>
                    <LobbyIcon name="check" width={20} />
                    {using(g) ? '쓰는 중' : '보유 중'}
                  </small>
                ) : (
                  <Dust n={g.price} coin={coin} short={g.price > money} />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {open && (
        <Counter
          user={user}
          coin={coin}
          now={now}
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
  coin: Coin
  /** 지금 쓰는 것 */
  now: Worn
  ware: Ware
  /** 이 창을 연 때 */
  since: number
  has: boolean
  using: boolean
  onUse: () => void
  onClose: () => void
}

/** 고른 것을 크게 보고 사거나 쓰는 창 */
function Counter({ user, coin, now, ware, since, has, using, onUse, onClose }: CounterProps) {
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Bought | null>(null)
  const short = ware.price - purse(user, coin)
  const { name } = COIN[coin]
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
  const note = said && !(has && said === 'lost') ? saidOf(name)[said] : has ? '' : user.state === 'loading' ? '불러오는 중입니다.' : cut ? '인터넷에 연결되면 살 수 있습니다.' : short > 0 ? `${name} ${num(short)}이 더 필요합니다.` : ''

  return (
    <LobbyDialog title={ware.name} className={`counter ${ware.aisle}`} describedBy="counter-note" onClose={onClose}>
      {ware.aisle === 'shiny' ? <Colors defId={ware.key} /> : ware.aisle === 'title' ? (
        <div className="plate">
          <Face look={now.trainer} icon={now.face} />
          <span>
            <Badge title={ware.key} />
            <b>{playerName(user)}</b>
          </span>
        </div>
      ) : <div className="art" role="img" aria-label={`${ware.name} 그림`} style={ware.art} />}
      <div ref={panel}>
        {ware.aisle === 'trainer' && (
          <div className="stand">
            <Portrait look={ware.key as TrainerId} scale={8} walking />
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
                {busy ? '사는 중' : <>{name} {num(ware.price)}으로 사기</>}
              </button>
            </>
          )
        )}
      </div>
    </LobbyDialog>
  )
}
