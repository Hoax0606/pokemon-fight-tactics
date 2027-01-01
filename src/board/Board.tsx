import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import type { Fight, ItemId, Orb, Pos, Side, Star, StartStats, Stats, Unit } from '../game/types'
import { countTypes, tiersUp } from '../game/synergy'
import { samePos, unitStats } from '../game/units'
import type { TrainerId } from '../data/trainers'
import { unitDef } from '../data/units'
import { ROWS, toBattleHex } from '../game/hex'
import { startStats } from '../game/battle/sim'
import { FloorCount, Placement, type PlacementApi } from './Placement'
import { testPause } from '../dev/TestPause'
import type { BattleLog } from '../game/battleLog'
import type { Clock, Settings } from '../save/save'
import type { Target } from '../ui/UnitInfo'
import { FLIGHT, Volley, volleyOf } from './aftermath'
import { hpLoss } from '../game/match'
import { BENCH_Z, type Point, across, hexToWorld, posToWorld, worldToPos } from './coords'
import { Balls } from './Balls'
import { type EntranceKind, type Stage, comeOutAll, outTime } from './entrance'
import { BattlePlayer, STANDING, type UnitView } from './player'
import { Effects, type EffectsApi } from './Effects'
import { EVOLVE, evolveSpeed, risen } from './evolve'
import { Field } from './Field'
import { Interest, type InterestProps } from './Interest'
import { HOME } from './stroll'
import { Orbs } from './Orbs'
import { Trainer, type TrainerApi } from './Trainer'
import { type TagApi, TrainerTag } from './TrainerTag'
import { AutoScale, QUALITY, pixelRatio } from './quality'
import { WIND } from './skillScenes'
import { CAMERA_TILT, UnitSprite, calm } from './UnitSprite'

/** 위아래에 떠 있는 상단 표시와 상점이 가리는 높이. 보드는 그 사이에 맞추고 맵은 화면 끝까지 그린다. */
export interface Pad {
  top: number
  bottom: number
}
const NO_PAD: Pad = { top: 0, bottom: 0 }

export interface BoardProps {
  /** 로딩 화면이 가리고 있다. 전투는 흐르지만 결과는 걷힌 뒤에 보여 준다. */
  hold?: boolean
  /** 튕겼다 돌아왔으면 내 전투를 마지막으로 본 때. 그 뒤로 흐른 시간만큼 앞으로 가 있다. */
  from?: Clock | null
  units: Unit[]
  /** 곧 싸울 야생 포켓몬 */
  foes?: Unit[]
  /** 배치할 수 있는 수. 있으면 바닥에 적는다. */
  room?: number
  /** 내 보드일 때의 레벨. 오르면 효과가 나온다. */
  level?: number
  /** 발밑을 밝혀 어디 있는지 알려 줄 포켓몬 */
  lit?: ReadonlySet<string>
  /** 전투에서 lit 이 가리키는 진영. 보고 있는 사람이 위쪽일 수 있다. */
  litSide?: Side
  /** 이로치로 보일 내 포켓몬 */
  shinies?: ReadonlySet<string>
  /** 내 포켓몬이 선 쪽. 내 것이 없으면 null */
  shinySide?: Side | null
  /** 보고 있는 전투 */
  fight: Fight | null
  /** 내 전투. 다른 전투를 봐도 이 전투가 끝나야 라운드가 끝난다. */
  own?: Fight | null
  speed: 1 | 2
  quality: Settings['quality']
  selected: Target | null
  /** 없으면 구경만 한다. */
  onMove?: (uid: number, to: Pos) => void
  onSelect: (target: Target | null) => void
  onHover?: (target: Target, on: boolean) => void
  /** 유닛이 든 아이템에 마우스가 올라왔다. */
  onItem?: (target: Target, item: ItemId | null, x: number, y: number) => void
  /** 유닛을 우클릭했다. */
  /** at 은 누른 때. 같은 누름으로 닫힌 창을 다시 열지 않게 한다. */
  onInspect?: (target: Target, at?: number) => void
  /** 끌기 시작하면 유닛, 놓으면 null */
  onDrag?: (uid: number | null) => void
  /** 끌던 유닛을 놓을 때마다 부른다. 보드 위에 뜬 상점에 놓아 처리했으면 true */
  onDropOut?: (uid: number, x: number, y: number) => boolean
  onLog?: (log: BattleLog) => void
  pointed?: Target | null
  /** 내 전투의 승부가 났을 때. 조금 뒤에 onDone 이 온다. */
  onResult?: () => void
  pad?: Pad
  /** 내 전투를 시작하는 모습 */
  entrance?: EntranceKind
  onStage?: (stage: Stage | null) => void
  /** 내 맵의 이름. 없으면 1번 도로 */
  map?: string
  /** 다른 사람의 맵. 좌우를 뒤집어 다른 곳임을 알린다. */
  abroad?: boolean
  /** 상대 맵에서 막 돌아왔다. 보드의 유닛이 볼에서 나온다. */
  returned?: boolean
  /** 보드 옆 받침대로 보여 줄 이자 */
  interest?: InterestProps
  /** 아래쪽과 위쪽에 선 사람. key 가 바뀌면 처음 자리로 돌아간다. mine 이면 우클릭으로 걷는다. */
  trainers?: readonly { key: number; look: TrainerId; hp: number; mine?: boolean }[]
  /** 지금 라운드. 전투가 끝나고 잃는 체력을 센다. */
  round?: number
  /** 아직 줍지 않은 내 구체 */
  orbs?: readonly Orb[]
  onCollect?: (id: number) => void
  /** 벤치에 자리가 없어 열지 않는 구체와, 그것이 떨어졌을 때 */
  full?: ReadonlySet<Orb>
  onFull?: (orb: Orb | null) => void
  /** 내 전투의 지금 결과. 싸우는 중에 아이템을 주면 own 에서 바뀐다. */
  live?: Fight | null
  /** 내 전투에서 진 트레이너가 맞았다. side 는 맞은 쪽이다. */
  onHurt?: (side: Side, amount: number) => void
  onDone: () => void
  /** 첫 장면을 그렸다. */
  onDrawn?: () => void
  /** 양옆에서 패널이 가리는 폭(px) */
  side?: number
}

