import { SYNERGIES, TYPES } from '../data/synergies'
import { UNITS } from '../data/units'
import type { Role, Star, StartStats, TypeId, Unit, UnitDef } from '../game/types'
import { unitStats } from '../game/units'
import { SkillBox } from '../ui/SkillBox'
import { Portrait, Stars, TypeChip, TypeIcon } from '../ui/bits'
import { Sprite } from './Sprite'
import { type Look, findUnits } from './route'

const COSTS = [1, 2, 3, 4, 5]
const STARS: Star[] = [1, 2, 3]
const ROLES: Record<Role, string> = { tank: '방어형', fighter: '근접 공격형', ranged: '원거리 공격형' }
const unitOf = (defId: string, star: Star = 1): Unit => ({ uid: 1, defId, star, items: [], pos: { zone: 'bench', slot: 0 } })

const Types = ({ of }: { of: TypeId[] }) => <span className="types-of">{of.map((t) => <TypeChip key={t} type={t} />)}</span>

/** 이름이 붙은 작은 얼굴들. 누르면 그 포켓몬으로 간다. */
export const Faces = ({ units }: { units: UnitDef[] }) => (
  <ul className="faces">
    {units.map((u) => (
      <li key={u.id} className={`cost-${u.cost}`}>
        <a href={`#/pokemon/${u.id}`}>
          <Portrait defId={u.id} star={3} />
          {u.names[2]}
          <span className="sr">{u.cost}코스트</span>
        </a>
      </li>
    ))}
  </ul>
)

/** 별마다의 단계와 효과 */
export const Tiers = ({ type }: { type: TypeId }) => (
  <ol className="tiers">
    {SYNERGIES[type].tiers.map((n, i) => (
      <li key={n}>
        <b>{n}</b>
        <span>{SYNERGIES[type].text[i]}</span>
      </li>
    ))}
  </ol>
)

export interface ListLook extends Look {
  skills: boolean
}

export function List({ look, set }: { look: ListLook; set: (look: ListLook) => void }) {
  const { skills, type, cost } = look
  const found = findUnits(look)
  return (
    <main>
      <div className="filters">
        <h1 tabIndex={-1}>시즌 1 포켓몬</h1>
        <input type="search" placeholder="포켓몬이나 기술 이름" aria-label="포켓몬이나 기술 이름으로 찾기" value={look.find} onChange={(e) => set({ ...look, find: e.target.value })} />
        <div className="view" role="group" aria-label="보기">
          <button aria-pressed={!skills} onClick={() => set({ ...look, skills: false })}>모아 보기</button>
          <button aria-pressed={skills} onClick={() => set({ ...look, skills: true })}>기술 보기</button>
        </div>
        <div className="picks" role="group" aria-label="코스트">
          {COSTS.map((c) => (
            <button key={c} aria-pressed={cost === c} onClick={() => set({ ...look, cost: cost === c ? null : c })}>{c}코스트</button>
          ))}
        </div>
        <div className="picks" role="group" aria-label="타입">
          {TYPES.map((t) => (
            <button key={t} aria-pressed={type === t} onClick={() => set({ ...look, type: type === t ? null : t })}><TypeIcon type={t} />{SYNERGIES[t].name}</button>
          ))}
        </div>
      </div>
      <p className="sr" role="status">{found.length}마리</p>
      {COSTS.map((c) => {
        const some = found.filter((u) => u.cost === c)
        return some.length > 0 && (
          <section key={c} className={`by-cost cost-${c}`}>
            <h2>{c}코스트 <small>{some.length}마리</small></h2>
            <ul className={skills ? 'rows' : 'cards'}>
              {some.map((u) => (
                <li key={u.id}>
                  <a href={`#/pokemon/${u.id}`}>
                    <Portrait defId={u.id} star={3} />
                    <div className="who">
                      <b>{u.names[2]}</b>
                      {!skills && <small>{u.skill.name}</small>}
                      <Types of={u.types} />
                    </div>
                    {skills && <SkillBox unit={unitOf(u.id)} />}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {found.length === 0 && <p className="none">맞는 포켓몬이 없습니다. 이름이나 고른 코스트, 타입을 바꿔 보세요.</p>}
    </main>
  )
}

const ROWS: [string, (s: Omit<StartStats, 'skillPower'>) => string | number][] = [
  ['체력', (s) => Math.round(s.hp)],
  ['공격', (s) => Math.round(s.atk)],
  ['특공', (s) => Math.round(s.spAtk)],
  ['방어', (s) => Math.round(s.def)],
  ['특방', (s) => Math.round(s.spDef)],
  ['공격 속도', (s) => s.atkSpeed.toFixed(2)],
  ['사거리', (s) => `${s.range}칸`],
  ['급소 확률', (s) => `${Math.round(s.crit * 100)}%`],
  ['기술에 드는 기력', (s) => s.manaMax],
]

export function One({ unit: u }: { unit: UnitDef }) {
  const at = UNITS.indexOf(u)
  const [before, after] = [UNITS[at - 1], UNITS[at + 1]]
  const stats = STARS.map((star) => unitStats(unitOf(u.id, star)))
  return (
    <main className={`one cost-${u.cost}`}>
      <a className="link" href="#/pokemon">포켓몬 목록</a>
      <h1 tabIndex={-1}>{u.names[2]}</h1>
      <p className="facts"><b>{u.cost}코스트</b><Types of={u.types} />{ROLES[u.role]}</p>
      <ol className="line" aria-label="진화">
        {STARS.map((star) => (
          <li key={star}>
            <Sprite defId={u.id} star={star} />
            <Stars count={star} />
            <b>{u.names[star - 1]}</b>
            <span className="sr">{star}성</span>
          </li>
        ))}
      </ol>
      <section>
        <h2>기술</h2>
        <SkillBox unit={unitOf(u.id)} />
        <p className="note">빗금으로 나눈 수치는 1성, 2성, 3성 순서입니다. 괄호 안은 1성일 때의 값입니다.</p>
      </section>
      <section>
        <h2>능력치</h2>
        <table className="stats">
          <thead>
            <tr><th scope="col"><span className="sr">능력치</span></th>{STARS.map((n) => <th key={n} scope="col">{n}성</th>)}</tr>
          </thead>
          <tbody>
            {ROWS.map(([name, read]) => (
              <tr key={name}><th scope="row">{name}</th>{stats.map((s, i) => <td key={i}>{read(s)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>시너지</h2>
        <div className="pair">
          {u.types.map((t) => (
            <div key={t}>
              <h3><a href={`#/synergy/${t}`}><TypeIcon type={t} />{SYNERGIES[t].name}</a></h3>
              <Tiers type={t} />
              <h4>함께 세울 수 있는 {SYNERGIES[t].name} 포켓몬</h4>
              <Faces units={UNITS.filter((x) => x !== u && x.types.includes(t))} />
            </div>
          ))}
        </div>
      </section>
      <nav className="near" aria-label="앞뒤 포켓몬">
        {before ? <a href={`#/pokemon/${before.id}`}><small>이전</small><b>{before.names[2]}</b></a> : <span />}
        {after && <a href={`#/pokemon/${after.id}`}><small>다음</small><b>{after.names[2]}</b></a>}
      </nav>
    </main>
  )
}
