import { Suspense, lazy, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { type Stage, entranceOf } from './board/entrance'
import { TOOLS } from './dev/tools'
import type { Owner } from './board/Interest'
import { CONFIG, roundKind } from './data/config'
import { type TrainerId, trainerOf } from './data/trainers'
import { UNITS, unitDef, wildTeam } from './data/units'
import { startStats } from './game/battle/sim'
import type { BattleLog } from './game/battleLog'
import { interest } from './game/economy'
import { freeSpot } from './game/units'
import { hpLosses, nextFoes, replay } from './game/match'
import type { Player, Fight, Command, MatchState, Side, Star, TypeId, Unit } from './game/types'
import { account, useAccount } from './account/useAccount'
import type { AccountView } from './account/account'
import { givenUp } from './save/career'
import { type Plans, type Settings, clearMatch, loadMatch, loadPlans, loadSettings, savePlans, saveSettings } from './save/save'
import { Kbd, KeysContext } from './ui/Kbd'
import { actionOf } from './ui/keys'
import { Items, Offer, REMOVER } from './ui/Items'
import { Loot } from './ui/Loot'
import { LevelUp, TopSynergy } from './ui/LevelUp'
import { Loading } from './ui/Loading'
import { MatchLoading } from './ui/MatchLoading'
import { Meter } from './ui/Meter'
import { Players, nameOf, ranked } from './ui/Players'
import { InterestTip } from './ui/InterestTip'
import { ResultScreen, SettingsDialog } from './ui/Screens'
import { Shop } from './ui/Shop'
import { Synergies } from './ui/Synergies'
import { Planner } from './ui/Planner'
import { Title } from './ui/Title'
import { Trip } from './ui/Trip'
import { Clouds } from './ui/Clouds'
import { TopBar } from './ui/TopBar'
import { type Entry, type Target, UnitInfo, UnitList, same, useLog } from './ui/UnitInfo'
import { useCurtain } from './ui/useCurtain'
import { type Action, type MatchView, useMatch } from './useMatch'

// 3D는 커서 따로 받는다. 로딩 화면(preload.ts)에서 미리 받아 둔다.
const Board = lazy(() => import('./board/Board'))

const hasWebGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
})()
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** 로비의 배율. --town 은 마을(StartTown)과 로고, --zoom 은 단추와 창이다. 1280×720 이 1 이다.
    단추와 창까지 마을만큼 키우면 너무 커 보여서, 아주 큰 창에서만 1.5 배로 키운다. */
const fitZoom = () => {
  const town = Math.floor(Math.min(1.5, Math.max(0.75, Math.min(innerWidth / 1280, innerHeight / 720))) * 1e4) / 1e4
  const { style } = document.documentElement
  style.setProperty('--town', `${town}`)
  style.setProperty('--zoom', `${innerWidth >= 2400 && innerHeight >= 1200 ? 1.5 : Math.min(1, town)}`)
}
fitZoom()
addEventListener('resize', fitZoom)

