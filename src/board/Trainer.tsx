import { useFrame, useThree } from '@react-three/fiber'
import { type Ref, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { TrainerId } from '../data/trainers'
import type { Point } from './coords'
import { inside, standAt, walk } from './stroll'
import { CAMERA_TILT, calm } from './UnitSprite'
import { FACINGS, POSES, TRAINER_H, TRAINER_W, trainerUrl } from './trainerSheets'

/** 도트 하나의 크기. 유닛의 도트와 맞춘다. */
const DOT = 0.0494
const plane = new THREE.PlaneGeometry(TRAINER_W * DOT, TRAINER_H * DOT).translate(0, (TRAINER_H * DOT) / 2, 0)
const shadow = new THREE.CircleGeometry(0.32, 24).rotateX(-Math.PI / 2)
const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#16301f', transparent: true, opacity: 0.35, depthWrite: false })
/** 그림 한 장으로 가는 거리. 한 발, 서기, 다른 발, 서기 */
const STEP = 0.42
const GAIT = [0, 1, 2, 1]
/** 서 있을 때 숨 한 번의 시간(초). 내쉬는 동안 도트 한 줄만큼 낮아진다. */
const BREATH = 1.7

const loader = new THREE.TextureLoader()

export interface TrainerApi {
  /** 화면의 이 점으로 걸어간다. */
  go: (clientX: number, clientY: number) => void
  walkTo: (to: Point) => void
  at: () => Point
  /** 맞아서 움찔한다. */
  flinch: () => void
}
/** 머리 꼭대기의 높이 */
const HEAD = 1.12
const above = new THREE.Vector3()

/** 보드 옆에 선 사람. 누를 수 없고, 전투에 영향을 주지 않는다. onMove 로 머리 위의 화면 자리를 알린다. */
export function Trainer({ look, home, onMove, ref }: { look: TrainerId; home: Point; onMove?: (x: number, y: number) => void; ref?: Ref<TrainerApi> }) {
  const { camera, gl, size } = useThree()
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const at = useRef(standAt(home))
  /** 둘이 똑같이 숨 쉬지 않게 선 곳마다 다르게 시작한다. */
  const breath = useRef(home.x > 0 ? BREATH * 0.6 : 0)
  const pain = useRef(0)
  const shown = useRef({ x: NaN, y: NaN })
  const material = useMemo(() => {
    const map = loader.load(trainerUrl(look))
    map.colorSpace = THREE.SRGBColorSpace
    map.magFilter = map.minFilter = THREE.NearestFilter
    map.generateMipmaps = false
    map.repeat.set(1 / POSES, 1 / FACINGS)
    return new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide })
  }, [look])
  useEffect(
    () => () => {
      material.map!.dispose()
      material.dispose()
    },
    [material],
  )
  useImperativeHandle(ref, () => ({
    at: () => at.current,
    flinch: () => void (pain.current = 0.3),
    walkTo: (to) => void (at.current.to = inside(to)),
    go(clientX, clientY) {
      const box = gl.domElement.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera)
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
      if (hit) at.current.to = inside(hit)
    },
  }), [camera, gl])
  useFrame((_, dt) => {
    const [g, m, s] = [root.current, body.current, at.current]
    if (!g || !m) return
    // 움직임을 줄인 화면에서는 걷지 않고 바로 옮긴다.
    walk(s, calm.matches ? 100 : Math.min(dt, 0.1))
    const pose = s.walking ? GAIT[Math.floor(s.gone / STEP) % 4] : 1
    breath.current = (breath.current + dt) % BREATH
    m.scale.y = !calm.matches && !s.walking && breath.current > BREATH * 0.55 ? 1 - 1 / TRAINER_H : 1
    const row = s.facing === 0 ? 0 : s.facing === 2 ? 3 : s.left ? 1 : 2
    material.map!.offset.set(pose / POSES, 1 - (row + 1) / FACINGS)
    pain.current = Math.max(0, pain.current - dt)
    const hurt = pain.current / 0.3
    material.color.setRGB(1, 1 - 0.65 * hurt, 1 - 0.65 * hurt)
    m.position.x = calm.matches ? 0 : Math.sin(hurt * 16) * 0.09 * hurt
    g.position.set(s.x, 0, s.z)
    if (!onMove) return
    above.set(s.x, HEAD * Math.cos(CAMERA_TILT), s.z + 0.2 - HEAD * Math.sin(CAMERA_TILT)).project(camera)
    const [x, y] = [((above.x + 1) / 2) * size.width, ((1 - above.y) / 2) * size.height]
    if (Math.abs(x - shown.current.x) + Math.abs(y - shown.current.y) < 0.3) return
    onMove((shown.current.x = x), (shown.current.y = y))
  })
  return (
    <group ref={root} position={[home.x, 0, home.z]}>
      <mesh geometry={shadow} material={shadowMaterial} position-y={0.03} raycast={() => null} />
      <mesh ref={body} geometry={plane} material={material} position={[0, 0.06, 0.2]} rotation-x={-CAMERA_TILT} raycast={() => null} />
    </group>
  )
}
