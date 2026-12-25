import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import type { Fight, Pos, Unit } from '../game/types'
import { samePos, unitStats } from '../game/units'
import { ROWS, toBattleHex } from '../game/hex'
import { FloorCount, Placement, type PlacementApi } from './Placement'
import { testPause } from '../dev/TestPause'
import type { BattleLog } from '../game/battleLog'
import type { Settings } from '../save/save'
import type { Target } from '../ui/UnitInfo'
import { BENCH_Z, hexToWorld, posToWorld, worldToPos } from './coords'
import { BattlePlayer, type UnitView } from './player'
import { Effects, type EffectsApi } from './Effects'
import { Field } from './Field'
import { AutoScale, QUALITY, pixelRatio } from './quality'
import { warmUp } from './sprites'
import { CAMERA_TILT, UnitSprite, calm } from './UnitSprite'

export interface BoardProps {
  units: Unit[]
  /** 곧 싸울 야생 포켓몬 */
  foes?: Unit[]
  /** 배치할 수 있는 수. 있으면 바닥에 적는다. */
  room?: number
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
  /** 끌기 시작하면 유닛, 놓으면 null */
  onDrag?: (uid: number | null) => void
  /** 보드 밖에 놓았다. */
  onDropOut?: (uid: number, x: number, y: number) => void
  onLog?: (log: BattleLog) => void
  /** 설명 창과 그 창이 따라다닐 유닛 */
  tip?: React.RefObject<HTMLElement | null>
  pointed?: Target | null
  onDone: () => void
  /** 양옆에서 패널이 가리는 폭(px) */
  side?: number
}

/** 양옆 패널 사이에 보드와 벤치가 모두 들어오도록 카메라 거리를 맞춘다. */
const CORNERS = [-1, 1].flatMap((s) => [
  // 맨 뒷줄 유닛의 별 표시까지
  new THREE.Vector3(s * 6.7, 1.7, -6.9),
  new THREE.Vector3(s * 6.9, 0, BENCH_Z + 0.8),
])

function FitCamera({ side }: { side: number }) {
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
    cam.aspect = size.width / size.height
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
    invalidate()
  }, [camera, size, side, invalidate])
  return null
}

const viewOfUnit = (u: Unit): UnitView => ({
  id: u.uid, side: 'a', defId: u.defId, star: u.star, clone: false, items: u.items, scale: 1, ...posToWorld(u.pos),
  hp: 1, maxHp: 1, shield: 0, mana: unitStats(u).manaStart, statuses: new Set(), anim: 'idle', animFrom: 0, dir: 0, alive: true,
})
/** 상대 진영에 미리 서 있는 야생 포켓몬 */
const viewOfFoe = (u: Unit): UnitView => ({
  ...viewOfUnit(u), side: 'b', ...(u.pos.zone === 'board' ? hexToWorld(toBattleHex(u.pos, 'b')) : {}),
})
const NONE: Unit[] = []

