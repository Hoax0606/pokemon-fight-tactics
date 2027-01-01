import { PASS, rewardAt } from '../data/pass'
import { type Good, GOODS, SHOP } from '../data/shop'
import { STARTERS, type TrainerId, checkTrainer } from '../data/trainers'
import type { Done } from './career'
import { type Pass, waiting } from './pass'

/** 계정에 남기는 것. 남은 별의모래는 여기서 계산한다. 따로 적어 두면 두 곳의 것을 합칠 때 쓴 것이 되살아난다. */
export interface Shop {
  /** 판으로 받은 별의모래를 모두 더한 것 */
  dust: number
  /** 가진 것과 낸 값. 하트비늘로 산 것은 'dust' 대신 그 시즌의 번호다. */
  owned: Record<string, [price: number, paid: 'dust' | number]>
}
export const NO_SHOP: Shop = { dust: 0, owned: {} }

/** 기권한 판은 받지 않는다. */
export const addDust = (shop: Shop, games: Done[]): Shop => ({ ...shop, dust: games.reduce((sum, { place, did }) => sum + (did ? SHOP.place[place - 1] : 0), shop.dust) })

const levels = ({ got }: Pass, reward: string) => Array.from({ length: got }, (_, i) => rewardAt(i + 1)).filter((r) => r === reward).length
const spent = ({ owned }: Shop, by: 'dust' | number) => Object.values(owned).reduce((sum, [price, paid]) => sum + (paid === by ? price : 0), 0)

/** 남은 별의모래. 패스에서 받은 것은 받은 단계로 계산한다. */
export const balance = (shop: Shop, pass: Pass): number => Math.max(0, shop.dust + levels(pass, 'dust') * PASS.dust - spent(shop, 'dust'))
/** 남은 하트비늘. 이번 시즌에 받고 쓴 것만 센다. */
export const scales = (shop: Shop, pass: Pass): number => Math.max(0, levels(pass, 'scale') * PASS.scales - spent(shop, pass.season))

export const owns = (shop: Shop, id: string): boolean => Object.hasOwn(shop.owned, id)

/** 팔지 않거나, 이미 가졌거나, 모자라면 null */
export function buy(shop: Shop, pass: Pass, id: string): Shop | null {
  const good = GOODS.find((g) => g.id === id)
  if (!good || good.pay === 'gift' || owns(shop, id)) return null
  const dust = good.pay === 'dust'
  if ((dust ? balance : scales)(shop, pass) < good.price) return null
  return { ...shop, owned: { ...shop.owned, [id]: [good.price, dust ? 'dust' : pass.season] } }
}

/** 오른 단계까지 모두 받는다. 받을 것이 없으면 null. 이미 산 것은 낸 값을 그대로 둔다. */
export function claim(shop: Shop, pass: Pass): { shop: Shop; pass: Pass } | null {
  const n = waiting(pass)
  if (!n) return null
  const gifts = Array.from({ length: n }, (_, i) => rewardAt(pass.got + i + 1)).filter((r) => r.includes(':'))
  return {
    shop: { ...shop, owned: { ...Object.fromEntries(gifts.map((id) => [id, [0, pass.season]])), ...shop.owned } },
    pass: { ...pass, got: pass.got + n },
  }
}

const isCount = (n: unknown) => Number.isInteger(n) && (n as number) >= 0

/** 모르는 물건도 남긴다. 옛 탭이 새 물건을 모르거나, 명단에서 빠진 포켓몬일 수 있다. */
export function checkShop(raw: unknown): Shop {
  const s = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Partial<Shop>
  const owned = s.owned && typeof s.owned === 'object' ? Object.entries(s.owned) : []
  return {
    ...s,
    dust: isCount(s.dust) ? s.dust! : 0,
    owned: Object.fromEntries(owned.filter(([, v]) => Array.isArray(v) && isCount(v[0]) && (v[1] === 'dust' || isCount(v[1])))),
  }
}

/** 고른 꾸미기. 단축키처럼 마지막에 바꾼 것이 남는다. */
export interface Wear {
  /** null 이면 처음 고른 트레이너 */
  trainer: string | null
  map: string
  /** 이로치로 보일 계열 */
  shinies: string[]
  /** 프로필 아이콘, 칭호, 내 이자 받침대의 조각상. null 이면 처음 모습이다. */
  face: string | null
  title: string | null
  statue: string | null
}
export const NO_WEAR: Wear = { trainer: null, map: 'road', shinies: [], face: null, title: null, statue: null }

/** 모르는 이름은 남긴다. 보일 때만 worn 이 거른다. */
export function checkWear(raw: unknown): Wear {
  const w = raw as Partial<Wear> | null | undefined
  const text = (v: unknown): v is string => typeof v === 'string'
  const one = (v: unknown) => (text(v) ? v : null)
  return {
    trainer: one(w?.trainer),
    map: text(w?.map) ? w.map : NO_WEAR.map,
    shinies: Array.isArray(w?.shinies) ? [...new Set(w.shinies.filter(text))] : [],
    face: one(w?.face),
    title: one(w?.title),
    statue: one(w?.statue),
  }
}

export interface Worn extends Wear {
  trainer: TrainerId
}
/** 이로치가 아니면 하나로 바꾸고, 이로치는 누를 때마다 켜고 끈다. */
export const wearing = (wear: Wear, kind: Good['kind'], key: string | null): Wear =>
  kind !== 'shiny' ? { ...wear, [kind]: key }
  : { ...wear, shinies: wear.shinies.includes(key!) ? wear.shinies.filter((id) => id !== key) : [...wear.shinies, key!] }
/** key 가 비었으면 처음 모습이다. */
export const uses = (now: Worn, kind: Good['kind'], key: string): boolean => (kind === 'shiny' ? now.shinies.includes(key) : (now[kind] ?? '') === key)

/** 가졌고 이 버전이 아는 것이면 그대로, 아니면 null */
const having = (shop: Shop, kind: Good['kind'], key: string | null) => (owns(shop, `${kind}:${key}`) && GOODS.some((g) => g.id === `${kind}:${key}`) ? key : null)

/** 정말 가진 것만 남긴 모습. first 는 처음 고른 트레이너다. */
export const worn = (shop: Shop, wear: Wear, first: TrainerId | null): Worn => ({
  trainer: (owns(shop, `trainer:${wear.trainer}`) && checkTrainer(wear.trainer)) || first || STARTERS[0],
  map: owns(shop, `map:${wear.map}`) ? wear.map : NO_WEAR.map,
  shinies: wear.shinies.filter((id) => owns(shop, `shiny:${id}`)),
  face: having(shop, 'face', wear.face),
  title: having(shop, 'title', wear.title),
  statue: having(shop, 'statue', wear.statue),
})
