import { type Good, GOODS, SHOP } from '../data/shop'
import { STARTERS, type TrainerId, checkTrainer } from '../data/trainers'
import type { Done } from './career'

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

export const balance = ({ dust, owned }: Shop): number => Math.max(0, Object.values(owned).reduce((left, [price, paid]) => left - (paid === 'dust' ? price : 0), dust))

export const owns = (shop: Shop, id: string): boolean => Object.hasOwn(shop.owned, id)

/** 팔지 않거나, 이미 가졌거나, 모자라면 null */
export function buy(shop: Shop, id: string): Shop | null {
  const good = GOODS.find((g) => g.id === id)
  if (!good || owns(shop, id) || balance(shop) < good.price) return null
  return { ...shop, owned: { ...shop.owned, [id]: [good.price, 'dust'] } }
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
}
export const NO_WEAR: Wear = { trainer: null, map: 'road', shinies: [] }

/** 모르는 이름은 남긴다. 보일 때만 worn 이 거른다. */
export function checkWear(raw: unknown): Wear {
  const w = raw as Partial<Wear> | null | undefined
  const text = (v: unknown): v is string => typeof v === 'string'
  return {
    trainer: text(w?.trainer) ? w.trainer : null,
    map: text(w?.map) ? w.map : NO_WEAR.map,
    shinies: Array.isArray(w?.shinies) ? [...new Set(w.shinies.filter(text))] : [],
  }
}

export interface Worn {
  trainer: TrainerId
  map: string
  shinies: string[]
}
/** 트레이너와 맵은 하나로 바꾸고, 이로치는 누를 때마다 켜고 끈다. */
export const wearing = (wear: Wear, kind: Good['kind'], key: string | null): Wear =>
  kind !== 'shiny' ? { ...wear, [kind]: key }
  : { ...wear, shinies: wear.shinies.includes(key!) ? wear.shinies.filter((id) => id !== key) : [...wear.shinies, key!] }
export const uses = (now: Worn, kind: Good['kind'], key: string): boolean => (kind === 'shiny' ? now.shinies.includes(key) : now[kind] === key)

/** 정말 가진 것만 남긴 모습. first 는 처음 고른 트레이너다. */
export const worn = (shop: Shop, wear: Wear, first: TrainerId | null): Worn => ({
  trainer: (owns(shop, `trainer:${wear.trainer}`) && checkTrainer(wear.trainer)) || first || STARTERS[0],
  map: owns(shop, `map:${wear.map}`) ? wear.map : NO_WEAR.map,
  shinies: wear.shinies.filter((id) => owns(shop, `shiny:${id}`)),
})
