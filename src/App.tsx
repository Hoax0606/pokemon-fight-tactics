import { Suspense, lazy, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { type Stage, entranceOf } from './board/entrance'
import type { Owner } from './board/Interest'
import { roundKind } from './data/config'
import { UNITS, unitDef, wildTeam } from './data/units'
import type { BattleLog } from './game/battleLog'
import { interest } from './game/economy'
import { replay } from './game/match'
import type { Player, Fight, Command, MatchState, Side, Star, Unit } from './game/types'
import { type Settings, loadMatch, loadSettings, saveSettings } from './save/save'
import { Items, Offer, REMOVER } from './ui/Items'
import { LevelUp } from './ui/LevelUp'
import { Meter } from './ui/Meter'
import { Players, nameOf } from './ui/Players'
import { InterestTip } from './ui/InterestTip'
import { ResultScreen, SettingsDialog } from './ui/Screens'
import { Shop } from './ui/Shop'
import { Synergies } from './ui/Synergies'
import { Title } from './ui/Title'
import { Trip } from './ui/Trip'
import { TopBar } from './ui/TopBar'
import { type Entry, type Target, UnitInfo, UnitList, same, useLog } from './ui/UnitInfo'
import { type Action, type MatchView, useMatch } from './useMatch'

// 3D는 커서 따로 받는다. 시작 화면을 먼저 보여 주고 그동안 미리 받는다.
const loadBoard = () => import('./board/Board')
const Board = lazy(loadBoard)

const hasWebGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
})()
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

export function App() {
  const { view, dispatch, saveFailed } = useMatch()
  const { match } = view
  const [settings, setSettings] = useState(() => loadSettings())
  const [open, setOpen] = useState(false)
  useEffect(() => void loadBoard().catch(() => {}), []) // 실패는 보드를 열 때 Recover가 알린다.
  const change = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
  }
  const quit = () => {
    setOpen(false)
    dispatch({ t: 'quit' })
  }
  const start = () => dispatch({ t: 'new', seed: newSeed() })

  let screen
  if (!hasWebGL)
    screen = (
      <main className="start">
        <h1>3D 화면을 쓸 수 없습니다</h1>
        <p>브라우저 설정에서 하드웨어 가속을 켜거나 최신 Chrome, Edge, Firefox, Safari로 열어 주세요.</p>
      </main>
    )
  else if (!match) screen = <Start start={start} load={(m) => dispatch({ t: 'load', match: m })} settings={() => setOpen(true)} />
  else if (match.phase === 'over')
    screen = (
      <>
        <Backdrop quality={settings.quality} />
        <ResultScreen players={match.players} onNew={start} onQuit={quit} />
      </>
    )
  else
    screen = (
      <Game
        match={match}
        view={view}
        saveFailed={saveFailed}
        dispatch={dispatch}
        settings={settings}
        onSettings={change}
        openSettings={() => setOpen(true)}
      />
    )
  return (
    <>
      {screen}
      {open && (
        <SettingsDialog
          saveFailed={saveFailed}
          settings={settings}
          onChange={change}
          onClose={() => setOpen(false)}
          onQuit={match && match.phase !== 'over' ? quit : undefined}
        />
      )}
    </>
  )
}

const nothing = () => {}
const NO_UNITS: Unit[] = []
/** 떠 있는 상단 표시와 상점의 높이. styles.css 의 .game 과 맞춘다. */
const BARS = { top: 52, bottom: 142 }
const LOW = { top: 46, bottom: 118 }
const lowWindow = window.matchMedia('(max-height: 660px)')
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
const onLow = (f: () => void) => {
  lowWindow.addEventListener('change', f)
  return () => lowWindow.removeEventListener('change', f)
}
const sidesOf = ({ a, b }: Fight, players: Player[]): Record<Side, string> => ({ a: nameOf(players[a]), b: b === null ? '야생' : nameOf(players[b]) })
/** 싸우는 유닛 수. 쓰러지거나 되살아나면 바뀐다. */
const aliveIn = (log: BattleLog) => [...log.units.values()].filter((u) => u.alive).length
const SHOWCASE: Unit[] = [[0, 2], [0, 5], [1, 0], [1, 3], [2, 5], [2, 2], [3, 4], [3, 0]].map(([row, col], i) => ({
  uid: i, defId: UNITS[(i * 5) % UNITS.length].id, star: ((i % 3) + 1) as Star, items: [], pos: { zone: 'board', row, col },
}))

