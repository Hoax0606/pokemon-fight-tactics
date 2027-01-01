import { useState } from 'react'
import heartScale from '../assets/heart-scale.png'
import bulbasaur from '../assets/shiny-bulbasaur.png'
import mimikyu from '../assets/shiny-mimikyu.png'
import squirtle from '../assets/shiny-squirtle.png'
import charmander from '../assets/shiny/0004-face.png'
import stardust from '../assets/stardust.png'
import { PASS, type Reward, rewardAt } from '../data/pass'
import { type Pass as Saved, daysLeft, levelOf, onceRows, passXp, weeklyRows } from '../save/pass'
import type { Earned } from '../account/account'
import { LobbyDialog } from './LobbyDialog'
import { LobbyIcon, type LobbyIconName } from './LobbyIcon'
import { Dust } from './Market'

const SEASON = `시즌 ${PASS.season} 패스`
/** 한 쪽에 보이는 보상 */
const SHOWN = 8
// shortcut: 보상은 보여 주기만 한다. 패스 상점을 만들어 하트비늘을 쓸 곳이 생기면 받기를 넣는다.
const REWARDS: Record<Reward, { icon: LobbyIconName; name: string } | { img: string; width: number; height: number; name: string }> = {
  scale: { img: heartScale, width: 64, height: 64, name: `하트비늘 ${PASS.scales}` },
  dust: { img: stardust, width: 64, height: 64, name: `별의모래 ${PASS.dust}` },
  face: { icon: 'face', name: '프로필 얼굴' },
  title: { icon: 'badge', name: '칭호' },
  statue: { icon: 'statue', name: '이자 조각상' },
  trainer: { icon: 'trainer', name: '시즌 트레이너' },
  map: { icon: 'map', name: '시즌 맵' },
  charmander: { img: charmander, width: 80, height: 48, name: '파이리 이로치' },
  squirtle: { img: squirtle, width: 80, height: 48, name: '꼬부기 이로치' },
  bulbasaur: { img: bulbasaur, width: 80, height: 48, name: '이상해씨 이로치' },
  last: { img: mimikyu, width: 80, height: 48, name: '따라큐 이로치' },
}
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
  return (
    <button className="pass-card" onClick={onOpen} autoFocus={autoFocus} aria-label={`${SEASON}, 레벨 ${now.level}, ${leftText(now)}`}>
      <span className="px">
        <span className="px2">
          <Level level={now.level} />
          <span className="pass-xp">
            <span>
              <b>{SEASON}</b>
            </span>
            <span>{leftText(now)}</span>
            <Bar value={now.into} max={PASS.levelXp} label="경험치" />
          </span>
        </span>
      </span>
    </button>
  )
}

/** 패스 화면의 머리. 뒤로 단추와 바탕은 Title 의 Page 가 그린다. */
export const passHead = { title: SEASON, action: <span className="soon">보상 받기는 준비 중입니다</span> }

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
          const reward = REWARDS[rewardAt(level)]
          const got = level <= now.level
          return (
            <li key={level} className="px" data-state={got ? 'done' : 'locked'}>
              <div className="px2">
                <b>Lv.{level}</b>
                {'icon' in reward ? <LobbyIcon name={reward.icon} width={64} /> : <img src={reward.img} alt="" width={reward.width} height={reward.height} />}
                <span>{reward.name}</span>
                <small>{got ? '달성' : '잠김'}</small>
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
          {SEASON} <b>+{num(xp)} XP</b>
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
