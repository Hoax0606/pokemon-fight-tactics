import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { COLS, ROWS } from '../game/hex'
import type { Fight, Pos, Unit } from '../game/types'
import { samePos } from '../game/units'
import type { Settings } from '../save/save'
import { BENCH_STEP, BENCH_Z, HEX_RADIUS, hexToWorld, posToWorld, worldToPos } from './coords'
import { BattlePlayer, type UnitView } from './player'
import { Effects, type EffectsApi } from './Effects'
import { AutoScale, QUALITY, pixelRatio } from './quality'
import { CAMERA_TILT, UnitSprite, calm } from './UnitSprite'

export interface BoardProps {
  units: Unit[]
  fight: Fight | null
  speed: 1 | 2
  quality: Settings['quality']
  selected: number | null
  /** 없으면 구경만 한다. */
  onMove?: (uid: number, to: Pos) => void
  onSelect: (uid: number | null) => void
  onDone: () => void
}

const hexGeometry = new THREE.CylinderGeometry(HEX_RADIUS * 0.95, HEX_RADIUS * 0.95, 0.3, 6)
const benchGeometry = new THREE.BoxGeometry(BENCH_STEP * 0.92, 0.3, BENCH_STEP * 0.92)
const cursorGeometry = new THREE.RingGeometry(0.62, 0.8, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2)
const treeGeometry = new THREE.ConeGeometry(0.9, 2.2, 7).translate(0, 1.4, 0)
const rockGeometry = new THREE.DodecahedronGeometry(0.5)

interface Prop {
  x: number
  y?: number
  z: number
  s?: number
  color: string
}

function Instances({ geometry, items }: { geometry: THREE.BufferGeometry; items: Prop[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    items.forEach(({ x, y = 0, z, s = 1, color }, i) => {
      mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z))
      mesh.setColorAt(i, c.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]}>
      <meshLambertMaterial />
    </instancedMesh>
  )
}

const TILES: Prop[] = Array.from({ length: ROWS * COLS }, (_, i) => {
  const [r, c] = [Math.floor(i / COLS), i % COLS]
  const mine = r >= ROWS / 2
  const odd = (r + c) % 2
  return { ...hexToWorld({ r, c }), y: -0.15, color: mine ? (odd ? '#b5de86' : '#a9d57a') : odd ? '#ecd59c' : '#e4ca8c' }
})
const BENCH: Prop[] = Array.from({ length: CONFIG.benchSize }, (_, slot) => ({
  ...posToWorld({ zone: 'bench', slot }), y: -0.15, color: slot % 2 ? '#d9e3dc' : '#cdd9d1',
}))
const around = (n: number, near: number, seed: number): { x: number; z: number; k: number }[] =>
  Array.from({ length: n }, (_, i) => {
    const k = ((i * 7919 + seed) % 97) / 97
    const side = i % 2 ? 1 : -1
    return { x: side * (near + k * 7), z: -11 + (i / n) * 22, k }
  })
const TREES: Prop[] = [
  ...around(26, 8.8, 13),
  ...Array.from({ length: 13 }, (_, i) => ({ x: -13 + i * 2.2, z: -9.6 - (i % 3), k: (i % 4) / 4 })),
].map(({ x, z, k }) => ({ x, z, s: 0.8 + k * 0.7, color: k > 0.5 ? '#3f8a4b' : '#4f9c50' }))
const ROCKS: Prop[] = around(10, 7.6, 41).map(({ x, z, k }) => ({ x, z, y: 0.1, s: 0.5 + k * 0.6, color: '#a9b0a2' }))

function Field() {
  return (
    <>
      <color attach="background" args={['#6db45e']} />
      <hemisphereLight args={['#ffffff', '#8fae7a', 2.2]} />
      <directionalLight position={[-6, 12, 5]} intensity={1.6} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.3}>
        <planeGeometry args={[80, 60]} />
        <meshLambertMaterial color="#6db45e" />
      </mesh>
      <mesh position={[0, -0.24, 0]}>
        <boxGeometry args={[14.6, 0.16, 12]} />
        <meshLambertMaterial color="#5b9a4f" />
      </mesh>
      <mesh position={[0, -0.24, BENCH_Z]}>
        <boxGeometry args={[CONFIG.benchSize * BENCH_STEP + 0.5, 0.16, 1.8]} />
        <meshLambertMaterial color="#7f9c8b" />
      </mesh>
      <Instances geometry={hexGeometry} items={TILES} />
      <Instances geometry={benchGeometry} items={BENCH} />
      <Instances geometry={treeGeometry} items={TREES} />
      <Instances geometry={rockGeometry} items={ROCKS} />
    </>
  )
}