/** 양옆 패널 사이에 보드와 벤치가 모두 들어오도록 카메라 거리를 맞춘다. */
const CORNERS = [-1, 1].flatMap((s) => [
  // 맨 뒷줄 유닛의 별 표시까지
  new THREE.Vector3(s * 6.7, 1.7, -6.9),
  new THREE.Vector3(s * 6.9, 0, BENCH_Z + 0.8),
])

function FitCamera({ side, pad }: { side: number; pad: Pad }) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const roomX = Math.max(0.3, 1 - (2 * side) / size.width)
    const p = new THREE.Vector3()
    const place = (d: number, z: number) => {
      cam.position.set(0, Math.sin(CAMERA_TILT) * d, z + Math.cos(CAMERA_TILT) * d)
      cam.lookAt(0, 0, z)
      cam.updateMatrixWorld()
    }
    cam.fov = 26
    const inner = size.height - pad.top - pad.bottom
    // 창 크기가 바뀔 때 R3F 가 비율을 덮어쓰지 않게 한다.
    Object.assign(cam, { manual: true })
    cam.clearViewOffset()
    cam.aspect = size.width / inner
    cam.updateProjectionMatrix()
    const [ceiling, floor] = [0.98, -0.98]
    let [near, far, z] = [8, 90, 0.8]
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2
      place(d, z)
      const ys = CORNERS.map((c) => p.copy(c).project(cam).y)
      const xs = CORNERS.map((c) => Math.abs(p.copy(c).project(cam).x))
      const [top, bottom] = [Math.max(...ys), Math.min(...ys)]
      z -= ((top + bottom) / 2 - (ceiling + floor) / 2) * d * 0.25
      if (Math.max(...xs) < roomX && top - bottom < ceiling - floor) far = d
      else near = d
    }
    place(far, z)
    cam.setViewOffset(size.width, inner, 0, -pad.top, size.width, size.height)
    invalidate()
  }, [camera, size, side, pad, invalidate])
  return null
}