export function App() {
  const { view, dispatch, saveFailed } = useMatch()
  const { match } = view
  const [settings, setSettings] = useState(() => loadSettings())
  const [plans, setPlans] = useState(() => loadPlans())
  const user = useAccount((s) => {
    setSettings((now) => ({ ...now, keys: s.keys, trainer: s.trainer }))
    setPlans(s.plans)
  })
  const [open, setOpen] = useState(false)
  const [boot, enter] = useCurtain(hasWebGL)
  const change = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
    if (s.keys !== settings.keys || s.trainer !== settings.trainer) account.changed()
  }
  const plan = (p: Plans) => {
    setPlans(p)
    savePlans(p)
    account.changed()
  }
  // 튕기거나 새로고침했으면 로비를 거치지 않고 하던 판으로 돌아간다.
  const [rejoined, setRejoined] = useState(false)
  const ready = async () => {
    // 로그인하고 돌아왔을 때 로그인 창이 다시 보이지 않게, 로딩 화면에서 기다린다.
    await account.settled()
    const saved = loadMatch()
    if (typeof saved === 'object') {
      setRejoined(true)
      dispatch({ t: 'load', match: saved })
    }
    enter()
  }
  const { ended } = view
  useEffect(() => {
    if (ended) account.finish(ended)
  }, [ended])
  const quit = () => {
    setOpen(false)
    if (match && match.phase !== 'over') account.finish(givenUp(match))
    clearMatch()
    dispatch({ t: 'quit' })
  }
  const start = () => {
    setRejoined(false)
    dispatch({ t: 'new', seed: newSeed() })
  }

  let screen
  if (!hasWebGL)
    screen = (
      <main className="start">
        <h1>3D 화면을 쓸 수 없습니다</h1>
        <p>브라우저 설정에서 하드웨어 가속을 켜거나 최신 Chrome, Edge, Firefox, Safari로 열어 주세요.</p>
      </main>
    )
  else if (boot === 'closed') screen = null
  else if (!match) screen = <Start user={user} trainer={settings.trainer} onTrainer={(trainer) => change({ ...settings, trainer })} start={start} settings={() => setOpen(true)} />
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
        rejoined={rejoined}
        match={match}
        view={view}
        saveFailed={saveFailed}
        dispatch={dispatch}
        settings={settings}
        onSettings={change}
        plans={plans}
        plan={plan}
        openSettings={() => setOpen(true)}
      />
    )
  return (
    <KeysContext value={settings.keys}>
      {screen}
      {boot !== 'gone' && <Loading leaving={boot === 'leaving'} onReady={ready} />}
      {open && (
        <SettingsDialog
          saveFailed={saveFailed}
          settings={settings}
          onChange={change}
          onClose={() => setOpen(false)}
          onQuit={match && match.phase !== 'over' ? quit : undefined}
        />
      )}
    </KeysContext>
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

function Start({ user, trainer, onTrainer, start, settings }: { user: AccountView; trainer: TrainerId | null; onTrainer: (id: TrainerId) => void; start: () => void; settings: () => void }) {
  const [saved] = useState(() => loadMatch())
  return (
    <Title
      user={user}
      trainer={trainer}
      onTrainer={onTrainer}
      message={saved === 'broken' ? '저장된 판을 불러올 수 없습니다. 새 판을 시작해 주세요.' : null}
      onNew={start}
      onSettings={settings}
    />
  )
}

/** 보드가 금방 그려져도 누구와 싸우는지 볼 시간(ms)과, 보드를 기다리는 한도 */
const [MEET, GIVE_UP] = [2800, 15_000]
/** 구름이 화면을 다 덮는 시간(ms). styles.css 의 .clouds 와 맞춘다. */
const CLOUDS = 360

/** 거절한 이유를 3초 동안 보여 준다. 결과는 화면 읽는 도구에만 알린다. */
function Toast({ view }: { view: MatchView }) {
  const [hidden, setHidden] = useState<MatchView | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setHidden(view), 3000)
    return () => clearTimeout(id)
  }, [view])
  return (
    <>
      <p className="toast" data-failed={!!view.error} role="status">
        {hidden !== view && view.error}
      </p>
      <p className="sr notice" role="status">
        {view.notice}
      </p>
    </>
  )
}

interface GameProps {
  match: MatchState
  view: MatchView
  saveFailed: boolean
  dispatch: (a: Action) => void
  settings: Settings
  onSettings: (s: Settings) => void
  plans: Plans
  plan: (p: Plans) => void
  openSettings: () => void
  /** 튕겼다가 돌아온 판 */
  rejoined: boolean
}