/** 설명 창을 유닛 옆에 둔다. 오른쪽에 자리가 없으면 왼쪽에 둔다. */
const spot = new THREE.Vector3()
function follow(tip: HTMLElement, view: UnitView, camera: THREE.Camera, size: { width: number; height: number }, side: number): void {
  spot.set(view.x, 0.06, view.z - 0.5).project(camera)
  const x = ((spot.x + 1) / 2) * size.width
  const y = ((1 - spot.y) / 2) * size.height
  const [w, h] = [tip.offsetWidth, tip.offsetHeight]
  const left = x + TIP_GAP + w > size.width - side ? x - TIP_GAP - w : x + TIP_GAP
  const top = Math.max(8, Math.min(size.height - h - 8, y - h / 2))
  tip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`
}
const TIP_GAP = 44

interface Drag {
  uid: number
  x: number
  y: number
}

type IdleProps = Omit<BoardProps, 'speed' | 'quality' | 'onDone' | 'onLog' | 'side' | 'own'> & { side: number }

function Idle({ units, foes = NONE, room, fight, selected, onMove, onSelect, onHover, onDrag, onDropOut, tip, pointed, side }: IdleProps) {
  const { camera, gl, size } = useThree()
  const shown = useMemo(() => units.filter((u) => !fight || u.pos.zone === 'bench'), [units, fight])
  const views = useMemo(() => new Map([...shown.map((u) => [u.uid, viewOfUnit(u)] as const), ...foes.map((u) => [u.uid, viewOfFoe(u)] as const)]), [shown, foes])
  const [drag, setDrag] = useState<Drag | null>(null)
  const placement = useRef<PlacementApi>(null)
  const latest = useRef({ views, shown, fight, onMove, onSelect, onDrag, onDropOut })
  latest.current = { views, shown, fight, onMove, onSelect, onDrag, onDropOut }
  useFrame(() => {
    const view = pointed?.on === 'unit' && views.get(pointed.id)
    if (tip?.current && view) follow(tip.current, view, camera, size, side)
  })

  useEffect(() => {
    if (!drag) return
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
      const unit = latest.current.shown.find((u) => u.uid === drag.uid)
      const view = latest.current.views.get(drag.uid)
      if (unit && view) Object.assign(view, posToWorld(unit.pos))
    }
    const move = (e: PointerEvent) => {
      if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
        moved = true
        latest.current.onDrag?.(drag.uid)
      }
      const p = at(e)
      const view = latest.current.views.get(drag.uid)
      if (!moved || !p || !view || !latest.current.onMove) return
      Object.assign(view, { x: p.x, z: p.z })
      const to = worldToPos(p.x, p.z)
      const unit = latest.current.shown.find((u) => u.uid === drag.uid)
      placement.current?.show(to?.zone === 'board' && unit ? { r: ROWS / 2 + to.row, c: to.col } : null, unit ? unitStats(unit).range : 0)
    }
    const up = (e: PointerEvent) => {
      const { shown, onMove, onSelect, onDropOut } = latest.current
      const p = at(e)
      const to = p && worldToPos(p.x, p.z)
      const unit = shown.find((u) => u.uid === drag.uid)
      reset()
      if (!moved) onSelect({ on: 'unit', id: drag.uid })
      else if (!p) onDropOut?.(drag.uid, e.clientX, e.clientY)
      else if (to && unit && onMove && !samePos(unit.pos, to)) onMove(drag.uid, to)
      setDrag(null)
    }
    const cancel = () => {
      reset()
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      placement.current?.show(null, 0)
      latest.current.onDrag?.(null)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [drag, camera, gl])

  const grab = (uid: number) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    setDrag({ uid, x: e.clientX, y: e.clientY })
  }
  return (
    <>
      <Placement api={placement} />
      {room !== undefined && <FloorCount count={shown.filter((u) => u.pos.zone === 'board').length} max={room} />}
      {foes.map((u) => (
        <UnitSprite
          key={u.uid}
          view={views.get(u.uid)!}
          selected
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.stopPropagation()
            onSelect({ on: 'unit', id: u.uid })
          }}
          onHover={(on) => onHover?.({ on: 'unit', id: u.uid }, on)}
        />
      ))}
      {shown.map((u) => (
        <UnitSprite
          key={u.uid}
          view={views.get(u.uid)!}
          selected={selected?.on === 'unit' && selected.id === u.uid}
          onPointerDown={grab(u.uid)}
          onHover={(on) => onHover?.({ on: 'unit', id: u.uid }, on)}
        />
      ))}
    </>
  )
}

interface BattleProps extends Pick<BoardProps, 'onHover' | 'onSelect' | 'onLog' | 'tip' | 'pointed'> {
  side: number
  fight: Fight
  own: Fight
  speed: number
  paused: boolean
  effects: React.RefObject<EffectsApi | null>
  onDone: () => void
}

function Battle({ fight, own, speed, paused, effects, onDone, onHover, onSelect, onLog, tip, pointed, side }: BattleProps) {
  const { camera, size } = useThree()
  const home = useMemo(() => new BattlePlayer(own.result.events), [own])
  const player = useMemo(() => (fight === own ? home : new BattlePlayer(fight.result.events).seek(home.tick)), [fight, own, home])
  const finished = useRef(false)
  useEffect(() => onLog?.(player.log), [player, onLog])
  useFrame((_, dt) => {
    if (paused) return
    if (!testPause.on) {
      effects.current?.play(player.step(dt, speed), player.views)
      if (player !== home) {
        home.step(dt, speed)
        // 보던 전투가 먼저 끝나도 시계는 내 전투를 따라 간다.
        player.log.time = home.log.time
      }
    }
    const view = pointed?.on === 'fighter' && player.views.get(pointed.id)
    if (tip?.current && view) follow(tip.current, view, camera, size, side)
    if (home.done && !finished.current) {
      finished.current = true
      onLog?.(home.log)
      onDone()
    }
  })
  const now = () => player.tick / CONFIG.tickRate
  return [...player.views.values()].map((v) => (
    <UnitSprite
      key={v.id}
      view={v}
      now={now}
      onPointerDown={(e) => {
        if (e.button !== 0 || !v.alive) return
        e.stopPropagation()
        onSelect({ on: 'fighter', id: v.id })
      }}
      onHover={(on) => onHover?.({ on: 'fighter', id: v.id }, on)}
    />
  ))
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

export default function Board({ fight, own = fight, speed, quality, onDone, side = 236, onLog, ...rest }: BoardProps) {
  const [dpr, setDpr] = useState(1)
  const world = useRef<THREE.Group>(null)
  const effects = useRef<EffectsApi>(null)
  const [lost, setLost] = useState(false)
  useEffect(warmUp, [])
  return (
    <>
      <Canvas
        flat
        dpr={dpr}
        camera={{ fov: 26 }}
        onPointerMissed={() => rest.onSelect(null)}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => setLost(true))
          gl.domElement.addEventListener('webglcontextrestored', () => setLost(false))
        }}
      >
        <FitCamera side={side} />
        <Resolution quality={quality} onChange={setDpr} />
        <group ref={world}>
          <Field fighting={!!fight} />
          <Idle fight={fight} side={side} {...rest} />
          {fight && own && <Battle fight={fight} own={own} speed={speed} paused={lost} effects={effects} onDone={onDone} onLog={onLog} onHover={rest.onHover} onSelect={rest.onSelect} tip={rest.tip} pointed={rest.pointed} side={side} />}
          <Effects key={quality} ref={effects} world={world} max={calm.matches ? QUALITY.low.particles : QUALITY[quality].particles} />
        </group>
      </Canvas>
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
