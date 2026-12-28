import { useState } from 'react'
import type { TrainerId } from '../data/trainers'
import { Face } from './Profile'

export interface Friend {
  name: string
  trainer: TrainerId
  state: 'on' | 'game' | 'off'
  /** 게임 중일 때의 라운드 */
  round?: string
}

export const STATE = { on: '접속 중', game: '게임 중', off: '오프라인' }
export const MARK = { on: '■', game: '▶', off: '□' }

/** 온라인 서버가 생기기 전까지는 늘 비어 있다. 주소 뒤에 ?friends=1 을 붙이면 목록 모양을 볼 수 있다. */
const SAMPLE: Friend[] = [
  { name: '초록모자', trainer: 'boy', state: 'on' },
  { name: '밤톨이', trainer: 'girl', state: 'on' },
  { name: '새벽산책', trainer: 'cooldude', state: 'game', round: '3-2' },
  { name: '도토리', trainer: 'professor', state: 'off' },
  { name: '느긋한곰', trainer: 'florist', state: 'off' },
]
export const FRIENDS = new URLSearchParams(location.search).has('friends') ? SAMPLE : []

/** 로비 오른쪽 위의 친구 창. 접으면 접속한 친구만 한 줄씩, 펼치면 모두를 두 줄씩 보여 준다. */
export function Friends({ friends = FRIENDS }: { friends?: Friend[] }) {
  const [open, setOpen] = useState(false)
  const online = friends.filter((f) => f.state !== 'off')
  const off = friends.length - online.length
  return (
    <aside className="friends" aria-labelledby="friends-title">
      <div className="px">
        <div className="px2">
          <header>
            <h2 id="friends-title">친구</h2>
            <small>{friends.length ? `접속 ${online.length} / ${friends.length}` : '0명'}</small>
          </header>
          {friends.length ? (
            <ul data-open={open}>
              {(open ? friends : online).map((f) => (
                <li key={f.name} data-state={f.state}>
                  <Face look={f.trainer} />
                  <b>{f.name}</b>
                  <span>
                    <i aria-hidden="true">{MARK[f.state]} </i>
                    <span className={open ? undefined : 'unseen'}>{STATE[f.state]}</span>
                    {f.round && (open ? ` · ${f.round}` : f.round)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p>
                아직 친구가
                <br />
                없습니다
              </p>
              <button className="soon px2" disabled>
                친구 추가 (개발 중)
              </button>
            </>
          )}
          {off > 0 && (
            <button className="more" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? '오프라인 접기' : `오프라인 ${off}명 보기`}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
