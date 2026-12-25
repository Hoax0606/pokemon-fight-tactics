import { TYPE_COLORS } from '../board/art'
import { SHEET_URLS, sheetOf } from '../board/sheets'
import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import type { Star, TypeId } from '../game/types'

const PATHS = {
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8.5v7',
  reroll: 'M20 12a8 8 0 1 1-2.4-5.7M20 3v5h-5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.700 2C11 9 10.500 6 12 3Z',
  frost: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500',
  close: 'M6 6l12 12M18 6 6 18',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** 몇 성인지 알려 주는 볼. 1성 몬스터볼, 2성 슈퍼볼, 3성 하이퍼볼 */
const BALL = {
  1: { top: '#e5453b', mark: null },
  2: { top: '#3478d8', mark: 'M3 5.5 7 9M17 5.5 13 9' },
  3: { top: '#33343c', mark: 'M6.500 3.500V9M13.500 3.500V9' },
}
export function Ball({ star }: { star: Star }) {
  const { top, mark } = BALL[star]
  return (
    <svg className="ball" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#fff" />
      <path d="M1 10a9 9 0 0 1 18 0Z" fill={top} />
      {mark && <path d={mark} stroke={star === 2 ? '#ff5d52' : '#ffd23c'} strokeWidth="2.600" />}
      <path d="M1 10h18" stroke="#14201d" strokeWidth="2" />
      <circle cx="10" cy="10" r="9" fill="none" stroke="#14201d" strokeWidth="2" />
      <circle cx="10" cy="10" r="2.800" fill="#fff" stroke="#14201d" strokeWidth="1.800" />
    </svg>
  )
}

export const reachOf = (range: number) => (range === 1 ? '근거리' : '원거리')

export function TypeChip({ type }: { type: TypeId }) {
  return (
    <span className="chip">
      <i style={{ background: TYPE_COLORS[type] }} />
      {SYNERGIES[type].name}
    </span>
  )
}

/** 그림판에서 앞을 보고 선 첫 장만 잘라 보여 준다. */
export function Portrait({ defId, star }: { defId: string; star: Star }) {
  const { size, idle } = sheetOf(defId, star)
  const [x, y, w, h] = idle.rows[0]
  const side = Math.max(w, h, 20) + 2
  return (
    <svg className="portrait" viewBox={`0 0 ${side} ${side}`} aria-hidden="true">
      <svg x={Math.floor((side - w) / 2)} y={side - h - 1} width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}>
        <image href={SHEET_URLS[unitDef(defId).dex[star - 1]]} width={size[0]} height={size[1]} />
      </svg>
    </svg>
  )
}
