import { SYNERGIES, TYPES } from '../data/synergies'
import { UNITS } from '../data/units'
import { TypeIcon } from '../ui/bits'
import { Faces, Tiers } from './Pokemon'

export function Synergy() {
  return (
    <main>
      <h1 tabIndex={-1}>시너지</h1>
      <p className="lead">같은 타입의 서로 다른 포켓몬을 숫자만큼 보드에 세우면 그 효과가 켜집니다.</p>
      <nav className="picks" aria-label="타입으로 가기">
        {TYPES.map((t) => <a key={t} href={`#/synergy/${t}`} onClick={() => document.getElementById(t)?.scrollIntoView()}><TypeIcon type={t} />{SYNERGIES[t].name}</a>)}
      </nav>
      {TYPES.map((t) => {
        const units = UNITS.filter((u) => u.types.includes(t))
        return (
          <section key={t} id={t} className="synergy" aria-labelledby={`${t}-name`}>
            <h2 id={`${t}-name`} tabIndex={-1}><TypeIcon type={t} />{SYNERGIES[t].name} <small>{units.length}마리</small></h2>
            <Tiers type={t} />
            <Faces units={units} />
          </section>
        )
      })}
    </main>
  )
}
