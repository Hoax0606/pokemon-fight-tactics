import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CAMERA_TILT, calm } from './UnitSprite'
import type { Sprite } from './canvas'
import { PX, pixelTexture } from './pixels'
import { COURT, MAP, MAPS, type Place, hexesOf } from './maps'

/** 도트 그림을 세워 놓는다. 캐릭터와 같은 각도로 눕혀 정면을 보게 한다. */
function Standing({ art, at }: { art: () => Sprite; at: Place[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const [geometry, material] = useMemo(() => {
    const { canvas } = art()
    const [w, h] = [canvas.width / PX, canvas.height / PX]
    return [
      new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0).rotateX(-CAMERA_TILT),
      new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5 }),
    ]
  }, [art])
  useEffect(() => () => [geometry, material.map!, material].forEach((x) => x.dispose()), [geometry, material])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    at.forEach((p, i) => ref.current!.setMatrixAt(i, m.makeTranslation(p.x, 0.02, p.z)))
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [at, geometry])
  // 그림이 다시 만들어지면 새로 붙인다. 그러지 않으면 자리를 잃고 모두 맵 가운데로 모인다.
  return <instancedMesh key={geometry.uuid} ref={ref} args={[geometry, material, at.length]} raycast={() => null} />
}

/** 상점에서 맵을 살 수 있을 때까지 개발 화면에서만 주소로 고른다. */
const asked = import.meta.env.DEV ? new URLSearchParams(location.search).get('map') : null
const map = asked && Object.hasOwn(MAPS, asked) ? MAPS[asked] : MAPS.road

/** 땅은 그리는 데 시간이 걸려 한 번만 그린다. */
let painted: HTMLCanvasElement | undefined

/** 배치할 때만 내 쪽에 얇은 육각 테두리가 뜨고, 싸움이 시작되면 사라진다. */
function Hexes({ fighting }: { fighting: boolean }) {
  const ref = useRef<THREE.MeshBasicMaterial>(null)
  const lines = useMemo(() => pixelTexture(hexesOf(map).canvas), [])
  useEffect(() => () => lines.dispose(), [lines])
  useFrame((_, dt) => {
    const m = ref.current!
    const goal = fighting ? 0 : 1
    m.opacity = calm.matches ? goal : THREE.MathUtils.clamp(m.opacity + Math.sign(goal - m.opacity) * dt * 3, 0, 1)
    m.visible = m.opacity > 0
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position={[COURT.x0 + COURT.w / 2, 0.01, COURT.z0 + COURT.h / 2]} renderOrder={-1} raycast={() => null}>
      <planeGeometry args={[COURT.w, COURT.h]} />
      <meshBasicMaterial ref={ref} map={lines} transparent depthWrite={false} />
    </mesh>
  )
}

/**
 * 땅 그림 한 장과 그 위에 세운 것들. 빛 계산 없이 도트 그림만 쓴다.
 * abroad 면 풍경만 뒤집는다. 칸은 줄마다 반 칸씩 어긋나 있어 뒤집으면 유닛과 맞지 않는다.
 */
export function Field({ fighting, abroad = false }: { fighting: boolean; abroad?: boolean }) {
  const land = useMemo(() => pixelTexture((painted ??= map.ground().canvas)), [])
  useEffect(() => () => land.dispose(), [land])
  return (
    <>
      <color attach="background" args={[map.sky]} />
      <Hexes fighting={fighting} />
      <group scale-x={abroad ? -1 : 1}>
        <mesh rotation-x={-Math.PI / 2} position={[MAP.x0 + MAP.w / 2, 0, MAP.z0 + MAP.h / 2]} raycast={() => null}>
          <planeGeometry args={[MAP.w, MAP.h]} />
          <meshBasicMaterial map={land} />
        </mesh>
        {map.props.map((p, i) => (
          <Standing key={i} art={p.art} at={p.at} />
        ))}
      </group>
    </>
  )
}
