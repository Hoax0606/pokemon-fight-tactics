import { type CSSProperties, useState } from 'react'
import { FACE, FACE_SIZE, SHEET_URLS, faceAt } from '../board/sheets'
import { TRAINER, trainerFace, trainerUrl } from '../board/trainerSheets'
import { STARTERS, TRAINERS, type TrainerId } from '../data/trainers'
import { TITLES, monOf } from '../data/shop'
import { unitDef } from '../data/units'
import type { Worn } from '../save/shop'
import type { AccountView } from '../account/account'
import { LobbyDialog } from './LobbyDialog'
import { AccountPanel } from './Login'
import { Record } from './Record'

const nameOf = (id: TrainerId) => TRAINERS.find((t) => t.id === id)!.name

/** 앞을 보고 선 트레이너. walking 이면 제자리에서 걷는다. */
export function Portrait({ look, scale, walking = false }: { look: TrainerId; scale: number; walking?: boolean }) {
  const [w, h] = [TRAINER.w * scale, TRAINER.h * scale]
  return (
    <span
      className="trainer-art"
      data-walking={walking}
      style={{ ['--h' as string]: `${h}px`, width: w, height: h, backgroundImage: `url("${trainerUrl(look)}")`, backgroundSize: `${w * 3}px ${h * 4}px`, backgroundPosition: `${-w}px 0` }}
      aria-hidden="true"
    />
  )
}

/** 프로필 아이콘의 그림. 얼굴 그림판에서 한 칸을 꺼내 정사각형 칸에 채운다. */
export function iconArt(key: string): CSSProperties {
  const { defId, star } = monOf(key)
  const at = faceAt(unitDef(defId).dex[star - 1]).map((v, i) => `${(v / (FACE_SIZE[i] - FACE)) * 100}%`)
  return { backgroundImage: `url("${SHEET_URLS.faces}")`, backgroundSize: `${(FACE_SIZE[0] / FACE) * 100}%`, backgroundPosition: at.join(' ') }
}

/** 프로필 아이콘을 쓰면 포켓몬, 아니면 트레이너의 얼굴. 그림이 40px 이라 그 배수로 보여야 도트가 고르다. */
export const Face = ({ look, icon = null }: { look: TrainerId; icon?: string | null }) =>
  icon ? <span className="trainer-face" style={iconArt(icon)} /> : <img className="trainer-face" src={trainerFace(look)} alt="" draggable={false} />

/** 닉네임 위에 붙는 칭호 */
export const Badge = ({ title }: { title: string | null }) => title && <small className="badge">{TITLES[title]}</small>

export const playerName = (user: AccountView) => user.nickname ?? (user.state === 'loading' ? '연결 중' : user.state === 'offline' ? '연결 안 됨' : '손님')

/** 로비 왼쪽 위의 내 카드. 누르면 트레이너, 전적, 계정을 보여 준다. */
export function Profile({ user, now: { trainer, face, title } }: { user: AccountView; now: Worn }) {
  const name = playerName(user)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="profile" onClick={() => setOpen(true)} aria-label={`프로필, ${title ? `${TITLES[title]} ` : ''}${name}`}>
        <span className="px">
          <span className="px2">
            <Face look={trainer} icon={face} />
            <span className="user">
              <Badge title={title} />
              <b>{name}</b>
            </span>
          </span>
        </span>
      </button>
      {open && (
        <LobbyDialog title="프로필" className="profile-dialog" onClose={() => setOpen(false)}>
          <div className="profile-head">
            <figure>
              <Face look={trainer} icon={face} />
              <figcaption>
                <Badge title={title} />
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
            <p>보드 옆에서 함께할 트레이너입니다.<br />처음 한 번만 고릅니다.</p>
            <fieldset aria-labelledby="pick-title">
              {STARTERS.map((id) => (
                <label key={id}>
                  <input type="radio" name="trainer" checked={look === id} onChange={() => setLook(id)} />
                  <Portrait look={id} scale={7} walking={look === id} />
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
