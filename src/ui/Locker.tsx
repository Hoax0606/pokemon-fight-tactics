import { useState } from 'react'
import type { AccountView } from '../account/account'
import type { TrainerId } from '../data/trainers'
import { type Wear, uses, worn } from '../save/shop'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon } from './LobbyIcon'
import { Aisles, type Aisle, put, waresOf } from './Market'

interface Props {
  user: AccountView
  /** 처음 고른 트레이너 */
  first: TrainerId | null
  wear: Wear
  onWear: (w: Wear) => void
  onShop: () => void
  onClose: () => void
}

/** 가진 것 가운데 다음 판에 쓸 것을 고르는 창. 누르면 바로 바뀐다. */
export function Locker({ user, first, wear, onWear, onShop, onClose }: Props) {
  const [aisle, setAisle] = useState<Aisle>('trainer')
  const now = worn(user.shop, wear, first)
  const has = waresOf(aisle, first).filter((g) => g.has(user.shop))
  return (
    <LobbyDialog title="꾸미기" className="locker" onClose={onClose}>
      <Aisles at={aisle} onPick={setAisle} />
      <ul className="wares" data-aisle={aisle} aria-label="가진 것">
        {!has.length && <li className="none">가진 이로치가 없습니다.</li>}
        {has
          .map((g) => ({ ...g, using: uses(now, g.aisle, g.key) }))
          .map((g) => (
            <li key={g.key} data-state={g.using ? 'using' : 'owned'}>
              <button aria-pressed={g.using} onClick={() => (g.using && aisle !== 'shiny') || onWear(put(wear, g))}>
                <span className="art" style={g.art} />
                <b>{g.name}</b>
                <small aria-hidden="true">
                  {g.using && (
                    <>
                      <LobbyIcon name="check" width={20} />
                      쓰는 중
                    </>
                  )}
                </small>
              </button>
            </li>
          ))}
      </ul>
      <button className="to-shop" onClick={onShop}>
        상점
      </button>
    </LobbyDialog>
  )
}
