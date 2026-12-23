import { TYPE_COLORS, portrait } from '../board/art'
import { SYNERGIES } from '../data/synergies'
import type { Star, TypeId } from '../game/types'

const PATHS = {
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8.5v7',
  reroll: 'M20 12a8 8 0 1 1-2.4-5.7M20 3v5h-5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  close: 'M6 6l12 12M18 6 6 18',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Stars({ star }: { star: Star }) {
  return (
    <span className="stars" role="img" aria-label={`${star}성`}>
      {Array.from({ length: star }, (_, i) => (
        <svg key={i} viewBox="0 0 10 10" aria-hidden="true">
          <path d="M5 .5 9.5 5 5 9.5.5 5Z" />
        </svg>
      ))}
    </span>
  )
}

export function TypeChip({ type }: { type: TypeId }) {
  return (
    <span className="chip">
      <i style={{ background: TYPE_COLORS[type] }} />
      {SYNERGIES[type].name}
    </span>
  )
}

export function Portrait({ defId, star }: { defId: string; star: Star }) {
  return <img className="portrait" src={portrait(defId, star)} alt="" draggable={false} />
}
