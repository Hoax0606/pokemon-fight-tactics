import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { CAMERA_TILT, calm } from './UnitSprite'
import { PX, pedestalSprite, pixelTexture } from './pixels'
import { SHEET_URLS } from './sheets'

export type Owner = 'mine' | 'foe'
export interface InterestProps {
  /** 아래쪽과 위쪽이 누구인지. 사람이 바뀌면 다시 올라오지 않고 바로 놓인다. */
  who: [mine: number, foe: number | null]
  /** 아래쪽 진영의 이자 */
  mine: number
  /** 위쪽 진영의 이자. 없으면 받침대도 없다. */
  foe: number | null
  onHover: (owner: Owner | null, x: number, y: number) => void
  /** 받침대 둘레의 땅을 우클릭했다. */
  onGround?: (x: number, y: number) => void
}

const MAX = CONFIG.interestMax
const [X, STEP] = [7.3, 1.6]
const FIRST = (STEP * (MAX - 1)) / 2
/** 내 것은 보드 왼쪽 가운데, 상대 것은 오른쪽 가운데. 각자 자기 앞에서부터 켜진다. */
const spot = (i: number) => (i < MAX ? { x: -X, z: FIRST - i * STEP } : { x: X, z: (i - MAX) * STEP - FIRST })
const area = new THREE.PlaneGeometry(1.2, STEP * MAX).rotateX(-Math.PI / 2)
const SIZE = 1
/** 다 찼을 때 앞에서부터 차례로 빛나는 시간(초) */
const [SHINE, WAIT] = [0.35, 0.12]
const SPOTS = Array.from({ length: MAX * 2 }, (_, i) => spot(i))
const matrix = new THREE.Matrix4()
const scale = new THREE.Vector3()
const color = new THREE.Color()
const tilt = new THREE.Matrix4().makeRotationX(-CAMERA_TILT)

/** 이자 1골드마다 받침대에 나옹 금 조각상이 하나씩 올라온다. 다 차면 한 번 반짝인다. */
export function Interest({ who, mine, foe, onHover, onGround }: InterestProps) {
  const statues = useRef<THREE.InstancedMesh>(null)
  const levels = useRef(new Float32Array(MAX * 2))
  /** 진영마다 다 찬 뒤 지난 시간. 끝났으면 Infinity */
  const full = useRef([Infinity, Infinity])
  const seen = useRef<[number | null, number | null]>([null, null])
  const hovered = useRef<Owner | null>(null)
  const latest = useRef(onHover)
  latest.current = onHover
  const count = foe === null ? MAX : MAX * 2
  const [stand, standMaterial, statue, statueMaterial] = useMemo(() => {
    const { canvas } = pedestalSprite()
    const [w, h] = [canvas.width / PX, canvas.height / PX]
    const texture = new THREE.TextureLoader().load(SHEET_URLS.statue)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = texture.minFilter = THREE.NearestFilter
    texture.generateMipmaps = false
    return [
      new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0),
      new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5 }),
      new THREE.PlaneGeometry(SIZE, SIZE).translate(0, SIZE / 2, 0),
      new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 }),
    ] as const
  }, [])
  useEffect(() => () => [stand, standMaterial.map!, standMaterial, statue, statueMaterial.map!, statueMaterial].forEach((x) => x.dispose()), [stand, standMaterial, statue, statueMaterial])
  const point = (owner: Owner | null, x = 0, y = 0) => latest.current((hovered.current = owner), x, y)
  // 가리키던 받침대가 사라지면 설명도 닫는다.
  useEffect(() => {
    if (foe === null && hovered.current === 'foe') point(null)
  }, [foe])
  useEffect(() => () => point(null), [])
  const place = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    SPOTS.forEach(({ x, z }, i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0.02, z).multiply(tilt)))
    mesh.instanceMatrix.needsUpdate = true
  }, [])
  useFrame((_, dt) => {
    const mesh = statues.current
    if (!mesh) return
    let moved = false
    for (let i = 0; i < MAX * 2; i++) {
      const side = i < MAX ? 0 : 1
      const same = seen.current[side] === who[side]
      const goal = i < MAX ? (i < mine ? 1 : 0) : foe !== null && i - MAX < foe ? 1 : 0
      const old = levels.current[i]
      const level = calm.matches || !same ? goal : THREE.MathUtils.clamp(old + Math.sign(goal - old) * dt * 3, 0, 1)
      if (level === old && mesh.userData.placed) continue
      levels.current[i] = level
      if (level === 1 && i % MAX === MAX - 1 && same) full.current[side] = 0
      moved = true
      const { x, z } = SPOTS[i]
      // 톡 튀어 오르며 커진다. 받침대 윗면에 놓인다.
      const up = 0.3 + Math.sin(level * Math.PI) * 0.5
      const size = Math.max(0.0001, Math.min(1, level * 1.6))
      matrix.makeRotationX(-CAMERA_TILT).scale(scale.set(size, size, size))
      matrix.setPosition(x, 0.04 + up * Math.cos(CAMERA_TILT) + 0.03, z - up * Math.sin(CAMERA_TILT) + 0.04)
      mesh.setMatrixAt(i, matrix)
    }
    seen.current[0] = who[0]
    seen.current[1] = who[1]
    if (!mesh.userData.placed) for (let i = 0; i < MAX * 2; i++) mesh.setColorAt(i, color.setScalar(1))
    mesh.userData.placed = true
    for (let side = 0; side < 2; side++) {
      const t = full.current[side]
      if (t === Infinity) continue
      const end = t > SHINE + WAIT * MAX
      full.current[side] = end ? Infinity : t + dt
      for (let n = 0; n < MAX; n++) {
        const at = (t - n * WAIT) / SHINE
        mesh.setColorAt(side * MAX + n, color.setScalar(end || calm.matches || at < 0 || at > 1 ? 1 : 1 + Math.sin(at * Math.PI) * 1.5))
      }
      mesh.instanceColor!.needsUpdate = true
    }
    if (moved) mesh.instanceMatrix.needsUpdate = true
  })
  const over = (owner: Owner) => (e: ThreeEvent<PointerEvent>) => point(owner, e.nativeEvent.clientX, e.nativeEvent.clientY)
  return (
    <>
      <instancedMesh ref={place} args={[stand, standMaterial, MAX * 2]} count={count} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={statues} args={[statue, statueMaterial, MAX * 2]} count={count} frustumCulled={false} raycast={() => null} />
      {(foe === null ? (['mine'] as const) : (['mine', 'foe'] as const)).map((owner) => (
        <mesh
          key={owner}
          geometry={area}
          position={[owner === 'mine' ? -X : X, 0.02, 0]}
          visible={false}
          onPointerOver={over(owner)}
          onPointerOut={() => point(null)}
          onContextMenu={(e) => onGround?.(e.nativeEvent.clientX, e.nativeEvent.clientY)}
        />
      ))}
    </>
  )
}
