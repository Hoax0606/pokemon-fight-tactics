import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { unitDef } from '../data/units'
import { CAMERA_TILT, calm, shadow, shadowMaterial } from './UnitSprite'
import type { Sprite } from './canvas'
import { sizeOf } from './player'
import { type Cell, formOf, frameAt, unitSize } from './sheets'
import { cellGeometry, setCell, textureOf } from './sprites'
import { PX, pixelTexture } from './pixels'
import { COURT, type GameMap, MAP, type Mon, type Place } from './mapKit'
import { MAPS, groundOf, hexesOf, mapOf } from './maps'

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

/** 경기장 밖에서 구경하는 포켓몬. 누를 수 없고 싸우지도 않는다. */
function Onlooker({ mon: { defId, star, x, z, dir } }: { mon: Mon }) {
  const ref = useRef<THREE.Mesh>(null)
  const { url, sheet } = formOf(defId, star)
  const dot = unitSize(sheet, sizeOf(unitDef(defId), star))
  const cell = useRef({} as Cell)
  const [geometry, material] = useMemo(() => [cellGeometry(), new THREE.MeshBasicMaterial({ map: textureOf(url), alphaTest: 0.5 })], [url])
  useEffect(() => () => [geometry, material].forEach((x) => x.dispose()), [geometry, material])
  useFrame(({ clock }) => {
    const c = cell.current
    const before = c.x
    frameAt(sheet, 'idle', dir, calm.matches ? 0 : clock.elapsedTime + 60 + x, c)
    if (c.x !== before) setCell(geometry, c, sheet, dot, 0)
    // 그림을 받기 전에는 그리지 않는다.
    ref.current!.visible = !!material.map!.image
  })
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={shadow} material={shadowMaterial} position-y={0.015} raycast={() => null} />
      <mesh ref={ref} geometry={geometry} material={material} position-y={0.03} rotation-x={-CAMERA_TILT} visible={false} raycast={() => null} />
    </group>
  )
}

/** 배치할 때만 내 쪽에 얇은 육각 테두리가 뜨고, 싸움이 시작되면 사라진다. */
function Hexes({ map, fighting }: { map: GameMap; fighting: boolean }) {
  const ref = useRef<THREE.MeshBasicMaterial>(null)
  const lines = useMemo(() => pixelTexture(hexesOf(map).canvas), [map])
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
 * 남의 맵(abroad)은 누구의 것이든 1번 도로이고, 내 맵과 헷갈리지 않게 풍경만 뒤집는다. 칸은 줄마다 반 칸씩 어긋나 있어 뒤집으면 유닛과 맞지 않는다.
 */
export function Field({ map: id, fighting, abroad = false }: { map: string; fighting: boolean; abroad?: boolean }) {
  const map = abroad ? MAPS.road : mapOf(id)
  const land = useMemo(() => {
    // 처음 남의 맵으로 갈 때 멈추지 않게 로딩 화면 뒤에서 함께 그려 둔다.
    groundOf(MAPS.road)
    return pixelTexture(groundOf(map))
  }, [map])
  useEffect(() => () => land.dispose(), [land])
  return (
    <>
      <color attach="background" args={[map.sky]} />
      <Hexes map={map} fighting={fighting} />
      <group scale-x={abroad ? -1 : 1}>
        <mesh rotation-x={-Math.PI / 2} position={[MAP.x0 + MAP.w / 2, 0, MAP.z0 + MAP.h / 2]} raycast={() => null}>
          <planeGeometry args={[MAP.w, MAP.h]} />
          <meshBasicMaterial map={land} />
        </mesh>
        {map.props.map((p, i) => (
          <Standing key={`${map.line}${i}`} art={p.art} at={p.at} />
        ))}
        {map.mons?.map((m) => <Onlooker key={`${m.defId}${m.x}`} mon={m} />)}
      </group>
    </>
  )
}