/** s 는 시너지까지 받은 능력치. 벤치에 있으면 유닛의 능력치 그대로다. */
const viewOfUnit = (u: Unit, s: Pick<Stats, 'hp' | 'manaStart'> = unitStats(u)): UnitView => ({
  id: u.uid, side: 'a', defId: u.defId, star: u.star, clone: false, items: u.items, scale: 1, ...posToWorld(u.pos),
  hp: s.hp, maxHp: s.hp, shield: 0, mana: s.manaStart, statuses: new Set(), anim: 'idle', animFrom: 0, dir: 0, alive: true, ...STANDING,
})
/** 상대 진영에 미리 서 있는 야생 포켓몬이나, 위쪽 벤치에 있는 상대의 유닛 */
const viewOfFoe = (u: Unit, s?: StartStats): UnitView => ({
  ...viewOfUnit(u, s), side: 'b', ...(u.pos.zone === 'board' ? hexToWorld(toBattleHex(u.pos, 'b')) : across(posToWorld(u.pos))),
})
const NONE: Unit[] = []

/** 우클릭. 맥에서는 Ctrl 을 누른 클릭도 같다. 겹친 유닛 가운데 맨 앞만 받는다. */
function inspects(e: ThreeEvent<PointerEvent>): boolean {
  if (e.button !== 2 && !(e.button === 0 && e.ctrlKey)) return false
  e.stopPropagation()
  return true
}

type IdleProps = Omit<BoardProps, 'speed' | 'quality' | 'onDone' | 'onLog' | 'onResult' | 'onStage' | 'entrance' | 'map' | 'abroad' | 'interest' | 'trainers' | 'round' | 'orbs' | 'onCollect' | 'full' | 'onFull' | 'live' | 'onHurt' | 'side' | 'own' | 'pad'> & { effects: React.RefObject<EffectsApi | null> }

