import { useState } from 'react'
import heartScale from '../assets/heart-scale.png'
import stardust from '../assets/stardust.png'
import { account } from '../account/useAccount'
import { SHINY_URLS, STATUE_URLS } from '../board/sheets'
import { trainerFace } from '../board/trainerSheets'
import { PASS, rewardAt } from '../data/pass'
import { GOODS, type Kind, monOf } from '../data/shop'
import type { TrainerId } from '../data/trainers'
import { unitDef } from '../data/units'
import { type Pass as Saved, daysLeft, levelOf, onceRows, passXp, waiting, weeklyRows } from '../save/pass'
import { scales } from '../save/shop'
import type { AccountView, Earned } from '../account/account'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon } from './LobbyIcon'
import { Dust, MAP_SHOTS } from './Market'
import { Portrait } from './bits'

export const SEASON_PASS = `시즌 ${PASS.season} 패스`
/** 한 쪽에 보이는 보상 */
const SHOWN = 8

/** 보상 한 칸의 그림과 이름 */
function Reward({ of }: { of: string }) {
  if (of === 'scale' || of === 'dust')
    return (
      <>
        <img src={of === 'scale' ? heartScale : stardust} alt="" width={64} height={64} />
        <span>{of === 'scale' ? `하트비늘 ${PASS.scales}` : `별의모래 ${PASS.dust}`}</span>
      </>
    )
  const [kind, key] = of.split(':') as [Kind, string]
  return (
    <>
      {kind === 'face' ? <Portrait {...monOf(key)} />
      : kind === 'shiny' ? <img src={SHINY_URLS[`${unitDef(key).dex[0]}-face`]} alt="" width={80} height={64} />
      : kind === 'statue' ? <img src={STATUE_URLS[key]} alt="" width={56} height={56} />
      : kind === 'trainer' ? <img src={trainerFace(key as TrainerId)} alt="" width={80} height={64} />
      : kind === 'map' ? <img src={MAP_SHOTS[`../assets/maps/${key}.webp`]} alt="" width={80} height={64} />
      : <LobbyIcon name="badge" width={64} />}
      <span>
        {GOODS.find((g) => g.id === of)!.name}
        <small>{KINDS[kind]}</small>
      </span>
    </>
  )
}
const KINDS: Record<Kind, string> = { face: '프로필 아이콘', title: '칭호', statue: '조각상', trainer: '시즌 트레이너', map: '시즌 맵', shiny: '이로치' }
const num = (n: number) => n.toLocaleString('ko-KR')

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="bar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ width: `${(value / max) * 100}%` }} />
    </span>
  )
}

const Level = ({ level }: { level: number }) => (
  <span className="pass-lv">
    <span>
      <small>Lv</small>
      {level}
    </span>
  </span>
)

/** 마지막 단계 뒤로는 보너스까지 남은 경험치다. */
const leftText = ({ level, into }: ReturnType<typeof levelOf>) => `${level < PASS.levels ? '다음 레벨' : '보너스'}까지 ${num(PASS.levelXp - into)} XP`

/** 로비 왼쪽 아래의 패스 카드 */
export function PassCard({ pass, onOpen, autoFocus }: { pass: Saved; onOpen: () => void; autoFocus: boolean }) {
  const now = levelOf(passXp(pass))
  const n = waiting(pass)
  return (
    <button className="pass-card" onClick={onOpen} autoFocus={autoFocus} aria-label={`${SEASON_PASS}, 레벨 ${now.level}, ${leftText(now)}${n ? `, 받을 보상 ${n}개` : ''}`}>
      <span className="px">
        <span className="px2">
          <Level level={now.level} />
          <span className="pass-xp">
            <span>
              <b>{SEASON_PASS}</b>
              {n > 0 && <em>보상 {n}개</em>}
            </span>
            <span>{leftText(now)}</span>
            <Bar value={now.into} max={PASS.levelXp} label="경험치" />
          </span>
        </span>
      </span>
    </button>
  )
}

const MISSED = { off: '받지 못했습니다. 보상은 그대로 있습니다. 잠시 뒤에 다시 해 주세요.', lost: '받았는지 확인하지 못했습니다. 다시 연결되면 여기에 보입니다.' }

/** 패스 화면의 머리. 보상을 받고 패스 상점으로 간다. */
export function PassHead({ user, onShop }: { user: AccountView; onShop: () => void }) {
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  /** 방금 받은 것 */
  const [got, setGot] = useState<string[]>([])
  const n = waiting(user.pass)
  const cut = user.state === 'offline' || user.state === 'loading'
  const take = async () => {
    if (busy || cut || !n) return
    setBusy(true)
    setSaid('')
    const from = user.pass.got
    const r = await account.claim()
    setBusy(false)
    if (r !== 'ok') return setSaid(MISSED[r])
    setGot(Array.from({ length: Math.max(0, account.view().pass.got - from) }, (_, i) => rewardAt(from + i + 1)))
  }
  return (
    <span className="pass-do">
      <span role="status">{n > 0 && (said || (cut && '인터넷에 연결되면 받을 수 있습니다.'))}</span>
      <Dust n={scales(user.shop, user.pass)} coin="scale" />
      <button onClick={onShop}>패스 상점</button>
      <button className="main" aria-disabled={busy || cut || !n} onClick={() => void take()}>
        {busy ? '받는 중' : n ? `보상 ${n}개 받기` : '받을 보상 없음'}
      </button>
      {got.length > 0 && (
        <LobbyDialog title="받은 보상" className="got" onClose={() => setGot([])}>
          <ul tabIndex={0} aria-label="받은 보상">
            {[...new Set(got)].map((r) => {
              const times = got.filter((x) => x === r).length
              return (
                <li key={r}>
                  {r === 'scale' || r === 'dust' ? (
                    <>
                      <img src={r === 'scale' ? heartScale : stardust} alt="" width={64} height={64} />
                      <span>{r === 'scale' ? `하트비늘 ${times * PASS.scales}` : `별의모래 ${times * PASS.dust}`}</span>
                    </>
                  ) : (
                    <Reward of={r} />
                  )}
                </li>
              )
            })}
          </ul>
          {user.state === 'guest' && <small>받은 것은 새로 가입하면 옮겨집니다. 이미 있는 계정에는 옮겨지지 않습니다.</small>}
        </LobbyDialog>
      )}
    </span>
  )
}

