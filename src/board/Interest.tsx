import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { ballTexture } from './Balls'
import { CAMERA_TILT, calm } from './UnitSprite'
import { PX, pedestalSprite, pixelTexture } from './pixels'

export type Owner = 'mine' | 'foe'
export interface InterestProps {
  /** 아래쪽 진영의 이자 */
  mine: number
  /** 위쪽 진영의 이자. 없으면 받침대도 없다. */
  foe: number | null
  onHover: (owner: Owner | null, x: number, y: number) => void
}

const MAX = CONFIG.interestMax
const [X, FIRST, STEP] = [7.3, 5.1, 1.05]
/** 내 것은 보드 왼쪽 아래, 상대 것은 오른쪽 위. 각자 자기 앞에서부터 켜진다. */
const spot = (i: number) => (i < MAX ? { x: -X, z: FIRST - i * STEP } : { x: X, z: (i - MAX) * STEP - FIRST })
const area = new THREE.PlaneGeometry(1.2, STEP * MAX).rotateX(-Math.PI / 2)
const SIZE = 0.6
const SPOTS = Array.from({ length: MAX * 2 }, (_, i) => spot(i))
const matrix = new THREE.Matrix4()
const scale = new THREE.Vector3()
const tilt = new THREE.Matrix4().makeRotationX(-CAMERA_TILT)

/** 이자 1골드마다 받침대에 볼이 하나씩 올라온다. */
export function Interest({ mine, foe, onHover }: InterestProps) {
  const balls = useRef<THREE.InstancedMesh>(null)
  const levels = useRef(new Float32Array(MAX * 2))
  const latest = useRef(onHover)
  latest.current = onHover
  const count = foe === null ? MAX : MAX * 2
  const [stand, standMaterial, ball, ballMaterial] = useMemo(() => {
    const { canvas } = pedestalSprite()
    const [w, h] = [canvas.width / PX, canvas.height / PX]
    const texture = ballTexture(false)
    const { width, height } = texture.image as HTMLCanvasElement
    return [
      new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0),
      new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5 }),
      new THREE.PlaneGeometry(SIZE, (SIZE * height) / width).translate(0, (SIZE * height) / width / 2, 0),
      new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 }),
    ] as const
  }, [])
  // 가리키던 받침대가 사라지면 설명도 닫는다.
  useEffect(() => () => latest.current(null, 0, 0), [count])
  const place = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    SPOTS.forEach(({ x, z }, i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0.02, z).multiply(tilt)))
    mesh.instanceMatrix.needsUpdate = true
  }, [])
  useFrame((_, dt) => {
    const mesh = balls.current
    if (!mesh) return
    let moved = false
    for (let i = 0; i < MAX * 2; i++) {
      const goal = i < MAX ? (i < mine ? 1 : 0) : foe !== null && i - MAX < foe ? 1 : 0
      const old = levels.current[i]
      const level = calm.matches ? goal : THREE.MathUtils.clamp(old + Math.sign(goal - old) * dt * 3, 0, 1)
      if (level === old && mesh.userData.placed) continue
      levels.current[i] = level
      moved = true
      const { x, z } = SPOTS[i]
      // 톡 튀어 오르며 커진다. 받침대 윗면에 놓인다.
      const up = 0.3 + Math.sin(level * Math.PI) * 0.5
      const size = Math.max(0.0001, Math.min(1, level * 1.6))
      matrix.makeRotationX(-CAMERA_TILT).scale(scale.set(size, size, size))
      matrix.setPosition(x, 0.04 + up * Math.cos(CAMERA_TILT) + 0.03, z - up * Math.sin(CAMERA_TILT) + 0.04)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.userData.placed = true
    if (moved) mesh.instanceMatrix.needsUpdate = true
  })
  const over = (owner: Owner) => (e: ThreeEvent<PointerEvent>) => onHover(owner, e.nativeEvent.clientX, e.nativeEvent.clientY)
  return (
    <>
      <instancedMesh ref={place} args={[stand, standMaterial, MAX * 2]} count={count} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={balls} args={[ball, ballMaterial, MAX * 2]} count={count} frustumCulled={false} raycast={() => null} />
      {(foe === null ? (['mine'] as const) : (['mine', 'foe'] as const)).map((owner) => (
        <mesh
          key={owner}
          geometry={area}
          position={[owner === 'mine' ? -X : X, 0.02, (owner === 'mine' ? 1 : -1) * (FIRST - (STEP * (MAX - 1)) / 2)]}
          visible={false}
          onPointerOver={over(owner)}
          onPointerOut={() => onHover(null, 0, 0)}
        />
      ))}
    </>
  )
}