/** 양옆 패널 사이에 보드와 벤치가 모두 들어오도록 카메라 거리를 맞춘다. */
const SIDE_PANEL = 236
const CORNERS = [-1, 1].flatMap((s) => [
  // 맨 뒷줄 유닛의 별 표시까지
  new THREE.Vector3(s * 6.7, 1.7, -6.9),
  new THREE.Vector3(s * 6.9, 0, BENCH_Z + 0.8),
])

function FitCamera() {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const roomX = Math.max(0.3, 1 - (2 * SIDE_PANEL) / size.width)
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
  }, [camera, size, invalidate])
  return null
}

const viewOfUnit = (u: Unit): UnitView => ({
  id: u.uid, side: 'a', defId: u.defId, star: u.star, clone: false, scale: 1, ...posToWorld(u.pos),
  hp: 1, maxHp: 1, shield: 0, mana: 0, statuses: new Set(), anim: 'idle', animFrom: 0, face: 1, alive: true,
})

interface Drag {
  uid: number
  x: number
  y: number
}

function Idle({ units, fight, selected, onMove, onSelect }: Omit<BoardProps, 'speed' | 'quality' | 'onDone'>) {
  const { camera, gl } = useThree()
  const shown = useMemo(() => units.filter((u) => !fight || u.pos.zone === 'bench'), [units, fight])
  const views = useMemo(() => new Map(shown.map((u) => [u.uid, viewOfUnit(u)])), [shown])
  const [drag, setDrag] = useState<Drag | null>(null)
  const cursor = useRef<THREE.Mesh>(null)
  const latest = useRef({ views, shown, fight, onMove, onSelect })
  latest.current = { views, shown, fight, onMove, onSelect }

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
      moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6
      const p = at(e)
      const view = latest.current.views.get(drag.uid)
      if (!moved || !p || !view || !latest.current.onMove) return
      Object.assign(view, { x: p.x, z: p.z })
      const to = worldToPos(p.x, p.z)
      const spot = to && posToWorld(to)
      cursor.current!.visible = !!spot
      if (spot) cursor.current!.position.set(spot.x, 0.06, spot.z)
    }
    const up = (e: PointerEvent) => {
      const { shown, onMove, onSelect } = latest.current
      const p = at(e)
      const to = p && worldToPos(p.x, p.z)
      const unit = shown.find((u) => u.uid === drag.uid)
      reset()
      if (!moved) onSelect(drag.uid)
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
    const mark = cursor.current!
    return () => {
      mark.visible = false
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
      <mesh ref={cursor} geometry={cursorGeometry} visible={false}>
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {shown.map((u) => (
        <UnitSprite key={u.uid} view={views.get(u.uid)!} selected={selected === u.uid} onPointerDown={grab(u.uid)} />
      ))}
    </>
  )
}

interface BattleProps {
  fight: Fight
  speed: number
  paused: boolean
  effects: React.RefObject<EffectsApi | null>
  onDone: () => void
}

function Battle({ fight, speed, paused, effects, onDone }: BattleProps) {
  const player = useMemo(() => new BattlePlayer(fight.result.events), [fight])
  const finished = useRef(false)
  useFrame((_, dt) => {
    if (paused) return
    effects.current?.play(player.step(dt, speed), player.views)
    if (player.done && !finished.current) {
      finished.current = true
      onDone()
    }
  })
  const now = () => player.tick / CONFIG.tickRate
  return [...player.views.values()].map((v) => <UnitSprite key={v.id} view={v} now={now} />)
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

export default function Board({ fight, speed, quality, onDone, ...rest }: BoardProps) {
  const [dpr, setDpr] = useState(1)
  const world = useRef<THREE.Group>(null)
  const effects = useRef<EffectsApi>(null)
  const [lost, setLost] = useState(false)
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
        <FitCamera />
        <Resolution quality={quality} onChange={setDpr} />
        <group ref={world}>
          <Field />
          <Idle fight={fight} {...rest} />
          {fight && <Battle fight={fight} speed={speed} paused={lost} effects={effects} onDone={onDone} />}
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
