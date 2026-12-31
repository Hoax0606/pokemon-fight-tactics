import { useState } from 'react'
import { trainerFace, trainerSize, trainerUrl } from '../board/trainerSheets'
import { STARTERS, TRAINERS, type TrainerId } from '../data/trainers'
import type { AccountView } from '../account/account'
import { LobbyDialog } from './LobbyDialog'
import { AccountPanel } from './Login'
import { Record } from './Record'

const nameOf = (id: TrainerId) => TRAINERS.find((t) => t.id === id)!.name

/** 앞을 보고 선 트레이너. walking 이면 제자리에서 걷는다. */
export function Portrait({ look, scale, walking = false }: { look: TrainerId; scale: number; walking?: boolean }) {
  const size = trainerSize(look)
  const [w, h] = [size.w * scale, size.h * scale]
  return (
    <span
      className="trainer-art"
      data-walking={walking}
      style={{ ['--h' as string]: `${h}px`, width: w, height: h, backgroundImage: `url("${trainerUrl(look)}")`, backgroundSize: `${w * 3}px ${h * 4}px`, backgroundPosition: `${-w}px 0` }}
      aria-hidden="true"
    />
  )
}

/** 트레이너의 얼굴 초상화. 그림이 40px 이라 그 배수로 보여야 도트가 고르다. */
export const Face = ({ look }: { look: TrainerId }) => <img className="trainer-face" src={trainerFace(look)} alt="" draggable={false} />

export const playerName = (user: AccountView) => user.nickname ?? (user.state === 'loading' ? '연결 중' : user.state === 'offline' ? '연결 안 됨' : '손님')

/** 로비 왼쪽 위의 내 카드. 누르면 트레이너, 전적, 계정을 보여 준다. */
export function Profile({ user, trainer }: { user: AccountView; trainer: TrainerId }) {
  const name = playerName(user)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="profile" onClick={() => setOpen(true)} aria-label={`프로필, ${name}`}>
        <span className="px">
          <span className="px2">
            <Face look={trainer} />
            <b className="user">{name}</b>
          </span>
        </span>
      </button>
      {open && (
        <LobbyDialog title="프로필" className="profile-dialog" onClose={() => setOpen(false)}>
          <div className="profile-head">
            <figure>
              <Face look={trainer} />
              <figcaption>
                <b>{name}</b>
                <span>{nameOf(trainer)}</span>
              </figcaption>
            </figure>
            {user.state !== 'off' && user.state !== 'guest' && <AccountPanel view={user} />}
          </div>
          <Record career={user.career} />
        </LobbyDialog>
      )}
    </>
  )
}

/** 처음 한 번 트레이너를 고르는 화면 */
export function PickTrainer({ onPick }: { onPick: (id: TrainerId) => void }) {
  const [look, setLook] = useState<TrainerId | null>(null)
  return (
    <section className="login pick-trainer" aria-labelledby="pick-title">
      <div className="px">
        <div className="px2">
          <header>
            <h1 id="pick-title">트레이너 고르기</h1>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (look) onPick(look)
            }}
          >
            <p>보드 옆에서 함께할 트레이너입니다.<br />한 번 고르면 바꿀 수 없습니다.</p>
            <fieldset aria-labelledby="pick-title">
              {STARTERS.map((id) => (
                <label key={id}>
                  <input type="radio" name="trainer" checked={look === id} onChange={() => setLook(id)} />
                  <Portrait look={id} scale={6} walking={look === id} />
                  <b>{nameOf(id)}</b>
                </label>
              ))}
            </fieldset>
            <button className="wide main" disabled={!look}>
              {look ? '이 트레이너로 시작' : '트레이너를 골라 주세요'}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
