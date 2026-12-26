import type { ReactNode } from 'react'
import { LobbyIcon, type LobbyIconName } from './LobbyIcon'

// shortcut: 규칙이 정해지지 않아 모두 예시 값이다. 규칙이 생기면 저장된 값으로 바꾸고 받기 단추를 연다.
const PASS = { season: '시즌 1 패스', level: 7, xp: 1200, need: 2000, days: 37, newMissions: 4 }
const REWARDS: { level: number; icon: LobbyIconName; name: string }[] = [
  { level: 4, icon: 'coin', name: '코인 100' },
  { level: 5, icon: 'emote', name: '감정 표현' },
  { level: 6, icon: 'shard', name: '조각 50' },
  { level: 7, icon: 'chest', name: '상자' },
  { level: 8, icon: 'shard', name: '조각 50' },
  { level: 9, icon: 'coin', name: '코인 100' },
  { level: 10, icon: 'deco', name: '전장 꾸미기' },
  { level: 11, icon: 'badge', name: '칭호' },
]
const MISSIONS = [
  { text: 'AI 대전 3판 하기', done: 3, goal: 3, xp: 400 },
  { text: '3성 유닛 2번 만들기', done: 1, goal: 2, xp: 400 },
  { text: '시너지 6단계 1번 켜기', done: 0, goal: 1, xp: 600 },
]

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="bar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ width: `${(value / max) * 100}%` }} />
    </span>
  )
}

const Level = () => (
  <span className="pass-lv">
    <span>
      <small>Lv</small>
      {PASS.level}
    </span>
  </span>
)

/** 로비 왼쪽 아래의 패스 카드 */
export function PassCard({ onOpen, autoFocus }: { onOpen: () => void; autoFocus: boolean }) {
  return (
    <button className="pass-card" onClick={onOpen} autoFocus={autoFocus} aria-label={`${PASS.season} 열기, 레벨 ${PASS.level}, 경험치 ${PASS.xp} / ${PASS.need}, 받을 보상 1개`}>
      <span className="px">
        <span className="px2">
          <Level />
          <span className="pass-xp">
            <span>
              <b>{PASS.season}</b>
              {PASS.xp.toLocaleString('ko')}/{PASS.need.toLocaleString('ko')}
            </span>
            <Bar value={PASS.xp} max={PASS.need} label="경험치" />
          </span>
          <span className="gift">
            <LobbyIcon name="chest" width={48} />
          </span>
        </span>
      </span>
    </button>
  )
}

/** 패스 화면의 내용. 뒤로 단추와 바탕은 Title 의 Page 가 그린다. */
export const passHead: { title: string; note: string; action: ReactNode } = {
  title: PASS.season,
  note: `${PASS.days}일 남음`,
  action: (
    <button className="claim" disabled title="준비 중">
      모두 받기
    </button>
  ),
}

export function Pass() {
  return (
    <>
      <div className="pass-level">
        <Level />
        <span className="pass-xp">
          <span>다음 레벨까지 {PASS.need - PASS.xp} XP</span>
          <Bar value={PASS.xp} max={PASS.need} label="경험치" />
        </span>
      </div>
      <ol className="rewards">
        {REWARDS.map((r) => {
          const state = r.level < PASS.level ? 'done' : r.level === PASS.level ? 'now' : 'locked'
          return (
            <li key={r.level} className="px" data-state={state}>
              <div className="px2">
                <b>Lv.{r.level}</b>
                <LobbyIcon name={r.icon} width={64} />
                <span>{r.name}</span>
                {state === 'now' ? (
                  <button className="claim" disabled title="준비 중">
                    받기
                  </button>
                ) : (
                  <small>{state === 'done' ? '받음' : '잠김'}</small>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <section className="missions px" aria-labelledby="missions-title">
        <div className="px2">
          <header>
            <h2 id="missions-title">주간 임무</h2>
            <small>{PASS.newMissions}일 뒤 새 임무</small>
          </header>
          <ul>
            {MISSIONS.map((m) => (
              <li key={m.text} data-done={m.done >= m.goal}>
                <span>{m.text}</span>
                <Bar value={m.done} max={m.goal} label={m.text} />
                <span>
                  {m.done} / {m.goal}
                </span>
                <span>{m.done >= m.goal ? '완료' : `+${m.xp} XP`}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