export function Pass({ pass }: { pass: Saved }) {
  const now = levelOf(passXp(pass))
  const [page, setPage] = useState(Math.floor(Math.max(0, Math.min(now.level, PASS.levels) - 1) / SHOWN))
  const [once, setOnce] = useState(false)
  const [opened] = useState(() => Date.now())
  const first = page * SHOWN + 1
  const last = Math.min(PASS.levels, first + SHOWN - 1)
  const rows = once ? onceRows(pass) : weeklyRows(pass, opened)
  const turn = (by: number) => setPage((p) => Math.max(0, Math.min(Math.ceil(PASS.levels / SHOWN) - 1, p + by)))
  // 보상 한 칸은 사이까지 152px 이고, 선은 칸의 가운데까지 찬다.
  const rail = (last - first + 1) * 152 - 24
  const reached = now.level < first ? 0 : now.level >= last ? rail : (now.level - first) * 152 + 70
  return (
    <>
      <div className="pass-level">
        <Level level={now.level} />
        <span className="pass-xp">
          <span>
            {leftText(now)}
            {now.extra > 0 && <b>보너스 {now.extra}번 달성</b>}
          </span>
          <Bar value={now.into} max={PASS.levelXp} label="경험치" />
        </span>
        <span className="pass-turn">
          {/* 끝에서 disabled 로 바꾸면 초점이 사라지므로 aria-disabled 로 둔다. */}
          <button onClick={() => turn(-1)} aria-disabled={page === 0} aria-label="이전 보상">
            ◀
          </button>
          <span aria-live="polite">
            <span className="unseen">레벨 </span>
            {first}~{last}
          </span>
          <button onClick={() => turn(1)} aria-disabled={last === PASS.levels} aria-label="다음 보상">
            ▶
          </button>
        </span>
      </div>
      <ol className="rewards" start={first} style={{ '--rail': `${rail}px`, '--reached': `${reached}px` } as React.CSSProperties}>
        {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((level) => {
          const state = level <= pass.got ? 'got' : level <= now.level ? 'done' : 'locked'
          return (
            <li key={level} className="px" data-state={state}>
              <div className="px2">
                <b>Lv.{level}</b>
                <Reward of={rewardAt(level)} />
                <small>
                  {state === 'got' && <LobbyIcon name="check" width={20} />}
                  {state === 'got' ? '받음' : state === 'done' ? '받을 수 있음' : '잠김'}
                </small>
              </div>
            </li>
          )
        })}
      </ol>
      <section className="missions px" aria-label="임무">
        <div className="px2">
          <header>
            <button aria-pressed={!once} onClick={() => setOnce(false)}>
              주간 임무
            </button>
            <button aria-pressed={once} onClick={() => setOnce(true)}>
              한 번 임무
            </button>
            <small>{once ? '시즌에 한 번씩' : `${daysLeft(opened)}일 뒤 새 임무`}</small>
          </header>
          <ul key={String(once)} tabIndex={0} aria-label={once ? '한 번 임무' : '주간 임무'}>
            {[...rows.filter((r) => r.left), ...rows.filter((r) => !r.left)].map((r) => (
              <li key={r.id} data-done={!r.left}>
                <span>
                  {r.text}
                  {r.left > 1 && <small>{r.left}번 남음</small>}
                </span>
                <span aria-hidden="true">
                  <Bar value={r.done} max={r.goal} label={r.text} />
                </span>
                <span>
                  {r.done} / {r.goal}
                </span>
                <span>{r.left ? `+${num(r.xp)} XP` : '완료'}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}

/** 순위표에 보이는, 이번 판으로 얻은 경험치와 별의모래. 임무를 끝냈으면 눌러서 자세히 본다. */
export function PassGain({ gain: { xp, missions, from, to, dust } }: { gain: Earned }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="gain">
        <span>
          {SEASON_PASS} <b>+{num(xp)} XP</b>
          {to > from && <b>Lv.{to} 달성</b>}
          <b>
            <Dust n={dust} plus />
          </b>
        </span>
        {missions.length > 0 && <button onClick={() => setOpen(true)}>완료한 임무 {missions.length}개 보기</button>}
      </div>
      {open && (
        <LobbyDialog title="이번 판의 경험치" className="earned" onClose={() => setOpen(false)}>
          <ul>
            {[...missions, { text: '등수', xp: missions.reduce((left, m) => left - m.xp, xp) }].map((m) => (
              <li key={m.text}>
                <span>{m.text}</span>
                <b>+{num(m.xp)} XP</b>
              </li>
            ))}
            <li>
              <span>합계</span>
              <b>+{num(xp)} XP</b>
            </li>
          </ul>
        </LobbyDialog>
      )}
    </>
  )
}