/** 결과 화면 뒤에 보이는 경기장 */
function Backdrop({ quality }: { quality: Settings['quality'] }) {
  return (
    <div className="backdrop" aria-hidden="true">
      <Suspense fallback={null}>
        <Board side={60} units={SHOWCASE} fight={null} speed={1} quality={quality} selected={null} onSelect={nothing} onDone={nothing} />
      </Suspense>
    </div>
  )
}

function Start({ start, load, settings }: { start: () => void; load: (m: MatchState) => void; settings: () => void }) {
  const [saved] = useState(() => loadMatch())
  return (
    <Title
      savedRound={typeof saved === 'object' ? saved.round : null}
      message={saved === 'broken' ? '저장된 판을 불러올 수 없습니다. 새 판을 시작해 주세요.' : null}
      onNew={() => {
        const lose = typeof saved === 'object'
        if (!lose || confirm(`${saved.round}라운드까지 진행한 판이 지워집니다. 새 게임을 시작할까요?`)) start()
      }}
      onLoad={() => typeof saved === 'object' && load(saved)}
      onSettings={settings}
    />
  )
}

/** 결과와 거절 이유를 3초 동안 보여 준다. */
function Toast({ view }: { view: MatchView }) {
  const [hidden, setHidden] = useState<MatchView | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setHidden(view), 3000)
    return () => clearTimeout(id)
  }, [view])
  return (
    <p className="toast" data-failed={!!view.error} role="status">
      {hidden !== view && (view.error ?? view.notice)}
    </p>
  )
}

interface GameProps {
  match: MatchState
  view: MatchView
  saveFailed: boolean
  dispatch: (a: Action) => void
  settings: Settings
  onSettings: (s: Settings) => void
  openSettings: () => void
}