function Idle({ effects, units, foes = NONE, room, level, lit, litSide = 'a', shinies, shinySide = 'a', fight, selected, onMove, onSelect, onHover, onItem, onDrag, onDropOut, onInspect, pointed, returned }: IdleProps) {
  const { camera, gl } = useThree()
  const shown = useMemo(() => units.filter((u) => !fight || u.pos.zone === 'bench'), [units, fight])
  const views = useMemo(() => {
    const [ours, theirs] = [startStats(shown), startStats(foes)]
    return new Map([...shown.map((u) => [u.uid, viewOfUnit(u, ours.get(u.uid))] as const), ...foes.map((u) => [u.uid, viewOfFoe(u, theirs.get(u.uid))] as const)])
  }, [shown, foes])
  const release = useRef<(() => void) | null>(null)
  const placement = useRef<PlacementApi>(null)
  const latest = useRef({ views, shown, fight, onMove, onSelect, onDrag, onDropOut })
  latest.current = { views, shown, fight, onMove, onSelect, onDrag, onDropOut }
  const back = useRef(0)
  const seen = useRef(new Map<number, Star>())
  /** 진화하는 유닛과 지난 시간. 유닛 목록이 바뀌면 view 가 새로 생기므로 여기에 둔다. */
  const evolving = useRef(new Map<number, number>())
  useLayoutEffect(() => {
    for (const uid of risen(seen.current, units)) evolving.current.set(uid, 0)
    // 새 모습이 한 장 먼저 비치지 않게 그리기 전에 알린다.
    if (!calm.matches) for (const [uid, t] of evolving.current) if (views.has(uid)) views.get(uid)!.evolving = t
  }, [units, views])
  // 다른 사람의 보드를 보는 동안에는 내 것과 견주지 않는다.
  const mine = !!onMove
  // 내 보드에서 나던 효과가 다른 사람의 보드에 남지 않게 한다.
  useEffect(() => {
    if (!mine) effects.current?.clear()
  }, [mine, effects])
  const had = useRef<{ units: Unit[]; level?: number }>(null)
  /** 최고 시너지 알림이 떠 있는 동안(styles.css 의 .top-synergy, 2.6초) 겹치는 배치 수를 숨긴다. */
  const [cheer, setCheer] = useState(0)
  useEffect(() => {
    if (!cheer) return
    const timer = setTimeout(() => setCheer(0), 2600)
    return () => clearTimeout(timer)
  }, [cheer])
  useEffect(() => {
    if (!mine) return
    const before = had.current
    had.current = { units, level }
    if (!before) return
    if (level && before.level && level > before.level) effects.current?.levelUp()
    // 한꺼번에 켜지면 차례로 나와 뭉치지 않는다.
    const ups = tiersUp(countTypes(before.units), countTypes(units))
    if (ups.some((u) => u.top)) setCheer((n) => n + 1)
    for (const [i, { type, tier }] of ups.entries())
      effects.current?.synergy(units.filter((u) => u.pos.zone === 'board' && unitDef(u.defId).types.includes(type)).flatMap((u) => views.get(u.uid) ?? []), type, tier, i * 0.15)
  }, [mine, units, level, views, effects])
  const movers = useMemo(() => shown.filter((u) => u.pos.zone === 'board').map((u) => views.get(u.uid)!), [shown, views])
  useFrame((_, dt) => {
    // 화면을 덮은 볼이 열린 뒤에 꺼낸다.
    if (!returned || calm.matches) {
      if (back.current) for (const v of movers) Object.assign(v, STANDING)
      back.current = 0
    } else if (back.current <= 0.3 + outTime(movers.length)) comeOutAll(movers, (back.current += Math.min(dt, 0.1)) - 0.3)
    for (const [uid, t] of evolving.current) {
      const v = views.get(uid)
      if (v && v.out < 1) continue
      if (v && t === 0) effects.current?.evolve(v)
      const next = t + Math.min(dt, 0.1) * (v ? evolveSpeed(v.star) : 1)
      const over = !v || calm.matches || next >= EVOLVE.end
      if (over) evolving.current.delete(uid)
      else evolving.current.set(uid, next)
      if (v) v.evolving = over ? undefined : next
    }
  })

  useEffect(() => () => release.current?.(), [])
  // 누르는 순간에 바로 듣는다. 그린 뒤에 들으면 그 사이에 뗀 것을 놓쳐 유닛이 마우스에 붙는다.
  const grab = (uid: number) => (e: ThreeEvent<PointerEvent>) => {
    if (inspects(e)) return onInspect?.({ on: 'unit', id: uid }, e.timeStamp)
    if (e.button !== 0) return
    e.stopPropagation()
    release.current?.()
    const start = { x: e.clientX, y: e.clientY }
    const ray = new THREE.Raycaster()
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const hit = new THREE.Vector3()
    let moved = false
    const at = (e: PointerEvent) => {
      const box = gl.domElement.getBoundingClientRect()
      const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
        camera,
      )
      return inside && ray.ray.intersectPlane(ground, hit) ? hit : null
    }
    const reset = () => {
      const unit = latest.current.shown.find((u) => u.uid === uid)
      const view = latest.current.views.get(uid)
      if (unit && view) Object.assign(view, posToWorld(unit.pos))
    }
    const move = (e: PointerEvent) => {
      // 창 밖에서 떼면 pointerup 이 오지 않는다. 어디에 놓았는지 모르므로 제자리로 돌린다.
      if (!(e.buttons & 1)) return cancel()
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        moved = true
        latest.current.onDrag?.(uid)
      }
      const p = at(e)
      const view = latest.current.views.get(uid)
      if (!moved || !p || !view || !latest.current.onMove) return
      Object.assign(view, { x: p.x, z: p.z })
      const to = worldToPos(p.x, p.z)
      const unit = latest.current.shown.find((u) => u.uid === uid)
      placement.current?.show(to?.zone === 'board' && unit ? { r: ROWS / 2 + to.row, c: to.col } : null, unit ? unitStats(unit).range : 0)
    }
    const up = (e: PointerEvent) => {
      const { shown, onMove, onSelect, onDropOut } = latest.current
      const p = at(e)
      const to = p && worldToPos(p.x, p.z)
      const unit = shown.find((u) => u.uid === uid)
      cancel()
      if (!moved) onSelect({ on: 'unit', id: uid })
      else if (!onDropOut?.(uid, e.clientX, e.clientY) && to && unit && onMove && !samePos(unit.pos, to)) onMove(uid, to)
    }
    const cancel = () => release.current?.()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    release.current = () => {
      release.current = null
      reset()
      placement.current?.show(null, 0)
      latest.current.onDrag?.(null)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }
  return (
    <>
      <Placement api={placement} />
      {returned && <Balls views={views} />}
      {room !== undefined && !cheer && <FloorCount count={shown.filter((u) => u.pos.zone === 'board').length} max={room} />}
      {foes.map((u) => (
        <UnitSprite
          key={u.uid}
          view={views.get(u.uid)!}
          selected={u.pos.zone === 'board'}
          shiny={shinySide === 'b' && shinies?.has(u.defId)}
          lit={(litSide === 'b' && lit?.has(u.defId)) || (pointed?.on === 'unit' && pointed.id === u.uid)}
          onPointerDown={(e) => {
            if (inspects(e)) return onInspect?.({ on: 'unit', id: u.uid }, e.timeStamp)
            if (e.button !== 0) return
            e.stopPropagation()
            onSelect({ on: 'unit', id: u.uid })
          }}
          onHover={(on) => onHover?.({ on: 'unit', id: u.uid }, on)}
          onItem={(item, x, y) => onItem?.({ on: 'unit', id: u.uid }, item, x, y)}
        />
      ))}
      {shown.map((u) => (
        <UnitSprite
          key={u.uid}
          view={views.get(u.uid)!}
          selected={selected?.on === 'unit' && selected.id === u.uid}
          shiny={shinySide === 'a' && shinies?.has(u.defId)}
          lit={(litSide === 'a' && lit?.has(u.defId)) || (pointed?.on === 'unit' && pointed.id === u.uid)}
          onPointerDown={grab(u.uid)}
          onHover={(on) => onHover?.({ on: 'unit', id: u.uid }, on)}
          onItem={(item, x, y) => onItem?.({ on: 'unit', id: u.uid }, item, x, y)}
        />
      ))}
    </>
  )
}

