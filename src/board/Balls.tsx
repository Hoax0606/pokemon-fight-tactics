import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { ICONS, INK } from '../ui/PixelIcon'
import type { UnitView } from './player'
import { CAMERA_TILT } from './UnitSprite'

const MAX = 20
const [W, H] = [14, 18]
/** 도트 볼. 열린 볼은 위쪽 반을 들어 올리고 사이를 빛으로 채운다. */
export function ballTexture(open: boolean): THREE.Texture {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')!
  if (open) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(3, 5, 8, 7)
  }
  ICONS.ball.forEach((row, y) => {
    for (let x = 0; x < W; x++) {
      if (row[x] === '.') continue
      ctx.fillStyle = INK[row[x]]
      ctx.fillRect(x, y + H - 14 - (open && y < 7 ? 4 : 0), 1, 1)
    }
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  return texture
}

const ballGeometry = new THREE.PlaneGeometry(0.5, (0.5 * H) / W).translate(0, (0.25 * H) / W, 0)
/** 볼에서 위로 퍼지는 빛. 아래 끝은 희고 위로 갈수록 붉다. */
const beamGeometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
beamGeometry.setAttribute('color', new THREE.Float32BufferAttribute([1, 0.05, 0.03, 0, 1, 0.05, 0.03, 0, 1, 0.85, 0.75, 1, 1, 0.85, 0.75, 1], 4))
beamGeometry.attributes.position.setX(2, -0.12).setX(3, 0.12)
const beamMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })

let ballMaterials: THREE.MeshBasicMaterial[] | null = null
const materials = () => (ballMaterials ??= [false, true].map((open) => new THREE.MeshBasicMaterial({ map: ballTexture(open), alphaTest: 0.5 })))

const matrix = new THREE.Matrix4()
const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-CAMERA_TILT, 0, 0))
const position = new THREE.Vector3()
const scale = new THREE.Vector3()
const [UP, NEAR] = [new THREE.Vector3(0, Math.cos(CAMERA_TILT), -Math.sin(CAMERA_TILT)), new THREE.Vector3(0, Math.sin(CAMERA_TILT), Math.cos(CAMERA_TILT))]

function put(mesh: THREE.InstancedMesh, v: UnitView, up: number, near: number, sx: number, sy: number): void {
  if (mesh.count >= MAX) return
  position.set(v.x, 0.06, v.z + 0.3).addScaledVector(UP, up).addScaledVector(NEAR, near)
  mesh.setMatrixAt(mesh.count++, matrix.compose(position, tilt, scale.set(sx, sy, 1)))
}

/** 유닛이 들어가고 나오는 몬스터볼과 빛. 쓰지 않을 때는 아무것도 그리지 않는다. */
export function Balls({ views }: { views: Map<number, UnitView> }) {
  const shut = useRef<THREE.InstancedMesh>(null)
  const open = useRef<THREE.InstancedMesh>(null)
  const beam = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const meshes = [shut.current, open.current, beam.current]
    return () => meshes.forEach((m) => m?.dispose())
  }, [])
  useFrame(() => {
    const [a, b, c] = [shut.current, open.current, beam.current]
    if (!a || !b || !c) return
    a.count = b.count = c.count = 0
    for (const v of views.values()) {
      if (v.ballSize <= 0) continue
      put(v.ballOpen ? b : a, v, v.ballY - 0.5, 0.8, v.ballSize, v.ballSize)
      if (v.ballOpen && v.out > 0 && v.out < 1) put(c, v, -0.15, 0.7, 1.1 * Math.min(1, 3 - 3 * v.out), 1.5)
    }
    for (const mesh of [a, b, c]) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  })
  const [closed, opened] = materials()
  return (
    <>
      <instancedMesh ref={beam} args={[beamGeometry, beamMaterial, MAX]} frustumCulled={false} raycast={() => null} visible={false} renderOrder={5} dispose={null} />
      <instancedMesh ref={shut} args={[ballGeometry, closed, MAX]} frustumCulled={false} raycast={() => null} visible={false} dispose={null} />
      <instancedMesh ref={open} args={[ballGeometry, opened, MAX]} frustumCulled={false} raycast={() => null} visible={false} dispose={null} />
    </>
  )
}
