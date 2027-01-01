import { useState } from 'react'
import type { AccountView } from '../account/account'
import type { TrainerId } from '../data/trainers'
import { type Friend, FRIENDS, MARK, STATE } from './Friends'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon } from './LobbyIcon'
import { Planner } from './Planner'
import type { Plans } from '../save/save'
import { Face, Portrait, playerName } from './Profile'

/** 나 말고 들어올 수 있는 자리 */
const SEATS = 7

interface Props {
  user: AccountView
  trainer: TrainerId
  plans: Plans
  plan: (p: Plans) => void
  onStart: () => void
  /** 쓸 트레이너와 맵을 고르는 창 */
  onLocker: () => void
  /** 로비를 닫고 메인 화면으로 */
  onClose: () => void
  friends?: Friend[]
}

/** 판을 시작하기 전에 모이는 로비. 가운데가 나이고 둘레가 초대할 자리다. */
export function Room({ user, trainer, plans, plan, onStart, onLocker, onClose, friends = FRIENDS }: Props) {
  const [inviting, setInviting] = useState(false)
  const [planning, setPlanning] = useState(false)
  return (
    <div className="room">
      <ul>
        <li className="px" data-me="true">
          <div className="px2">
            <LobbyIcon name="crown" width={40} />
            <Portrait look={trainer} scale={6} walking />
            <b>{playerName(user)}</b>
          </div>
        </li>
        {Array.from({ length: SEATS }, (_, i) => (
          <li key={i}>
            <button onClick={() => setInviting(true)} aria-label={`${i + 1}번째 빈자리, 친구 초대`}>
              <i aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <nav>
        <button className="shut" onClick={onClose} aria-label="메인 화면으로" title="메인 화면으로">
          <LobbyIcon name="close" width={30} />
        </button>
        <button className="start-match" onClick={onStart} autoFocus>
          게임 시작
        </button>
        <div>
          <button className="plan-team-open" onClick={() => setPlanning(true)}>
            팀 짜기
          </button>
          <button className="plan-team-open" onClick={onLocker}>
            꾸미기
          </button>
        </div>
      </nav>
      {planning && <Planner plans={plans} onChange={plan} onClose={() => setPlanning(false)} />}
      {/* 온라인 서버가 생기기 전까지는 초대를 보낼 수 없다. */}
      {inviting && (
        <LobbyDialog title="친구 초대" className="invite" onClose={() => setInviting(false)}>
          {friends.length ? (
            <ul>
              {friends.map((f) => (
                <li key={f.name} data-state={f.state}>
                  <Face look={f.trainer} />
                  <b>{f.name}</b>
                  <span>
                    <i aria-hidden="true">{MARK[f.state]} </i>
                    {STATE[f.state]}
                  </span>
                  <button disabled>초대</button>
                </li>
              ))}
            </ul>
          ) : (
            <p>아직 초대할 친구가 없습니다.</p>
          )}
          <p>친구 초대는 개발 중입니다. 지금은 빈자리를 AI가 채웁니다.</p>
        </LobbyDialog>
      )}
    </div>
  )
}
