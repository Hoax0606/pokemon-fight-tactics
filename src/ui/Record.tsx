import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import { tierOf, typesOf } from '../game/synergy'
import type { TypeId } from '../game/types'
import { KEPT, type Career, type Game, totals } from '../save/career'
import { Portrait, Stars, TypeIcon } from './bits'

const day = new Intl.DateTimeFormat('ko', { month: 'long', day: 'numeric' })
const round = (n: number, digits = 0) => n.toFixed(digits)

/** 켜진 시너지 */
export function TypesOf({ ids }: { ids: string[] }) {
  const types = (Object.entries(typesOf(ids)) as [TypeId, number][])
    .map(([type, count]) => ({ type, count, tier: tierOf(type, count) }))
    .filter((t) => t.tier > 0)
    .sort((a, b) => b.tier - a.tier || b.count - a.count)
  return (
    <ul className="record-types" aria-label="켜진 시너지">
      {types.map(({ type, count }) => (
        <li key={type} title={SYNERGIES[type].name}>
          <TypeIcon type={type} />
          <span className="sr">{SYNERGIES[type].name}</span> {count}
        </li>
      ))}
    </ul>
  )
}

function Row({ place, at, team }: Game) {
  return (
    <li data-top={place <= 4}>
      <div>
        <b>{place}위</b>
        <time dateTime={new Date(at).toISOString()}>{day.format(at)}</time>
      </div>
      <ul className="record-team" aria-label="마지막 팀">
        {team.map(([id, star], i) => (
          <li key={i} className={`cost-${unitDef(id).cost}`} title={unitDef(id).names[star - 1]}>
            <Portrait defId={id} star={star} />
            {star > 1 && <Stars count={star} />}
            <span className="sr">
              {unitDef(id).names[star - 1]} {star}성
            </span>
          </li>
        ))}
        {!team.length && <li className="none">보드가 비어 있었습니다</li>}
      </ul>
      <TypesOf ids={team.map(([id]) => id)} />
    </li>
  )
}

/** 프로필의 전적. 위는 모든 판의 합, 아래는 최근 판이다. */
export function Record({ career }: { career: Career }) {
  const { games, average, wins, top4 } = totals(career)
  if (!games) return <p className="record-none">아직 끝낸 판이 없습니다.</p>
  return (
    <section className="record" aria-label="전적">
      <dl>
        {[
          ['판', `${games}`],
          ['평균 순위', `${round(average, 1)}위`],
          ['1위', `${wins}번`],
          ['4위 안', `${round(top4 * 100)}%`],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>최근 판</h3>
      <ol>
        {career.recent.slice(0, KEPT).map((g) => (
          <Row key={g.at} {...g} />
        ))}
      </ol>
    </section>
  )
}
