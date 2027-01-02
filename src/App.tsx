import { shinyUrls } from './board/sheets'
import { Suspense, lazy, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { type Stage, entranceOf } from './board/entrance'
import { TOOLS } from './dev/tools'
import type { Owner } from './board/Interest'
import { CONFIG, roundKind } from './data/config'
import { type TrainerId, castOf } from './data/trainers'
import { UNITS, unitDef, wildTeam } from './data/units'
import { startStats } from './game/battle/sim'
import type { BattleLog } from './game/battleLog'
import { interest } from './game/economy'
import { freeSpot } from './game/units'
import { apply, hpLosses, nextFoes, replay } from './game/match'
import { noRoom } from './game/orbs'
import type { Player, Fight, Command, ItemId, MatchState, Orb, Side, Star, TypeId, Unit } from './game/types'
import { account, useAccount } from './account/useAccount'
import type { AccountView } from './account/account'
import { givenUp } from './save/career'
import type { Earned } from './account/account'
import { NO_SHOP, NO_WEAR, type Wear, type Worn, worn } from './save/shop'
import { type Plans, SETTINGS, type Settings, clearMatch, loadClock, loadMatch, loadPlans, loadSettings, saveClock, savePlans, saveSettings } from './save/save'
import { buttonSound } from './ui/buttonSound'
import { playMusic, resume, sceneOf } from './music'
import { boughtStar, playBallOpen, playBattleStart, playCry } from './sound'
import { Kbd, KeysContext } from './ui/Kbd'
import { actionOf } from './ui/keys'
import { About, Items, Offer, REMOVER } from './ui/Items'
import { Loot } from './ui/Loot'
import { LevelUp, TopSynergy } from './ui/LevelUp'
import { Loading } from './ui/Loading'
import { MatchLoading } from './ui/MatchLoading'
import { Meter } from './ui/Meter'
import { Players, nameOf, ranked } from './ui/Players'
import { InterestTip } from './ui/InterestTip'
import { Knocked } from './ui/Knocked'
import { lastTeam, ResultScreen } from './ui/Result'
import { SettingsDialog } from './ui/Screens'
import { Shop } from './ui/Shop'
import { Synergies } from './ui/Synergies'
import { Planner } from './ui/Planner'
import { Title } from './ui/Title'
import { Trip } from './ui/Trip'
import { Clouds } from './ui/Clouds'
import { TopBar } from './ui/TopBar'
import { type Entry, type Target, UnitInfo, UnitList, same, useLog } from './ui/UnitInfo'
import { Victory } from './ui/Victory'
import { useCurtain } from './ui/useCurtain'
import { browserZoom } from './ui/zoom'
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
let seen = { zoom: 1, width: innerWidth, dpr: devicePixelRatio }
const fitZoom = () => {
  // 사람이 브라우저에서 확대한 만큼은 되돌리지 않는다.
  const zoom = browserZoom(seen, innerWidth, devicePixelRatio)
  seen = { zoom, width: innerWidth, dpr: devicePixelRatio }
  const [width, height] = [innerWidth * zoom, innerHeight * zoom]
  const town = Math.floor(Math.min(1.5, Math.max(0.75, Math.min(width / 1280, height / 720))) * 1e4) / 1e4
  const { style } = document.documentElement
  style.setProperty('--town', `${town}`)
  style.setProperty('--zoom', `${width >= 2400 && height >= 1200 ? 1.5 : Math.min(1, town)}`)
}
fitZoom()
addEventListener('resize', fitZoom)

export function App() {
  const { view, dispatch, saveFailed } = useMatch()
  const { match } = view
  const [settings, setSettings] = useState(() => loadSettings())
  const [plans, setPlans] = useState(() => loadPlans())
  const user = useAccount((s) => {
    setSettings((now) => ({ ...now, keys: s.keys, trainer: s.trainer, wear: s.wear }))
    setPlans(s.plans)
  })
  // 다른 탭에서 바꾼 꾸미기와 단축키를 이 탭의 옛것으로 덮어쓰지 않는다.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === SETTINGS && setSettings(loadSettings())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const [open, setOpen] = useState(false)
  const [boot, enter] = useCurtain(hasWebGL)
  /** 승리 화면의 확인이나 나가기를 눌렀다. 판이 끝나지 않았어도 순위표를 보여 준다. */
  const [left, setLeft] = useState(false)
  /** 탈락한 뒤 나가지 않고 남은 사람을 구경한다. */
  const [watching, setWatching] = useState(false)
  const scene = sceneOf(match, left, watching)
  useEffect(() => {
    if (boot !== 'closed') playMusic(scene, settings.music)
  }, [boot, scene, settings.music])
  const effects = useRef(settings.effects)
  useEffect(() => void (effects.current = settings.effects), [settings.effects])
  useEffect(() => buttonSound(() => effects.current), [])
  useEffect(() => {
    const on = ['pointerdown', 'keydown', 'visibilitychange'] as const
    for (const e of on) document.addEventListener(e, resume)
    return () => on.forEach((e) => document.removeEventListener(e, resume))
  }, [])
  const change = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
    if (s.keys !== settings.keys || s.trainer !== settings.trainer || s.wear !== settings.wear) account.changed()
  }
  const plan = (p: Plans) => {
    setPlans(p)
    savePlans(p)
    account.changed()
  }
  /** 이번 판에 나오는 트레이너 여덟, 내 맵과 이로치. 판 중에 계정을 다시 읽어도 바뀌지 않는다. */
  const [{ cast, map, shinies, mine }, setLooks] = useState<Looks>(() => ({ cast: [], map: 'road', shinies: new Set(), mine: worn(NO_SHOP, NO_WEAR, null) }))
  const dress = ({ trainer, wear }: Settings) => {
    const w = worn(account.view().shop, wear, trainer)
    setLooks({ cast: castOf(w.trainer, trainer), map: w.map, shinies: new Set(w.shinies), mine: w })
    // 처음 나올 때 비어 보이지 않게 미리 받는다. 못 받으면 쓸 때 다시 받는다.
    for (const url of shinyUrls(w.shinies)) void fetch(url).catch(() => {})
  }
  // 튕기거나 새로고침했으면 로비를 거치지 않고 하던 판으로 돌아간다.
  const [rejoined, setRejoined] = useState(false)
  const ready = async () => {
    // 로그인하고 돌아왔을 때 로그인 창이 다시 보이지 않게, 로딩 화면에서 기다린다.
    await account.settled()
    const saved = loadMatch()
    if (typeof saved === 'object') {
      setRejoined(true)
      // 기다리는 동안 계정을 읽어 바뀌었을 수 있다.
      dress(loadSettings())
      dispatch({ t: 'load', match: saved })
    }
    enter()
  }
  const { ended } = view
  /** 이번 판으로 패스에서 얻은 것 */
  const [gain, setGain] = useState<Earned | null>(null)
  useEffect(() => {
    if (ended) setGain(account.finish(ended))
  }, [ended])
  /** 로비로 나갔다. 아니면 메인 화면이다. */
  const [inRoom, setInRoom] = useState(false)
  const quit = (room = false) => {
    setOpen(false)
    setInRoom(room)
    setLeft(false)
    setWatching(false)
    // 탈락하거나 우승한 판은 그때 이미 남겼다.
    if (match?.players[0].place === null) {
      account.finish(givenUp(match))
      clearMatch()
    }
    dispatch({ t: 'quit' })
  }
  const start = () => {
    setRejoined(false)
    setGain(null)
    dress(settings)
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
  else if (!match) screen = <Start user={user} trainer={settings.trainer} onTrainer={(trainer) => change({ ...settings, trainer })} wear={settings.wear} onWear={(wear) => change({ ...settings, wear })} inRoom={inRoom} plans={plans} plan={plan} start={start} settings={() => setOpen(true)} />
  else if (left)
    screen = (
      <>
        <Backdrop map={map} shinies={shinies} quality={settings.quality} units={lastTeam(match.players.find((p) => p.human)!)} />
        <ResultScreen players={match.players} cast={cast} gain={gain} onAgain={() => quit(true)} onHome={() => quit()} />
      </>
    )
  else
    screen = (
      <Game
        cast={cast}
        map={map}
        shinies={shinies}
        looks={mine}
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
        watching={watching}
        onWatch={() => setWatching(true)}
        onLeave={() => setLeft(true)}
      />
    )
  return (
    <KeysContext value={settings.shortcuts ? settings.keys : null}>
      {screen}
      {boot !== 'gone' && <Loading leaving={boot === 'leaving'} onReady={ready} />}
      {open && (
        <SettingsDialog
          saveFailed={saveFailed}
          settings={settings}
          onChange={change}
          onClose={() => setOpen(false)}
          onQuit={match && match.players[0].place === null ? () => quit() : undefined}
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

interface Looks {
  cast: TrainerId[]
  map: string
  shinies: ReadonlySet<string>
  mine: Worn
}

/** 결과 화면 뒤에 보이는 경기장. 내 마지막 팀이 서 있다. */
function Backdrop({ map, shinies, quality, units }: { map: string; shinies: ReadonlySet<string>; quality: Settings['quality']; units: Unit[] }) {
  return (
    <div className="backdrop" aria-hidden="true">
      <Suspense fallback={null}>
        <Board map={map} shinies={shinies} side={60} units={units} fight={null} speed={1} quality={quality} selected={null} onSelect={nothing} onDone={nothing} />
      </Suspense>
    </div>
  )
}

function Start({ user, trainer, onTrainer, wear, onWear, inRoom, plans, plan, start, settings }: { plans: Plans; plan: (p: Plans) => void; user: AccountView; trainer: TrainerId | null; onTrainer: (id: TrainerId) => void; wear: Wear; onWear: (w: Wear) => void; inRoom: boolean; start: () => void; settings: () => void }) {
  const [saved] = useState(() => loadMatch())
  return (
    <Title
      user={user}
      trainer={trainer}
      onTrainer={onTrainer}
      wear={wear}
      onWear={onWear}
      message={saved === 'broken' ? '저장된 판을 불러올 수 없습니다. 새 판을 시작해 주세요.' : null}
      inRoom={inRoom}
      plans={plans}
      plan={plan}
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
  const { said } = view
  const [hidden, setHidden] = useState<object>()
  const box = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // 같은 말로 거듭 막혀도 그때마다 흔들린다.
    if (view.error && !calm.matches) box.current!.animate({ transform: ['none', 'translateX(-4px)', 'translateX(4px)', 'translateX(-4px)', 'none'] }, 300)
    const id = setTimeout(() => setHidden(said), 3000)
    return () => clearTimeout(id)
  }, [said])
  return (
    <>
      <p ref={box} className="toast" data-failed={!!view.error} role="status">
        {hidden !== said && view.error}
      </p>
      <p className="sr notice" role="status">
        {view.notice}
      </p>
    </>
  )
}

interface GameProps {
  match: MatchState
  /** 자리마다의 트레이너 */
  cast: TrainerId[]
  /** 내 맵의 이름 */
  map: string
  /** 이로치로 보일 내 계열 */
  shinies: ReadonlySet<string>
  /** 내가 쓰는 꾸미기 */
  looks: Worn
  view: MatchView
  saveFailed: boolean
  dispatch: (a: Action) => void
  settings: Settings
  onSettings: (s: Settings) => void
  plans: Plans
  plan: (p: Plans) => void
  openSettings: () => void
  /** 탈락한 뒤 나가서 순위표를 본다. */
  onLeave: () => void
  /** 튕겼다가 돌아온 판 */
  rejoined: boolean
  watching: boolean
  onWatch: () => void
}

function Game({ rejoined, match, cast, map, shinies, looks, view, saveFailed, dispatch, settings, onSettings, plans, plan, openSettings, watching, onWatch, onLeave }: GameProps) {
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
  /** 보드의 유닛이 든 아이템 가운데 마우스가 가리키는 것. x, y 는 화면의 자리(-1 ~ 1) */
  const [gear, setGear] = useState<{ of: Target; item: ItemId; x: number; y: number } | null>(null)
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
  const me = match.players[0]
  const over = match.phase === 'over'
  const won = over && me.place === 1
  /** 탈락했다. 내 보드가 없으므로 늘 남은 사람의 보드를 본다. */
  const out = me.place !== null && !won
  /** 탈락한 순간. 내 빈 보드를 보여 주고, 나갈지 관전할지 고를 때까지 다음 라운드를 멈춘다. 관전하던 판이 끝나도 같다. */
  const fallen = out && (!watching || over)
  if (round !== match.round) {
    setRound(match.round)
    const alive = (id: number | null | undefined) => id != null && match.players[id].place === null
    // 탈락하면 나를 이긴 사람부터 보고, 보던 사람이 탈락하면 1위를 본다.
    const beater = me.history?.at(-1)?.foe
    if (!out) setViewing(0)
    else if (me.last?.round === round && alive(beater)) setViewing(beater!)
    else if (!alive(viewing)) setViewing(ranked(match.players).find((p) => p.place === null)!.id)
  }
  // 다른 맵으로 옮겨 보는 동안 구름이 화면을 덮는다.
  const [cloudy, setCloudy] = useState(false)
  const flight = useRef(0)
  const visit = (id: number) => {
    setStuck(null)
    if (out) onWatch()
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
  // 싸우는 중에 아이템을 주면 결과가 새로 나온다. 그래도 같은 전투이므로 처음 것으로 알아본다.
  const [own, setOwn] = useState<Fight | null>(null)
  const fightWith = (id: number) => match.fights.find((f) => f.a === id || (f.b === id && !f.ghost))
  // 탈락했으면 전투가 시작될 때 보던 사람의 전투가 라운드를 이끈다. AI 의 전투는 사건을 기록하지 않으므로 다시 계산한다.
  const lead = out ? (match.fights.some((f) => f.seed === own?.seed) ? own : fightWith(viewing)) : fightWith(0)
  const live = match.phase !== 'battle' || !lead ? null : out && lead !== own ? { ...lead, result: replay(lead) } : lead
  if (own?.seed !== live?.seed) setOwn(live)
  const other = own && viewing !== 0 ? fightWith(viewing) : undefined
  // 라운드가 막 끝난 순간에는 own 이 아직 지난 전투다. 그것을 새 전투로 알고 기록을 지우지 않게 한다.
  const seen = !live ? null : other && other.seed !== own?.seed ? other : own
  // 다른 사람의 전투는 볼 때만 다시 계산한다.
  const fight = useMemo(() => (seen && seen !== own ? { ...seen, result: replay(seen) } : seen), [seen, own])
  // 승부가 나면 체력은 라운드가 끝나기 전에 바로 줄어 보인다. 내 전투의 두 사람은 빛을 맞을 때, 나머지는 바로 준다.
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
  const entrance = useMemo(() => (own ? entranceOf(own, calm.matches || out) : undefined), [own, out])
  const [began, setBegan] = useState(own)
  /** 싸우다 튕겼으면 마지막으로 본 때 */
  const from = useMemo(() => (own && rejoined ? loadClock(own.seed) : null), [own?.seed, rejoined])
  if (began !== own) {
    setBegan(own)
    setStage(entrance === 'away' && !from?.tick ? 'leave' : null)
    setReturned(!own && stage === 'back')
    // 구경하다가 전투가 시작되면 내 전투를 보여 준다.
    if (own && !out) setViewing(0)
    // 구경하다가 끝나면 기록이 내 전투로 돌아오므로 이름도 되돌린다.
    else if (began) setNames(sidesOf(began, match.players))
  }
  // 싸우다 다시 들어온 것은 시작이 아니다. 등장하는 중이었으면 연출과 함께 다시 난다.
  useEffect(() => {
    if (own && !from?.tick) playBattleStart(settings.effects)
  }, [own?.seed])
  useEffect(() => {
    if (stage !== 'arrive') return
    // 볼은 떨어지고 나서 열린다 (entrance.ts 의 comeOut).
    const id = setTimeout(() => playBallOpen(settings.effects), 400)
    return () => clearTimeout(id)
  }, [stage])
  const seed = out ? undefined : own?.seed
  useEffect(() => {
    if (seed === undefined || !log) return
    // 화면이 멈춘 동안(숨긴 탭)과 등장하는 동안에는 시계가 가지 않는다. 그때 시각만 새로 적으면 그만큼을 잃는다.
    let last = loadClock(seed)?.tick
    const keep = () => {
      const tick = log.time * CONFIG.tickRate
      if (tick !== last) saveClock(seed, { tick: (last = tick), at: Date.now() })
    }
    keep()
    const id = setInterval(keep, 1000)
    window.addEventListener('pagehide', keep)
    return () => {
      clearInterval(id)
      window.removeEventListener('pagehide', keep)
    }
  }, [seed, log])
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
  /** 벤치에 자리가 없어 열리지 못하는 구체 */
  const full = useMemo(() => new Set(me.orbs?.filter((o) => noRoom(me, o, match.phase === 'battle'))), [me, match.phase])
  /** 단추로 주울 수 있는 것. 싸우는 중에는 이번 전투의 구체(nth)가 아직 떨어지지 않았을 수 있어 뺀다. */
  const ground = me.orbs?.filter((o) => !full.has(o) && (match.phase === 'prep' || o.nth === undefined)) ?? []
  /** 그 가운데 트레이너가 닿은 것 */
  const [stuck, setStuck] = useState<Orb | null>(null)
  const mine = !out && (viewing === 0 || match.players[viewing].place !== null)
  const shown = mine || fallen ? me : match.players[viewing]
  const units = shown.units
  const send = (cmd: Command) => {
    const id = cmd.t === 'buy' && me.shop[cmd.slot]
    const done = id && apply(match, 0, cmd)
    if (done && done.ok) playCry(id, boughtStar(me.units, done.state.players[0].units, id), settings.effects)
    dispatch({ t: 'cmd', cmd })
  }
  // 상점 카드나 시너지를 가리키면 보드에 있는 그 포켓몬의 발밑이 빛난다.
  const [card, setCard] = useState<number | null>(null)
  const [type, setType] = useState<TypeId | null>(null)
  const cardId = card === null || !mine ? null : me.shop[card]
  const lit = useMemo(() => new Set(type ? UNITS.filter((u) => u.types.includes(type)).map((u) => u.id) : cardId ? [cardId] : []), [type, cardId])
  /** 내 전투를 상대의 맵에서 하는 중 */
  const visiting = entrance === 'away' && stage !== 'leave' && stage !== 'go'
  /** 내 맵이 보인다. 바닥에 떨어진 것은 내 맵에만 있다. */
  const home = viewing === 0 && !visiting && !out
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
  // 고를 때마다 selected 가 새것이라, 같은 포켓몬을 다시 눌러도 운다.
  useEffect(() => {
    const u = unitOf(selected) ?? fighterOf(selected)
    if (u) playCry(u.defId, u.star, settings.effects)
  }, [selected])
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
    // 싸우는 우리 편은 보드에 섰던 차례대로 번호를 받는다. 분신은 받지 못한다.
    const fighter = own && fight === own && t?.on === 'fighter' && log?.units.get(t.id)?.alive ? own.teams.a.filter((x) => x.pos.zone === 'board')[t.id] : null
    const u = fighter ? me.units.find((x) => x.uid === fighter.uid) : unitOf(t)
    if (!u || !me.units.includes(u)) return
    send(index === REMOVER ? { t: 'unequip', uid: u.uid } : { t: 'equip', item: index, uid: u.uid, ...(fighter && { at: log!.time * CONFIG.tickRate }) })
    setPicked(null)
  }
  /** 키보드로 유닛을 골랐다. 집어 둔 아이템이 있으면 준다. */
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
    const alive = ranked(match.players).filter((p) => p.place === null || (p.id === 0 && !out)).map((p) => p.id)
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

  /** 마지막으로 쓴 것이 마우스인가 */
  const byMouse = useRef(false)
  const stageBox = useRef<HTMLDivElement>(null)
  /** 초점이 있던 묶음과 그 안의 몇 번째였는지. 뒤의 것이 가장 나중이다. */
  const visited = useRef(new Map<Element, number>())
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const box = (e.target as Element).closest('.items, .unit-list, .players, .synergies, .cards, .shop-side, .topbar')
      if (!box) return
      visited.current.delete(box)
      visited.current.set(box, [...box.querySelectorAll('button')].indexOf(e.target as HTMLButtonElement))
    }
    window.addEventListener('focusin', onFocus)
    return () => window.removeEventListener('focusin', onFocus)
  }, [])
  // 키보드로 쓰는 중에 초점이 있던 단추가 사라지면(창 닫기, 판매, 아이템 쓰기) 있던 묶음의 가까운 단추로 옮긴다. 그대로 두면 처음부터 다시 찾아가야 한다.
  useEffect(() => {
    if (byMouse.current || waiting || document.activeElement !== document.body || !visited.current.size) return
    for (const [box, at] of [...visited.current].reverse()) {
      const list = [...box.querySelectorAll<HTMLElement>('button:not(:disabled)')]
      if (box.isConnected && list.length) return list[Math.max(0, Math.min(at, list.length - 1))].focus()
      visited.current.delete(box)
    }
    stageBox.current?.focus()
  })
  useEffect(() => {
    const onPress = () => void (byMouse.current = true)
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab') byMouse.current = false
      if (waiting || won || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 본다.
      const act = settings.shortcuts ? actionOf(settings.keys, e.code) : null
      // 탈락하면 보드를 돌아보는 것과 팀 짜기만 남는다.
      if (out && act && !['prev', 'next', 'plan'].includes(act)) return
      // Space 로 정한 기능을 쓸 때 초점이 있는 단추까지 눌리지 않게 한다. 돌아올 곳이 없으면 단추에 맡긴다.
      const taken = act && (act !== 'home' || viewing !== 0 || cloudy)
      if (taken) e.preventDefault()
      // 마우스로 누른 단추에 초점이 남아 있으면 키를 누르는 순간 브라우저가 초점 테두리를 켠다. 키보드로 옮긴 초점은 그대로 둔다.
      if ((taken || e.code === 'Escape') && byMouse.current && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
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
        setSaving(null)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPress, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPress, true)
    }
  })

  const rivals = useMemo(() => nextFoes(match.players, 0), [match.players])
  const deployed = me.units.filter((u) => u.pos.zone === 'board').length
  const item = match.phase === 'prep' && roundKind(match.round) === 'item'
  const versus = fight && (fight.b === null ? '야생 포켓몬' : `${nameOf(match.players[fight.b])}${fight.ghost ? '의 복제' : ''}`)
  return (
    <>
    {curtain !== 'gone' && <MatchLoading rejoined={rejoined} match={match} cast={cast} mine={looks} ready={drawn} leaving={curtain === 'leaving'} />}
    <div className="game" inert={waiting || won} data-out={out} data-fallen={fallen}>
      <TopBar
        waiting={waiting || !drawn || fallen || over}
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
      <div ref={stageBox} tabIndex={-1} role="group" aria-label="보드" className="stage" onContextMenu={(e) => e.preventDefault()}>
        <Suspense fallback={<p className="loading">경기장을 준비하고 있습니다</p>}>
          <Board
            units={standing}
            foes={foes}
            room={mine && match.phase === 'prep' ? me.level : undefined}
            level={mine ? me.level : undefined}
            lit={lit}
            litSide={fight && fight.a !== viewing && fight.b === viewing ? 'b' : 'a'}
            shinies={shinies}
            shinySide={below === me ? 'a' : above === me && !seen?.ghost ? 'b' : null}
            fight={fight}
            own={own}
            live={live}
            hold={waiting}
            from={from}
            speed={TOOLS ? settings.battleSpeed : 1}
            quality={settings.quality}
            selected={selected}
            onMove={mine ? (uid, to) => send({ t: 'move', uid, to }) : undefined}
            onSelect={setSelected}
            onHover={(t, on) => setHovered((old) => (on ? (same(old, t) ? old : t) : same(old, t) ? null : old))}
            onItem={(of, item, x, y) => setGear((old) => (item ? { of, item, x, y } : same(old?.of ?? null, of) ? null : old))}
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
            map={map}
            abroad={own && seen === own && !out ? visiting : !mine && !fallen}
            returned={returned && mine}
            interest={{
              who: [match.players.indexOf(below), above && match.players.indexOf(above)],
              mine: fallen ? 0 : interest(below.gold),
              foe: above && interest(above.gold),
              statues: [below.human ? looks.statue : null, above?.human && !seen?.ghost ? looks.statue : null],
              onHover: (owner, x, y) => setSaving(owner && { owner, x, y }),
            }}
            trainers={(fallen ? [] : [below, ...(above ? [above] : [])]).map((p, i) => ({ key: p.id, look: cast[p.id], hp: i && seen?.ghost ? p.hp : hpOf(p), mine: p.id === 0 }))}
            round={match.round}
            orbs={home ? me.orbs : undefined}
            full={full}
            onFull={setStuck}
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
        {gear && dragging === null && <About item={gear.item} style={{ left: `${(gear.x + 1) * 50}%`, top: `${(1 - gear.y) * 50}%`, translate: gear.x > 0.4 ? 'calc(-100% - 18px) -50%' : '18px -50%' }} />}
        <Trip stage={seen === own ? stage : null} />
        <aside className="left">
          <Synergies of={shown.id} units={units} onPoint={setType} />
          {!out && <Items
            items={me.items}
            removers={me.removers ?? 0}
            picked={picked}
            onPick={setPicked}
            onDrop={(i) => give(i, hovered)}
            onCombine={(a, b) => {
              send({ t: 'combine', a, b })
              setPicked(null)
            }}
          />}
        </aside>
        <aside className="right">
          <Players
            players={match.players}
            hpOf={hpOf}
            viewing={shown.id}
            foe={out ? null : (own?.b ?? null)}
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
          {/* 탈락한 뒤에 구경할 때 내 마지막 기록을 그 사람의 것으로 읽지 않게, 싸우는 동안만 보인다. */}
          {log && (!out || fight) && <Meter log={log} names={names} />}
        </aside>
        <section ref={panel} className="info" id="unit-info" aria-label="유닛 정보" hidden={!about || dragging !== null}>
          {about && (
            <UnitInfo
              key={`${selected!.on}${selected!.id}`}
              unit={about}
              bag={me.items}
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
          <p className="sr" role="status">
            {fight
              ? `${names.a} 대 ${versus}${above ? `, ${nameOf(above)}의 이자 ${interest(above.gold)}골드` : ''}`
              : fallen
                ? '탈락했습니다'
                : !mine
                ? `${nameOf(shown)}의 보드, 이자 ${interest(shown.gold)}골드`
                : item
                  ? '아이템 라운드입니다. 준비가 끝나면 다음을 누르세요.'
                  : `배치 ${deployed}/${me.level}${full.size ? `, 벤치에 자리가 없어 못 여는 구체 ${full.size}개` : ''}`}
          </p>
          {!out && (!mine || viewing !== 0) && (
            <button className="btn" onClick={() => visit(0)}>
              내 보드로 <Kbd of="home" />
            </button>
          )}
        </div>
        {item && me.offer && <Offer offer={me.offer} onPick={(index) => send({ t: 'pick', index })} />}
        {!out && (
          <>
            <div role="status">
              <LevelUp level={me.level} />
              <TopSynergy units={me.units} />
            </div>
            <Loot me={me} match={match} />
          </>
        )}
        <Toast view={view} />
        {fallen && <Knocked place={me.place!} onLeave={onLeave} onWatch={over ? undefined : () => {
          onWatch()
          // 누른 단추가 사라지므로, 볼 사람을 고르는 목록으로 초점을 옮긴다.
          document.querySelector<HTMLElement>('.players')?.focus()
        }} />}
        {home && !!ground.length && (
          <button className="collect" onClick={() => send({ t: 'collect', id: ground[0].id })}>
            바닥에 떨어진 것 줍기 ({ground.length}개 남음)
          </button>
        )}
        {/* 알리는 상자는 늘 두고 안만 바꾼다. 상자째 새로 생기면 화면 읽는 도구가 읽지 않는다. */}
        <div role="status">
          {home && stuck && full.has(stuck) && (
            <p className="no-room">
              벤치에 자리가 없습니다
              <small>자리를 비우면 포켓몬을 받습니다. 그때까지 바닥에 남아 있습니다.</small>
            </p>
          )}
        </div>
        {saveFailed && <p className="save-failed">브라우저가 저장을 막아 이 판은 이어할 수 없습니다.</p>}
      </div>
      {out ? !fallen && (
        <button className="leave" onClick={onLeave}>
          나가기
        </button>
      ) : <Shop me={me} send={send} selling={held && held.uid >= 0 ? held : null} round={match.round} fighting={match.phase === 'battle'} plan={plans.teams[plans.active]} onPoint={setCard} />}
    </div>
    {won && <Victory units={lastTeam(me)} trainer={cast[0]} shinies={shinies} onDone={onLeave} />}
    </>
  )
}
