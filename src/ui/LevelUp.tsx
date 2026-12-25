import { useState } from 'react'
import { CONFIG } from '../data/config'

/** 레벨이 오르면 한 번 번쩍이며 알린다. */
export function LevelUp({ level }: { level: number }) {
  const [seen, setSeen] = useState(level)
  const [up, setUp] = useState<number | null>(null)
  if (seen !== level) {
    setSeen(level)
    setUp(level > seen ? level : null)
  }
  if (up === null) return null
  return (
    <div key={up} className="level-up" role="status" onAnimationEnd={(e) => e.target === e.currentTarget && setUp(null)}>
      <i />
      <p>
        레벨 업! <b>{up}</b>
        <small>{up}마리까지 배치{CONFIG.odds[up - 1][4] > CONFIG.odds[up - 2][4] ? ` · 5코스트 ${CONFIG.odds[up - 1][4]}%` : ''}</small>
      </p>
    </div>
  )
}