function Game({ rejoined, match, view, saveFailed, dispatch, settings, onSettings, plans, plan, openSettings }: GameProps) {
  const [curtain, lift] = useCurtain()
  const waiting = curtain === 'closed'
  const [drawn, setDrawn] = useState(false)
  const [met, setMet] = useState(false)
  useEffect(() => {
    const ids = [setTimeout(setMet, MEET, true), setTimeout(lift, GIVE_UP)]
    return () => ids.forEach(clearTimeout)
  }, [lift])
  useEffect(() => {
    if (drawn && met) lift()
  }, [drawn, met, lift])
  const [selected, setSelected] = useState<Target | null>(null)
  const [hovered, setHovered] = useState<Target | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  /** 마지막으로 본 전투의 기록. 다음 전투가 시작될 때까지 남는다. */
  const [log, setLog] = useState<BattleLog | null>(null)
  /** 고른 유닛의 상세 창을 열어 두었다. 우클릭이나 유닛 목록으로 연다. */
  const [inspecting, setInspecting] = useState(false)
  const panel = useRef<HTMLElement>(null)
  /** 방금 누른 것으로 닫힌 창. 같은 유닛을 다시 우클릭한 것이면 또 열지 않는다. */
  const closed = useRef<{ at: number; target: Target | null }>({ at: -1, target: null })
  const [planning, setPlanning] = useState(false)
  /** 창을 닫으면 고른 것도 놓는다. 남겨 두면 보이지 않는 유닛이 E 로 팔린다. */
  const dismiss = () => {
    setInspecting(false)
    setSelected(null)
  }
  useEffect(() => {
    if (!inspecting) return
    const away = (e: PointerEvent) => {
      if (panel.current?.contains(e.target as Node)) return
      closed.current = { at: e.timeStamp, target: selected }
      dismiss()
    }
    // 다른 유닛을 우클릭하면 닫힌 뒤에 다시 열리도록 먼저 받는다.
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [inspecting, selected])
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
  // 다른 맵으로 옮겨 보는 동안 구름이 화면을 덮는다.
  const [cloudy, setCloudy] = useState(false)
  const flight = useRef(0)
  const visit = (id: number) => {
    if (id === viewing && !cloudy) return
    clearTimeout(flight.current)
    const land = () => {
      setCloudy(false)
      setViewing(id)
      if (id !== 0) setReturned(false)
      setSelected(null)
    }
    if (calm.matches) return land()
    setCloudy(true)
    flight.current = window.setTimeout(land, CLOUDS)
  }
  // 옮기는 중에 전투나 라운드가 바뀌면 그만두고 내 맵에 남는다.
  useEffect(
    () => () => {
      clearTimeout(flight.current)
      setCloudy(false)
    },
    [match.round, match.phase],
  )
  const me = match.players[0]
  const own = match.phase === 'battle' ? (match.fights.find((f) => f.a === 0) ?? null) : null
  const seen = own && viewing !== 0 ? (match.fights.find((f) => f.a === viewing || (f.b === viewing && !f.ghost)) ?? own) : own
  // 다른 사람의 전투는 볼 때만 다시 계산한다. 전투 중에는 보드가 바뀌지 않으므로 match 가 아니라 전투만 본다.
  const latest = useRef(match)
  latest.current = match
  const fight = useMemo(() => (seen && seen !== own ? { ...seen, result: replay(latest.current, seen) } : seen), [seen, own])
  // 승부가 나면 체력은 라운드가 끝나기 전에 바로 줄어 보인다. 내 전투의 두 사람은 맞을 때마다, 나머지는 한 번에 준다.
  const [hurt, setHurt] = useState<{ fight: Fight | null; a: number; b: number }>({ fight: null, a: 0, b: 0 })
  const losses = useMemo(() => (match.paid ? hpLosses({ round: match.round, fights: match.fights }) : null), [match.paid, match.round, match.fights])
  const hpOf = (p: Player) => {
    const mine = own && (p.id === own.a ? 'a' : p.id === own.b && !own.ghost ? 'b' : null)
    return Math.max(0, p.hp - (mine ? (hurt.fight === own ? hurt[mine] : 0) : (losses?.get(p.id) ?? 0)))
  }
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
  const units = shown.units
  const send = (cmd: Command) => dispatch({ t: 'cmd', cmd })
  // 상점 카드나 시너지를 가리키면 보드에 있는 그 포켓몬의 발밑이 빛난다.
  const [card, setCard] = useState<number | null>(null)
  const [type, setType] = useState<TypeId | null>(null)
  const cardId = card === null || !mine ? null : me.shop[card]
  const lit = useMemo(() => new Set(type ? UNITS.filter((u) => u.types.includes(type)).map((u) => u.id) : cardId ? [cardId] : []), [type, cardId])
  /** 내 전투를 상대의 맵에서 하는 중 */
  const visiting = entrance === 'away' && stage !== 'leave' && stage !== 'go'
  // 보이는 전투의 아래쪽과 위쪽 플레이어. 상대 맵으로 옮겨 가기 전에는 상대가 없다.
  const [below, above] = seen ? [match.players[seen.a], seen === own && entrance === 'away' && !visiting ? null : seen.b === null ? null : match.players[seen.b]] : [shown, null]
  const [saving, setSaving] = useState<{ owner: Owner; x: number; y: number } | null>(null)
  const saver = saving && (saving.owner === 'mine' ? below : above)
  // 다른 사람의 전투를 위쪽 사람으로 볼 수도 있으므로 벤치에는 아래쪽 플레이어의 것을 놓는다.
  const standing = below.units
  /** 위쪽에 서 있는 유닛: 곧 싸울 야생이나, 싸우는 상대의 벤치 */
  const foes = useMemo(
    () => (mine && match.phase === 'prep' && roundKind(match.round) === 'wild' ? wildTeam(match.round) : (above?.units.filter((u) => u.pos.zone === 'bench') ?? NO_UNITS)),
    [mine, match.phase, match.round, above],
  )
  const unitOf = (t: Target | null) => (t?.on === 'unit' && [...standing, ...foes].find((u) => u.uid === t.id && !(fight && u.pos.zone === 'board'))) || null
  const fighterOf = (t: Target | null) => {
    const f = fight && t?.on === 'fighter' ? log?.units.get(t.id) : null
    return f?.alive ? f : null
  }
  const pointed = [hovered, selected].find((t) => unitOf(t) || fighterOf(t)) ?? null
  const unit = unitOf(pointed)
  const chosen = inspecting ? unitOf(selected) : null
  const fighting = inspecting ? fighterOf(selected) : null
  const about = chosen ?? fighting
  const sell = (u: Unit | null) => {
    if (!u || !me.units.includes(u)) return
    send({ t: 'sell', uid: u.uid })
    setSelected(null)
    setHovered(null)
  }
  const give = (index: number, t: Target | null) => {
    // 싸우는 우리 편에 놓으면 보드 유닛으로 보내 거절 이유를 알린다.
    const fighting = own && fight === own && t?.on === 'fighter' && log?.units.get(t.id)?.side === 'a'
    const u = fighting ? me.units.find((x) => x.pos.zone === 'board') : unitOf(t)
    if (!u || !me.units.includes(u)) return
    send(index === REMOVER ? { t: 'unequip', uid: u.uid } : { t: 'equip', item: index, uid: u.uid })
    setPicked(null)
  }
  const select = (t: Target | null) => {
    if (picked !== null) give(picked, t)
    setSelected(t)
  }
  const inspect = (t: Target, at?: number) => {
    if (at === closed.current.at && same(closed.current.target, t)) return
    setHovered(null)
    setSelected(t)
    setInspecting(true)
  }
  /** 보드와 벤치를 오간다. */
  const swap = (u: Unit | null) => {
    if (!u || !me.units.includes(u)) return
    // 자리가 없으면 벤치 밖으로 보내 거절 알림을 띄운다.
    send({ t: 'move', uid: u.uid, to: freeSpot(me.units, u) ?? { zone: 'bench', slot: CONFIG.benchSize } })
    // 유닛이 마우스 밑을 떠났으므로 가리키던 것을 놓는다.
    setHovered(null)
  }
  /** 목록에서 살아 있는 다음 사람의 보드를 본다. */
  const tour = (step: 1 | -1) => {
    const alive = ranked(match.players).filter((p) => p.place === null || p.id === 0).map((p) => p.id)
    visit(alive[(alive.indexOf(viewing) + step + alive.length) % alive.length])
  }
  const held = dragging === null || !mine ? null : unitOf({ on: 'unit', id: dragging })
  const nameAt = (defId: string, star: Star) => `${unitDef(defId).names[star - 1]} ${star}성`
  const entries: Entry[] = [
    ...(fight && log ? [...log.units.values()] : []).filter((f) => f.alive).map((f) => ({
      target: { on: 'fighter' as const, id: f.id },
      label: `${nameAt(f.defId, f.star)}, ${f.side === 'a' ? (mine ? '우리 편' : `${names.a} 편`) : '상대 편'}`,
    })),
    ...standing
      .filter((u) => !fight || u.pos.zone === 'bench')
      .map((u) => ({
        target: { on: 'unit' as const, id: u.uid },
        label: `${nameAt(u.defId, u.star)}, ${u.pos.zone === 'board' ? '보드' : '벤치'}`,
      })),
    ...foes.map((u) => ({ target: { on: 'unit' as const, id: u.uid }, label: `${nameAt(u.defId, u.star)}, ${u.uid < 0 ? '야생' : '상대 벤치'}` })),
  ]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (waiting || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 본다.
      const act = actionOf(settings.keys, e.code)
      // Space 로 정한 기능을 쓸 때 초점이 있는 단추까지 눌리지 않게 한다. 돌아올 곳이 없으면 단추에 맡긴다.
      if (act && (act !== 'home' || viewing !== 0 || cloudy)) e.preventDefault()
      if (act === 'reroll' || act === 'buyXp') send({ t: act })
      else if (act === 'sell') sell(dragging === null ? unit : held)
      else if (act === 'swap') dragging === null && swap(unit)
      else if (act === 'plan') setPlanning(true)
      else if (act === 'prev' || act === 'next') tour(act === 'next' ? 1 : -1)
      else if (act === 'home' && (viewing !== 0 || cloudy)) {
        visit(0)
      } else if (e.code === 'Escape') {
        setPicked(null)
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const rivals = useMemo(() => nextFoes(match.players, 0), [match.players])
  const deployed = me.units.filter((u) => u.pos.zone === 'board').length
  const item = match.phase === 'prep' && roundKind(match.round) === 'item'
  const versus = fight && (fight.b === null ? '야생 포켓몬' : `${nameOf(match.players[fight.b])}${fight.ghost ? '의 복제' : ''}`)
  return (
    <>
    {curtain !== 'gone' && <MatchLoading rejoined={rejoined} match={match} ready={drawn} leaving={curtain === 'leaving'} />}
    <div className="game" inert={waiting}>
      <TopBar
        waiting={waiting || !drawn}
        match={match}
        log={log}
        speed={settings.battleSpeed}
        onSpeed={() => onSettings({ ...settings, battleSpeed: settings.battleSpeed === 1 ? 2 : 1 })}
        onBegin={() => dispatch({ t: 'begin' })}
        onNext={() => dispatch({ t: 'nextItemRound' })}
        onPlan={() => setPlanning(true)}
        onSettings={openSettings}
      />
      {planning && <Planner plans={plans} onChange={plan} onClose={() => setPlanning(false)} />}
      <div className="stage" onContextMenu={(e) => e.preventDefault()}>
        <Suspense fallback={<p className="loading">경기장을 준비하고 있습니다</p>}>
          <Board
            units={standing}
            foes={foes}
            room={mine && match.phase === 'prep' ? me.level : undefined}
            level={mine ? me.level : undefined}
            lit={lit}
            litSide={fight && fight.a !== viewing && fight.b === viewing ? 'b' : 'a'}
            fight={fight}
            own={own}
            speed={TOOLS ? settings.battleSpeed : 1}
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
            onInspect={inspect}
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
            trainers={[below, ...(above ? [above] : [])].map((p, i) => ({ key: p.id, look: trainerOf(p.id, settings.trainer), hp: i && seen?.ghost ? p.hp : hpOf(p), mine: p.id === 0 }))}
            round={match.round}
            orbs={viewing === 0 ? me.orbs : undefined}
            onCollect={(id) => send({ t: 'collect', id })}
            onHurt={(side, n) =>
              setHurt((h) => {
                const now = h.fight === own ? h : { fight: own, a: 0, b: 0 }
                return { ...now, [side]: now[side] + n }
              })
            }
            onResult={() => dispatch({ t: 'result' })}
            onDone={() => dispatch({ t: 'finish' })}
            onDrawn={() => setDrawn(true)}
          />
        </Suspense>
        <Clouds shut={cloudy} />
        <Trip stage={seen === own ? stage : null} />
        <aside className="left">
          <Synergies units={units} onPoint={setType} />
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
            hpOf={hpOf}
            viewing={shown.id}
            foe={own?.b ?? null}
            ghost={!!own?.ghost}
            next={rivals}
            onView={visit}
          />
          <UnitList
            entries={entries}
            selected={selected}
            onSelect={(t) => {
              // 마우스가 다른 유닛 위에 있어도 방금 고른 유닛을 보여 준다.
              select(t)
              inspect(t)
            }}
          />
          {log && <Meter log={log} names={names} />}
        </aside>
        <section ref={panel} className="info" id="unit-info" aria-label="유닛 정보" hidden={!about || dragging !== null}>
          {about && (
            <UnitInfo
              key={`${selected!.on}${selected!.id}`}
              unit={about}
              fighter={fighting ?? undefined}
              log={log}
              onSell={chosen && me.units.includes(chosen) ? () => sell(chosen) : undefined}
              onClose={dismiss}
              foe={!!chosen && foes.includes(chosen)}
              stats={chosen ? startStats(chosen.uid < 0 ? foes : standing).get(chosen.uid) : undefined}
            />
          )}
        </section>
        {saving && saver && dragging === null && <InterestTip name={nameOf(saver)} gold={saver.gold} x={saving.x} y={saving.y} left={saving.owner === 'foe'} />}
        {/* 누구와 싸우는지는 오른쪽 목록에 보인다. 글자는 화면 읽는 도구에만 알린다. */}
        <div className="banner">
          <p className="sr">
            {fight
              ? `${names.a} 대 ${versus}${above ? `, ${nameOf(above)}의 이자 ${interest(above.gold)}골드` : ''}`
              : !mine
                ? `${nameOf(shown)}의 보드, 이자 ${interest(shown.gold)}골드`
                : item
                  ? '아이템 라운드입니다. 준비가 끝나면 다음을 누르세요.'
                  : `배치 ${deployed}/${me.level}${me.orbs?.length ? `, 바닥에 주울 것 ${me.orbs.length}개` : ''}`}
          </p>
          {(!mine || viewing !== 0) && (
            <button className="btn" onClick={() => visit(0)}>
              내 보드로 <Kbd of="home" />
            </button>
          )}
        </div>
        {item && me.offer && <Offer offer={me.offer} onPick={(index) => send({ t: 'pick', index })} />}
        <LevelUp level={me.level} />
        <TopSynergy units={me.units} />
        <Toast view={view} />
        <Loot me={me} match={match} />
        {viewing === 0 && match.phase === 'prep' && !!me.orbs?.length && (
          <button className="collect" onClick={() => send({ t: 'collect', id: me.orbs![0].id })}>
            바닥에 떨어진 것 줍기 ({me.orbs.length}개 남음)
          </button>
        )}
        {saveFailed && <p className="save-failed">브라우저가 저장을 막아 이 판은 이어할 수 없습니다.</p>}
      </div>
      <Shop me={me} send={send} selling={held && held.uid >= 0 ? held : null} round={match.round} plan={plans.teams[plans.active]} onPoint={setCard} />
    </div>
    </>
  )
}
