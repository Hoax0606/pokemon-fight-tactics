import { FACE, FACE_SIZE, SHEET_URLS, faceAt } from '../board/sheets'
import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import type { Star, TypeId } from '../game/types'

const PATHS = {
  reroll: 'M20 12a8 8 0 1 1-2.4-5.7M20 3v5h-5',
  up: 'M5 12l7-7 7 7M5 19l7-7 7 7',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 1.7 2C11 9 10.5 6 12 3Z',
  close: 'M6 6l12 12M18 6 6 18',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** 가운데에 몬스터볼을 새긴 금화 */
export function Coin() {
  return (
    <svg className="coin" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#ffd34d" stroke="#8a5310" strokeWidth="1.6" />
      <path d="M3.5 10a6.5 6.5 0 0 1 13 0Z" fill="#e07b1c" />
      <path d="M3.5 10h13" stroke="#8a5310" strokeWidth="1.7" />
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="#8a5310" strokeWidth="1.3" />
      <circle cx="10" cy="10" r="2.4" fill="#fff6cf" stroke="#8a5310" strokeWidth="1.5" />
    </svg>
  )
}

export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" data-count={count} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20">
          <path d="M10 1.500l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.800l6-.8Z" />
        </svg>
      ))}
    </span>
  )
}

/** 몇 성인지 알려 주는 볼. 1성 몬스터볼, 2성 슈퍼볼, 3성 하이퍼볼 */
const BALL = {
  1: { top: '#e5453b', mark: null },
  2: { top: '#3478d8', mark: 'M3 5.5 7 9M17 5.5 13 9' },
  3: { top: '#33343c', mark: 'M6.5 3.500V9M13.5 3.500V9' },
}
export function Ball({ star }: { star: Star }) {
  const { top, mark } = BALL[star]
  return (
    <svg className="ball" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#fff" />
      <path d="M1 10a9 9 0 0 1 18 0Z" fill={top} />
      {mark && <path d={mark} stroke={star === 2 ? '#ff5d52' : '#ffd23c'} strokeWidth="2.6" />}
      <path d="M1 10h18" stroke="#14201d" strokeWidth="2" />
      <circle cx="10" cy="10" r="9" fill="none" stroke="#14201d" strokeWidth="2" />
      <circle cx="10" cy="10" r="2.8" fill="#fff" stroke="#14201d" strokeWidth="1.8" />
    </svg>
  )
}

export const reachOf = (range: number) => (range === 1 ? '근거리' : '원거리')

const TYPE_ICONS = import.meta.glob<string>('../assets/types/*.svg', { eager: true, query: '?url', import: 'default' })
export function TypeIcon({ type }: { type: TypeId }) {
  return <img className="type-icon" src={TYPE_ICONS[`../assets/types/${type}.svg`]} alt="" draggable={false} />
}

export function TypeChip({ type }: { type: TypeId }) {
  return (
    <span className="chip">
      <TypeIcon type={type} />
      {SYNERGIES[type].name}
    </span>
  )
}

/** 얼굴 초상화. 칸이 정사각형이 아니면 채우고 넘치는 쪽을 자른다. */
/** 상점 카드 그림의 너비. 얼굴은 오른쪽 끝에 놓인다. */
const WIDE = 80
/**
 * 초상화의 하늘을 옆으로 넓혀 카드 전체를 한 장면으로 채운다.
 * 하늘색과 띠의 높이는 초상화와 같아서 이음매가 보이지 않는다.
 */
export function CardArt({ defId }: { defId: string }) {
  const [x, y] = faceAt(unitDef(defId).dex[0])
  return (
    <svg className="card-art" viewBox={`0 0 ${WIDE} ${FACE}`} preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="face-edge">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.16" stopColor="#fff" />
        </linearGradient>
        <mask id="face-fade" maskUnits="userSpaceOnUse" x={WIDE - FACE} y="0" width={FACE} height={FACE}>
          <rect x={WIDE - FACE} width={FACE} height={FACE} fill="url(#face-edge)" />
        </mask>
      </defs>
      <g shapeRendering="crispEdges">
        <rect width={WIDE} height="9" fill="#77c7d7" />
        <rect y="8" width={WIDE} height="11" fill="#b2ddc9" />
        <rect y="18" width={WIDE} height="22" fill="#d7f9bc" />
      </g>
      <g mask="url(#face-fade)">
        <svg x={WIDE - FACE} width={FACE} height={FACE} viewBox={`${x} ${y} ${FACE} ${FACE}`}>
          <image href={SHEET_URLS.faces} width={FACE_SIZE[0]} height={FACE_SIZE[1]} />
        </svg>
      </g>
    </svg>
  )
}

export function Portrait({ defId, star }: { defId: string; star: Star }) {
  const [x, y] = faceAt(unitDef(defId).dex[star - 1])
  return (
    <svg className="portrait" viewBox={`0 0 ${FACE} ${FACE}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <svg width={FACE} height={FACE} viewBox={`${x} ${y} ${FACE} ${FACE}`}>
        <image href={SHEET_URLS.faces} width={FACE_SIZE[0]} height={FACE_SIZE[1]} />
      </svg>
    </svg>
  )
}