function Game({ match, view, saveFailed, dispatch, settings, onSettings, openSettings }: GameProps) {
  const [selected, setSelected] = useState<Target | null>(null)
  const [hovered, setHovered] = useState<Target | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  /** 마지막으로 본 전투의 기록. 다음 전투가 시작될 때까지 남는다. */
  const [log, setLog] = useState<BattleLog | null>(null)
  const tip = useRef<HTMLElement>(null)
  const low = useSyncExternalStore(onLow, () => lowWindow.matches)
  useLog(log, aliveIn)
  const [picked, setPicked] = useState<number | null>(null)
  const [viewing, setViewing] = useState(0)
  // 구경하던 중에 라운드가 바뀌면 내 보드로 돌아온다.
  const [round, setRound] = useState(match.round)
  if (round !== match.round) {
    setRound(match.round)
    setViewing(0)
  }
  const me = match.players[0]
  const own = match.phase === 'battle' ? (match.fights.find((f) => f.a === 0) ?? null) : null
  const seen = own && viewing !== 0 ? (match.fights.find((f) => f.a === viewing || (f.b === viewing && !f.ghost)) ?? own) : own
  // 다른 사람의 전투는 볼 때만 다시 계산한다. 전투 중에는 보드가 바뀌지 않으므로 match 가 아니라 전투만 본다.
  const latest = useRef(match)
  latest.current = match
  const fight = useMemo(() => (seen && seen !== own ? { ...seen, result: replay(latest.current, seen) } : seen), [seen, own])
  const [names, setNames] = useState<Record<Side, string>>({ a: '나', b: '상대' })
  // 전투가 시작되거나 끝나면 유닛이 바뀌므로 가리키던 것을 놓는다.
  const [stage, setStage] = useState<Stage | null>(null)
  const [returned, setReturned] = useState(false)
  const entrance = useMemo(() => (own ? entranceOf(own, calm.matches) : undefined), [own])
  const [began, setBegan] = useState(own)
  if (began !== own) {
    setBegan(own)
    setStage(entrance === 'away' ? 'leave' : null)
    setReturned(!own && stage === 'back')
    // 구경하다가 전투가 시작되면 내 전투를 보여 준다.
    if (own) setViewing(0)
    // 구경하다가 끝나면 기록이 내 전투로 돌아오므로 이름도 되돌린다.
    else if (began) setNames(sidesOf(began, match.players))
  }
  const [fought, setFought] = useState(fight)
  if (fought !== fight) {
    setFought(fight)
    setHovered(null)
    setSelected(null)
    if (fight) {
      setLog(null)
      setNames(sidesOf(fight, match.players))
    }
  }
  const mine = viewing === 0 || match.players[viewing].place !== null
  const shown = mine ? me : match.players[viewing]
  const units = mine ? me.units : shown.units.filter((u) => u.pos.zone === 'board')
  const send = (cmd: Command) => dispatch({ t: 'cmd', cmd })
  /** 내 전투를 상대의 맵에서 하는 중 */
  const visiting = entrance === 'away' && stage !== 'leave' && stage !== 'go'
  // 보이는 전투의 아래쪽과 위쪽 플레이어. 상대 맵으로 옮겨 가기 전에는 상대가 없다.
  const [below, above] = seen ? [match.players[seen.a], seen === own && entrance === 'away' && !visiting ? null : seen.b === null ? null : match.players[seen.b]] : [shown, null]
  const [saving, setSaving] = useState<{ owner: Owner; x: number; y: number } | null>(null)
  const saver = saving && (saving.owner === 'mine' ? below : above)
  const foes = useMemo(() => (mine && match.phase === 'prep' && roundKind(match.round) === 'wild' ? wildTeam(match.round) : NO_UNITS), [mine, match.phase, match.round])
  const unitOf = (t: Target | null) => (t?.on === 'unit' && [...units, ...foes].find((u) => u.uid === t.id && !(fight && u.pos.zone === 'board'))) || null
  const fighterOf = (t: Target | null) => {
    const f = fight && t?.on === 'fighter' ? log?.units.get(t.id) : null
    return f?.alive ? f : null
  }
  const pointed = [hovered, selected].find((t) => unitOf(t) || fighterOf(t)) ?? null
  const unit = unitOf(pointed)
  const fighter = fighterOf(pointed)
  const about = unit ?? fighter
  const sell = (u: Unit | null) => {
    if (!mine || !u || u.uid < 0) return
    send({ t: 'sell', uid: u.uid })
    setSelected(null)
    setHovered(null)
  }
  const give = (index: number, t: Target | null) => {
    // 싸우는 우리 편에 놓으면 보드 유닛으로 보내 거절 이유를 알린다.
    const fighting = own && fight === own && t?.on === 'fighter' && log?.units.get(t.id)?.side === 'a'
    const u = fighting ? me.units.find((x) => x.pos.zone === 'board') : unitOf(t)
    if (!mine || !u || u.uid < 0) return
    send(index === REMOVER ? { t: 'unequip', uid: u.uid } : { t: 'equip', item: index, uid: u.uid })
    setPicked(null)
  }
  const select = (t: Target | null) => {
    if (picked !== null) give(picked, t)
    setSelected(t)
  }
  const held = dragging === null || !mine ? null : unitOf({ on: 'unit', id: dragging })
  const nameAt = (defId: string, star: Star) => `${unitDef(defId).names[star - 1]} ${star}성`
  const entries: Entry[] = [
    ...(fight && log ? [...log.units.values()] : []).filter((f) => f.alive).map((f) => ({
      target: { on: 'fighter' as const, id: f.id },
      label: `${nameAt(f.defId, f.star)}, ${f.side === 'a' ? (mine ? '우리 편' : `${names.a} 편`) : '상대 편'}`,
    })),
    ...units
      .filter((u) => !fight || u.pos.zone === 'bench')
      .map((u) => ({
        target: { on: 'unit' as const, id: u.uid },
        label: `${nameAt(u.defId, u.star)}, ${u.pos.zone === 'board' ? '보드' : '벤치'}`,
      })),
    ...foes.map((u) => ({ target: { on: 'unit' as const, id: u.uid }, label: `${nameAt(u.defId, u.star)}, 야생` })),
  ]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 본다.
      if (e.code === 'KeyD') send({ t: 'reroll' })
      else if (e.code === 'KeyF') send({ t: 'buyXp' })
      else if (e.code === 'KeyE') sell(dragging === null ? unit : held)
      else if (e.code === 'Escape') {
        setPicked(null)
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const deployed = me.units.filter((u) => u.pos.zone === 'board').length
  const item = match.phase === 'prep' && roundKind(match.round) === 'item'
  const versus = fight && (fight.b === null ? '야생 포켓몬' : `${nameOf(match.players[fight.b])}${fight.ghost ? '의 복제' : ''}`)
  const back = (
    <button className="btn" onClick={() => setViewing(0)}>
      내 보드로
    </button>
  )
  return (
    <div className="game">
      <TopBar
        match={match}
        log={log}
        speed={settings.battleSpeed}
        onSpeed={() => onSettings({ ...settings, battleSpeed: settings.battleSpeed === 1 ? 2 : 1 })}
        onBegin={() => dispatch({ t: 'begin' })}
        onNext={() => dispatch({ t: 'nextItemRound' })}
        onSettings={openSettings}
      />
      <div className="stage">
        <Suspense fallback={<p className="loading">경기장을 준비하고 있습니다</p>}>
          <Board
            units={units}
            foes={foes}
            room={mine && match.phase === 'prep' ? me.level : undefined}
            fight={fight}
            own={own}
            speed={settings.battleSpeed}
            quality={settings.quality}
            selected={selected}
            onMove={mine ? (uid, to) => send({ t: 'move', uid, to }) : undefined}
            onSelect={select}
            onHover={(t, on) => setHovered((old) => (on ? (same(old, t) ? old : t) : same(old, t) ? null : old))}
            onDrag={setDragging}
            onDropOut={(uid, x, y) => {
              if (!document.elementFromPoint(x, y)?.closest('.shop')) return false
              sell(unitOf({ on: 'unit', id: uid }))
              return true
            }}
            onLog={setLog}
            tip={tip}
            pointed={pointed}
            pad={low ? LOW : BARS}
            entrance={entrance}
            onStage={setStage}
            abroad={own && seen === own ? visiting : !mine}
            returned={returned && mine}
            interest={{
              who: [match.players.indexOf(below), above && match.players.indexOf(above)],
              mine: interest(below.gold),
              foe: above && interest(above.gold),
              onHover: (owner, x, y) => setSaving(owner && { owner, x, y }),
            }}
            onResult={() => dispatch({ t: 'result' })}
            onDone={() => dispatch({ t: 'finish' })}
          />
        </Suspense>
        <Trip stage={seen === own ? stage : null} foe={own ? (own.b === null ? '야생 포켓몬' : nameOf(match.players[own.b])) : ''} />
        <aside className="left">
          <Synergies units={units} />
          <Items
            items={me.items}
            removers={me.removers ?? 0}
            picked={picked}
            onPick={setPicked}
            onDrop={(i) => give(i, hovered)}
            onCombine={(a, b) => {
              send({ t: 'combine', a, b })
              setPicked(null)
            }}
          />
        </aside>
        <aside className="right">
          <Players
            players={match.players}
            viewing={shown.id}
            foe={own?.b ?? null}
            onView={(id) => {
              setViewing(id)
              if (id !== 0) setReturned(false)
              setSelected(null)
            }}
          />
          <UnitList
            entries={entries}
            selected={selected}
            onSelect={(t) => {
              // 마우스가 다른 유닛 위에 있어도 방금 고른 유닛을 보여 준다.
              setHovered(null)
              select(t)
            }}
          />
          {log && <Meter log={log} names={names} />}
        </aside>
        <section ref={tip} className="info" id="unit-info" aria-label="유닛 정보" hidden={!about || dragging !== null}>
          {about && <UnitInfo unit={about} fighter={fighter ?? undefined} log={log} canSell={mine && !!unit && unit.uid >= 0} foe={!!unit && unit.uid < 0} />}
        </section>
        {saving && saver && dragging === null && <InterestTip name={nameOf(saver)} gold={saver.gold} x={saving.x} y={saving.y} left={saving.owner === 'foe'} />}
        <div className="banner">
          {fight ? (
            <p>
              <b>{names.a}</b> 대 <b>{versus}</b>
              {above && <span className="sr">, {nameOf(above)}의 이자 {interest(above.gold)}골드</span>}
              {seen === own && visiting && own?.b != null && <small>{nameOf(match.players[own.b])}의 맵</small>}
              {!mine && back}
            </p>
          ) : !mine ? (
            <p>
              <b>{nameOf(shown)}</b>의 보드
              <span className="sr">, 이자 {interest(shown.gold)}골드</span>
              {back}
            </p>
          ) : item ? (
            <p>아이템 라운드입니다. 준비가 끝나면 다음을 누르세요.</p>
          ) : (
            <p>
              배치 <b>{deployed}/{me.level}</b>
            </p>
          )}
        </div>
        {item && me.offer && <Offer offer={me.offer} onPick={(index) => send({ t: 'pick', index })} />}
        <LevelUp level={me.level} />
        <Toast view={view} />
        {saveFailed && <p className="save-failed">브라우저가 저장을 막아 이 판은 이어할 수 없습니다.</p>}
      </div>
      <Shop me={me} send={send} selling={held && held.uid >= 0 ? held : null} />
    </div>
  )
}