/** 진 트레이너와 이긴 트레이너를 찾는 곳. 0은 아래, 1은 위에 선 사람이다. */
type People = React.RefObject<(TrainerApi | null)[]>
/** 구체 색에 맞춘 효과 색 */
const ORB_FX = { grey: 'steel', blue: 'water', gold: 'electric', loose: 'electric' } as const
const body = ({ x, z }: Point) => ({ x, y: 0.55, z })

interface BattleProps extends Pick<BoardProps, 'onHover' | 'onItem' | 'onSelect' | 'onInspect' | 'onLog' | 'pointed' | 'lit' | 'litSide' | 'shinies' | 'shinySide'> {
  fight: Fight
  own: Fight
  live: Fight
  speed: number
  paused: boolean
  effects: React.RefObject<EffectsApi | null>
  people: People
  /** 내 전투의 시계(틱). 구체가 언제 떨어질지 여기에 맞춘다. */
  clock: React.RefObject<number>
  onHurt?: (side: Side, amount: number) => void
  round: number
  onDone: () => void
  onResult?: () => void
  entrance?: EntranceKind
  from: Clock | null
  hold: boolean
  onStage?: (stage: Stage | null) => void
}

function Battle({ from, hold, fight, own, live, speed, paused, effects, people, clock, round, onDone, onHurt, onResult, entrance, onStage, onHover, onItem, onSelect, onInspect, onLog, pointed, lit, litSide = 'a', shinies, shinySide = 'a' }: BattleProps) {
  const home = useMemo(() => {
    const player = new BattlePlayer(own.result.events, entrance)
    return from ? player.resume(from.tick, (Date.now() - from.at) / 1000) : player
  }, [own, entrance, from])
  const player = useMemo(() => (fight === own ? home : new BattlePlayer(fight.result.events).seek(home.tick)), [fight, own, home])
  useLayoutEffect(() => home.swap(live.result.events), [home, live])
  // 아이템을 받으면 체력바에 그린다.
  const [, geared] = useReducer((n: number) => n + 1, 0)
  const finished = useRef(false)
  const told = useRef(false)
  const volleys = useRef<Volley[]>([])
  const stage = useRef<Stage | null>(undefined)
  useEffect(() => onLog?.(player.log), [player, onLog])
  useEffect(() => () => effects.current?.unbind(), [player, effects])
  useLayoutEffect(() => {
    clock.current = home.tick
    return () => void (clock.current = Infinity)
  }, [clock])
  useFrame((_, dt) => {
    if (paused || (hold && home.over)) return
    if (!testPause.on) {
      // 내 전투가 시작되기 전에는 구경하는 전투도 기다린다.
      if (player === home || !home.waiting) {
        const events = player.step(dt, speed)
        effects.current?.play(events, player.views, player.tick)
        if (events.some((e) => e.k === 'gear')) geared()
        for (const v of player.born()) effects.current?.split(v)
        const ahead = WIND * speed * CONFIG.tickRate
        for (let e = player.waiting ? null : player.nextCast(ahead); e; e = player.nextCast(ahead))
          if (!e.again) effects.current?.wind(player.views.get(e.id)!, Math.max(0.1, (e.t - player.tick) / CONFIG.tickRate / speed))
      }
      if (player !== home) {
        home.step(dt, speed)
        // 보던 전투가 먼저 끝나도 시계는 내 전투를 따라 간다.
        player.log.time = home.log.time
      }
    }
    clock.current = home.over ? Infinity : home.tick
    if (home.stage !== stage.current) onStage?.((stage.current = home.stage))
    if (home.over && !told.current) {
      told.current = true
      onResult?.()
      // 복제의 주인은 체력을 잃지 않는다. 야생은 트레이너가 없다.
      const { a, b } = live.result.survivors
      volleys.current = [new Volley(volleyOf(hpLoss(round, live, 'a'), b), 0)]
      if (own.b !== null && !own.ghost) volleys.current.push(new Volley(volleyOf(hpLoss(round, live, 'b'), a), 1))
    }
    for (const v of volleys.current)
      v.step(
        dt,
        (s) => {
          const to = people.current[v.target]
          if (!to || calm.matches || player !== home) return
          const team = v.target ? 'a' : 'b'
          const alive = [...player.views.values()].filter((u) => u.alive && u.side === team)
          const boss = people.current[1 - v.target]
          // 야생은 트레이너가 없어 남은 피해도 포켓몬이 던진다.
          const by = s.from !== null ? alive[s.from] : boss ? null : alive[0]
          const from = by ?? boss?.at()
          if (from) effects.current?.hurl(body(from), body(to.at()), by ? unitDef(by.defId).types[0] : 'fire', s.from === null, FLIGHT)
        },
        (s) => {
          onHurt?.(v.target ? 'b' : 'a', s.amount)
          const to = people.current[v.target]
          if (!to || player !== home) return
          to.flinch()
          if (!calm.matches) effects.current?.pop(body(to.at()), 'fire', s.from === null)
        },
      )
    if (home.done && !finished.current) {
      finished.current = true
      onLog?.(home.log)
      onDone()
    }
  })
  // 탭을 숨기면 화면이 멈춘다. 돌아왔을 때 그동안의 전투를 흘려보낸다.
  useEffect(() => {
    let left = document.hidden ? Date.now() : 0
    const onTurn = () => {
      if (document.hidden) return void (left = Date.now())
      if (!left || testPause.on) return
      const away = (Date.now() - left) / 1000
      left = 0
      const waited = home.waiting ? home.time : 0
      home.pass(away)
      // 구경하던 전투는 내 전투가 시작된 뒤부터 흐른다.
      if (player !== home) player.pass(Math.max(0, away + waited))
      player.log.time = home.log.time
      geared()
    }
    document.addEventListener('visibilitychange', onTurn)
    return () => document.removeEventListener('visibilitychange', onTurn)
  }, [home, player])
  const now = () => player.time
  const fighters = [...player.views.values()].map((v) => (
    <UnitSprite
      key={v.id}
      view={v}
      now={now}
      shiny={v.side === shinySide && shinies?.has(v.defId)}
      lit={(v.side === litSide && lit?.has(v.defId)) || (pointed?.on === 'fighter' && pointed.id === v.id)}
      onPointerDown={(e) => {
        if (!v.alive || v.out < 1) return
        if (inspects(e)) return onInspect?.({ on: 'fighter', id: v.id }, e.timeStamp)
        if (e.button !== 0) return
        e.stopPropagation()
        onSelect({ on: 'fighter', id: v.id })
      }}
      onHover={(on) => onHover?.({ on: 'fighter', id: v.id }, on)}
      onItem={(item, x, y) => onItem?.({ on: 'fighter', id: v.id }, item, x, y)}
    />
  ))
  return (
    <>
      <Balls views={player.views} />
      {fighters}
    </>
  )
}

