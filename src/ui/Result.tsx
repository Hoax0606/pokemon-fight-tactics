import { useEffect, useRef, useState } from 'react'
import { ITEM_ART } from '../board/itemArt'
import { CONFIG, stageOf } from '../data/config'
import { itemIcon, itemName } from '../data/items'
import { type TrainerId, trainerOf } from '../data/trainers'
import { unitDef } from '../data/units'
import type { Player } from '../game/types'
import { boardOf } from '../save/career'
import { Portrait, Stars } from './bits'
import { LobbyIcon } from './LobbyIcon'
import { PixelIcon } from './PixelIcon'
import { nameOf, ranked } from './Players'
import { Portrait as Trainer } from './Profile'
import { TypesOf } from './Record'

/** 등수만 크게 보이는 시간(ms). 누르면 바로 넘어간다. */
const HOLD = 2200
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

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
        {Array.from({ length: Math.max(0, CONFIG.maxLevel - team.length) }, (_, i) => (
          <li key={`slot${i}`} className="slot" aria-hidden="true" />
        ))}
        {!team.length && <li className="sr">보드가 비어 있었습니다</li>}
      </ul>
      <TypesOf ids={team.map((u) => u.defId)} />
      <span className="end">{out ? `${out.stage}-${out.step} 탈락` : p.place === null ? '생존 중' : `체력 ${p.hp}`}</span>
    </li>
  )
}

/** 판이 끝났거나 탈락해서 나간 화면. 등수를 크게 띄운 다음 순위표를 편다. 아직 싸우는 사람은 등수가 없다. */
export function ResultScreen({ players, trainer, onAgain, onHome }: { players: Player[]; trainer: TrainerId | null; onAgain: () => void; onHome: () => void }) {
  const me = players.find((p) => p.human)!
  // 탈락해서 나왔거나 관전한 사람은 등수를 이미 보았다.
  const watched = players.some((p) => p.place === null || (me.last && p.last && p.last.round > me.last.round))
  const [open, setOpen] = useState(calm.matches || watched)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  useEffect(() => {
    if (open) return
    const show = () => setOpen(true)
    const id = setTimeout(show, HOLD)
    window.addEventListener('keydown', show)
    window.addEventListener('pointerdown', show)
    return () => {
      clearTimeout(id)
      window.removeEventListener('keydown', show)
      window.removeEventListener('pointerdown', show)
    }
  }, [open])
  const mine = me.place!
  const end = me.last && stageOf(me.last.round)
  return (
    <main className="result" data-open={open} data-place={mine}>
      <h1 ref={title} tabIndex={-1}>
        {mine === 1 ? <PixelIcon name="trophy" /> : open && <Trainer look={trainerOf(me.id, trainer)} scale={2} />}
        <span>
          {mine}
          <small>위</small>
        </span>
        <em>{open ? `AI 대전${end ? ` · ${end.stage}-${end.step} 탈락` : mine === 1 ? ' · 우승!' : ''}` : mine === 1 ? '우승!' : mine <= 4 ? '잘 싸웠습니다' : '다음 판에 다시 도전하세요'}</em>
      </h1>
      {open && (
        <section className="px" aria-label="순위표">
          <div className="px2 record">
            <header aria-hidden="true">
              <span>순위</span>
              <span>플레이어</span>
              <span>팀</span>
              <span>시너지</span>
            </header>
            <ol>
              {ranked(players).map((p, i) => (
                <Row key={p.id} p={p} place={p.place ?? i + 1} trainer={trainer} />
              ))}
            </ol>
          </div>
        </section>
      )}
      {open && (
        <nav>
          <button className="shut" onClick={onHome} aria-label="메인 화면으로" title="메인 화면으로">
            <LobbyIcon name="close" width={20} />
          </button>
          <button className="again" onClick={onAgain}>
            한 판 더
          </button>
        </nav>
      )}
    </main>
  )
}
