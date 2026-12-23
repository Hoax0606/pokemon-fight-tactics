import { Suspense, lazy, useEffect, useState } from 'react'
import { roundKind } from './data/config'
import { UNITS } from './data/units'
import type { Command, MatchState, Star, Unit } from './game/types'
import { type Settings, loadMatch, loadSettings, saveSettings } from './save/save'
import { Items } from './ui/Items'
import { Players, nameOf } from './ui/Players'
import { ResultScreen, SettingsDialog, StartScreen } from './ui/Screens'
import { Shop } from './ui/Shop'
import { Synergies } from './ui/Synergies'
import { TopBar } from './ui/TopBar'
import { UnitInfo, UnitList } from './ui/UnitInfo'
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
  else if (!match)
    screen = (
      <>
        <Backdrop quality={settings.quality} />
        <Start start={start} load={(m) => dispatch({ t: 'load', match: m })} settings={() => setOpen(true)} />
      </>
    )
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
const SHOWCASE: Unit[] = [[0, 2], [0, 5], [1, 0], [1, 3], [2, 5], [2, 2], [3, 4], [3, 0]].map(([row, col], i) => ({
  uid: i, defId: UNITS[(i * 5) % UNITS.length].id, star: ((i % 3) + 1) as Star, items: [], pos: { zone: 'board', row, col },
}))

/** 처음 화면과 결과 화면 뒤에 보이는 경기장 */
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
    <StartScreen
      canLoad={typeof saved === 'object'}
      message={saved === 'broken' ? '저장된 판을 불러올 수 없어 새 판을 시작합니다.' : null}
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
  const [selected, setSelected] = useState<number | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [viewing, setViewing] = useState(0)
  // 구경하던 중에 라운드가 바뀌면 내 보드로 돌아온다.
  const [round, setRound] = useState(match.round)
  if (round !== match.round) {
    setRound(match.round)
    setViewing(0)
  }
  const me = match.players[0]
  const fight = match.phase === 'battle' ? (match.fights.find((f) => f.a === 0) ?? null) : null
  const mine = viewing === 0 || !!fight || match.players[viewing].place !== null
  const shown = mine ? me : match.players[viewing]
  const units = mine ? me.units : shown.units.filter((u) => u.pos.zone === 'board')
  const unit = units.find((u) => u.uid === selected) ?? null
  const send = (cmd: Command) => dispatch({ t: 'cmd', cmd })
  const canSell = mine && unit && !(fight && unit.pos.zone === 'board')
  const sell = () => {
    if (!canSell) return
    send({ t: 'sell', uid: unit.uid })
    setSelected(null)
  }
  const select = (uid: number | null) => {
    if (picked !== null && uid !== null && mine) {
      send({ t: 'equip', item: picked, uid })
      setPicked(null)
    }
    setSelected(uid)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 본다.
      if (e.code === 'KeyD') send({ t: 'reroll' })
      else if (e.code === 'KeyF') send({ t: 'buyXp' })
      else if (e.code === 'KeyE') sell()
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
  return (
    <div className="game">
      <TopBar
        match={match}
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
            fight={fight}
            speed={settings.battleSpeed}
            quality={settings.quality}
            selected={selected}
            onMove={mine ? (uid, to) => send({ t: 'move', uid, to }) : undefined}
            onSelect={select}
            onDone={() => dispatch({ t: 'finish' })}
          />
        </Suspense>
        <aside className="left">
          <Synergies units={units} />
          <Items
            items={me.items}
            picked={picked}
            onPick={setPicked}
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
            onView={
              fight
                ? undefined
                : (id) => {
                    setViewing(id)
                    setSelected(null)
                  }
            }
          />
          <UnitList units={units} selected={selected} onSelect={select} />
          <UnitInfo unit={unit} onSell={canSell ? sell : undefined} />
        </aside>
        <div className="banner">
          {fight ? (
            <p>
              <b>나</b> 대 <b>{versus}</b>
            </p>
          ) : !mine ? (
            <p>
              <b>{nameOf(shown)}</b>의 보드
              <button className="btn" onClick={() => setViewing(0)}>
                내 보드로
              </button>
            </p>
          ) : item ? (
            <p>아이템 라운드입니다. 준비가 끝나면 다음을 누르세요.</p>
          ) : (
            <p>
              배치 <b>{deployed}/{me.level}</b>
            </p>
          )}
        </div>
        <Toast view={view} />
        {saveFailed && <p className="save-failed">브라우저가 저장을 막아 이 판은 이어할 수 없습니다.</p>}
      </div>
      <Shop me={me} send={send} />
    </div>
  )
}