/** 화면 크기와 화질 설정에 맞춰 해상도를 정하고, 자동이면 프레임을 보며 조절한다. */
function Resolution({ quality, onChange }: { quality: Settings['quality']; onChange: (dpr: number) => void }) {
  const { width, height } = useThree((s) => s.size)
  const auto = useRef(new AutoScale())
  const apply = () => {
    const scale = quality === 'auto' ? auto.current.scale : 1
    onChange(pixelRatio(width, height, window.devicePixelRatio, QUALITY[quality].maxPixels, scale))
  }
  useEffect(apply, [quality, width, height])
  useFrame((_, dt) => {
    if (quality === 'auto' && auto.current.sample(dt * 1000)) apply()
  })
  return null
}

export default function Board({ fight, own = fight, speed, quality, hold = false, from = null, onDone, onDrawn, onResult, entrance, onStage, map = 'road', abroad = false, interest, trainers = [], round = 1, orbs, onCollect, full, onFull, live, onHurt, side = 236, pad = NO_PAD, onLog, ...rest }: BoardProps) {
  const [dpr, setDpr] = useState(1)
  const world = useRef<THREE.Group>(null)
  const effects = useRef<EffectsApi>(null)
  const people = useRef<(TrainerApi | null)[]>([])
  const tags = useRef<(TagApi | null)[]>([])
  const clock = useRef(fight ? 0 : Infinity)
  const mine = trainers.findIndex((t) => t.mine)
  const me = () => people.current[mine]
  // 구체를 줍던 트레이너가 싸움을 가리지 않게 제자리로 돌려보낸다.
  const fighting = !!fight
  useEffect(() => {
    if (fighting) people.current[mine]?.walkTo(mine ? across(HOME) : HOME)
  }, [fighting, mine])
  const [lost, setLost] = useState(false)
  return (
    <>
      <Canvas
        flat
        dpr={dpr}
        camera={{ fov: 26 }}
        // 윈도우에서는 우클릭을 뗄 때 빗나갈 수 있다. 고른 것을 놓는 것은 왼쪽 클릭만 센다.
        onPointerMissed={(e) => {
          if (e.type === 'click') rest.onSelect(null)
          else if (e.type === 'contextmenu') me()?.go(e.clientX, e.clientY)
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => setLost(true))
          gl.domElement.addEventListener('webglcontextrestored', () => setLost(false))
          // 첫 장면에서 셰이더를 만드느라 멈칫한다. 그것까지 끝난 뒤에 알린다.
          requestAnimationFrame(() => requestAnimationFrame(() => onDrawn?.()))
        }}
      >
        <FitCamera side={side} pad={pad} />
        <Resolution quality={quality} onChange={setDpr} />
        <group ref={world}>
          <Field map={map} fighting={!!fight} abroad={abroad} />
          {interest && <Interest {...interest} onGround={(x, y) => me()?.go(x, y)} />}
          {trainers.map(({ key, look }, i) => (
            <Trainer key={`${key}:${i}`} ref={(t) => void (people.current[i] = t)} look={look} home={i ? across(HOME) : HOME} onMove={(x, y) => tags.current[i]?.move(x, y)} />
          ))}
          {!!orbs?.length && (
            <Orbs
              orbs={orbs}
              clock={clock}
              full={full}
              onFull={onFull}
              at={() => me()?.at()}
              onGo={(to) => me()?.walkTo(to)}
              onCollect={(orb, at) => {
                effects.current?.pop(body(at), ORB_FX[orb.look], orb.look === 'gold')
                onCollect?.(orb.id)
              }}
            />
          )}
          <Idle effects={effects} fight={fight} {...rest} />
          {fight && own && <Battle people={people} clock={clock} onHurt={onHurt} round={round} fight={fight} own={own} live={live ?? own} speed={speed} paused={lost} hold={hold} from={from} effects={effects} onDone={onDone} onResult={onResult} entrance={entrance} onStage={onStage} onLog={onLog} onHover={rest.onHover} onItem={rest.onItem} onSelect={rest.onSelect} onInspect={rest.onInspect} pointed={rest.pointed} lit={rest.lit} litSide={rest.litSide} shinies={rest.shinies} shinySide={rest.shinySide} />}
          <Effects key={quality} ref={effects} world={world} max={calm.matches ? QUALITY.low.particles : QUALITY[quality].particles} />
        </group>
      </Canvas>
      {trainers.map(({ key, hp }, i) => (
        <TrainerTag key={`${key}:${i}`} ref={(t) => void (tags.current[i] = t)} hp={hp} foe={!!i} />
      ))}
      {lost && (
        <div className="lost" role="alert">
          <p>그래픽 연결이 끊겼습니다. 잠시 기다려도 돌아오지 않으면 다시 불러오세요.</p>
          <button className="btn primary" onClick={() => location.reload()}>
            다시 불러오기
          </button>
        </div>
      )}
    </>
  )
}
