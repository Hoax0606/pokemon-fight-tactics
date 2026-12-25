import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CAMERA_TILT, calm } from './UnitSprite'
import type { Sprite } from './canvas'
import { HOUSES, PX, fenceSprite, houseSprite, pixelTexture, signSprite, tallGrassSprite, treeSprite } from './pixels'
import { COURT, FENCES, GRASS, HOUSE_AT, MAP, type Place, SIGNS, TREES, court, ground } from './route'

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
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    at.forEach((p, i) => ref.current!.setMatrixAt(i, m.makeTranslation(p.x, 0.02, p.z)))
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [at])
  return <instancedMesh ref={ref} args={[geometry, material, at.length]} raycast={() => null} />
}

const HOUSE_KINDS = (['heal', 'shop', 'home'] as const).map((kind) => ({
  kind, art: () => houseSprite(HOUSES[kind]), at: HOUSE_AT.filter((h) => h.kind === kind),
}))

/** 싸움이 시작되면 육각 칸이 걷히고 칸 없는 코트가 나타난다. */
function Court({ fighting }: { fighting: boolean }) {
  const hexes = useRef<THREE.MeshBasicMaterial>(null)
  const open = useRef<THREE.MeshBasicMaterial>(null)
  const maps = useMemo(() => [court(false), court(true)].map((s) => pixelTexture(s.canvas)), [])
  useFrame((_, dt) => {
    const [h, o] = [hexes.current!, open.current!]
    const goal = fighting ? 0 : 1
    h.opacity = calm.matches ? goal : THREE.MathUtils.clamp(h.opacity + Math.sign(goal - h.opacity) * dt * 3, 0, 1)
    o.opacity = 1 - h.opacity
    h.visible = h.opacity > 0
    o.visible = o.opacity > 0
  })
  return maps.map((map, i) => (
    <mesh key={i} rotation-x={-Math.PI / 2} position={[COURT.x0 + COURT.w / 2, 0.01, COURT.z0 + COURT.h / 2]} renderOrder={-1} raycast={() => null}>
      <planeGeometry args={[COURT.w, COURT.h]} />
      <meshBasicMaterial ref={i ? hexes : open} map={map} transparent opacity={i} depthWrite={false} />
    </mesh>
  ))
}

/** 배틀 코트가 있는 도로와 마을. 빛 계산 없이 도트 그림만 쓴다. */
/** abroad 면 둘레 풍경만 뒤집는다. 칸은 줄마다 반 칸씩 어긋나 있어 뒤집으면 유닛과 맞지 않는다. */
export function Field({ fighting, abroad = false }: { fighting: boolean; abroad?: boolean }) {
  const map = useMemo(() => pixelTexture(ground().canvas), [])
  return (
    <>
      <color attach="background" args={['#2b7550']} />
      <Court fighting={fighting} />
      <group scale-x={abroad ? -1 : 1}>
        <mesh rotation-x={-Math.PI / 2} position={[MAP.x0 + MAP.w / 2, 0, MAP.z0 + MAP.h / 2]} raycast={() => null}>
          <planeGeometry args={[MAP.w, MAP.h]} />
          <meshBasicMaterial map={map} />
        </mesh>
        <Standing art={treeSprite} at={TREES} />
        <Standing art={tallGrassSprite} at={GRASS} />
        <Standing art={fenceSprite} at={FENCES} />
        <Standing art={signSprite} at={SIGNS} />
        {HOUSE_KINDS.map(({ kind, art, at }) => (
          <Standing key={kind} art={art} at={at} />
        ))}
      </group>
    </>
  )
}
