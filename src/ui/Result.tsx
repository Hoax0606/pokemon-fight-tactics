import { useEffect, useRef } from 'react'
import { ITEM_ART } from '../board/itemArt'
import { stageOf } from '../data/config'
import { itemIcon, itemName } from '../data/items'
import { type TrainerId, trainerOf } from '../data/trainers'
import { unitDef } from '../data/units'
import type { Player } from '../game/types'
import { boardOf } from '../save/career'
import type { Gain } from '../save/pass'
import { Portrait, Stars } from './bits'
import { LobbyIcon } from './LobbyIcon'
import { PassGain } from './Pass'
import { PixelIcon } from './PixelIcon'
import { nameOf, ranked } from './Players'
import { Portrait as Trainer } from './Profile'
import { TypesOf } from './Record'

/** 마지막 팀. 탈락하면 유닛이 풀로 돌아가므로 그때 남겨 둔 것을 본다. */
export const lastTeam = (p: Player) => boardOf(p.last?.units ?? p.units)

/** place 는 아직 싸우는 사람이면 지금 체력 순서다. */
function Row({ p, place, trainer }: { p: Player; place: number; trainer: TrainerId | null }) {
  const team = lastTeam(p)
  const out = p.last && stageOf(p.last.round)
  return (
    <li data-me={p.human} data-place={place}>
      <b className="place">{place}</b>
      <Trainer look={trainerOf(p.id, trainer)} scale={2} />
      <div className="who">
        <b>{nameOf(p)}</b>
        <span>레벨 {p.level}</span>
      </div>
      <ul className="record-team" aria-label="마지막 팀">
        {team.map(({ uid, defId, star, items }) => (
          <li key={uid} className={`cost-${unitDef(defId).cost}`} title={[unitDef(defId).names[star - 1], ...items.map((i) => itemName(i))].join('\n')}>
            <Portrait defId={defId} star={star} />
            {star > 1 && <Stars count={star} />}
            <span className="held">
              {items.map((item, i) => (
                <img key={i} src={ITEM_ART[itemIcon(item)]} alt={itemName(item)} draggable={false} />
              ))}
            </span>
            <span className="sr">
              {unitDef(defId).names[star - 1]} {star}성
            </span>
          </li>
        ))}
        {!team.length && <li className="sr">보드가 비어 있었습니다</li>}
      </ul>
      <TypesOf ids={team.map((u) => u.defId)} />
      <span className="end">{p.place === 1 ? '우승' : out ? `${out.stage}-${out.step} 탈락` : p.place === null ? '생존 중' : `체력 ${p.hp}`}</span>
    </li>
  )
}

/** 승리나 탈락을 확인하고 판에서 나온 화면. 아직 싸우는 사람은 등수가 없다. */
export function ResultScreen({ players, trainer, gain, onAgain, onHome }: { players: Player[]; trainer: TrainerId | null; gain: Gain | null; onAgain: () => void; onHome: () => void }) {
  const me = players.find((p) => p.human)!
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  const mine = me.place!
  const end = me.last && stageOf(me.last.round)
  return (
    <main className="result" data-place={mine}>
      <h1 ref={title} tabIndex={-1}>
        {mine === 1 ? <PixelIcon name="trophy" /> : <Trainer look={trainerOf(me.id, trainer)} scale={2} />}
        <span>
          {mine}
          <small>위</small>
        </span>
        <em>{`AI 대전${mine === 1 ? ' · 우승!' : end ? ` · ${end.stage}-${end.step} 탈락` : ''}`}</em>
      </h1>
      {gain && <PassGain gain={gain} />}
      <section className="px" aria-label="순위표">
        <div className="px2 record">
          <header aria-hidden="true">
            <span>순위</span>
            <span>플레이어</span>
            <span>팀</span>
            <span>시너지</span>
            <span>결과</span>
          </header>
          <ol>
            {ranked(players).map((p, i) => (
              <Row key={p.id} p={p} place={p.place ?? i + 1} trainer={trainer} />
            ))}
          </ol>
        </div>
      </section>
      <nav>
        <button className="shut" onClick={onHome} aria-label="메인 화면으로" title="메인 화면으로">
          <LobbyIcon name="close" width={20} />
        </button>
        <button className="again" onClick={onAgain}>
          한 판 더
        </button>
      </nav>
    </main>
  )
}
