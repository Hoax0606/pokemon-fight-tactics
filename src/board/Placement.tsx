import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { COLS, ROWS, distance } from '../game/hex'
import type { Hex } from '../game/types'
import { hexToWorld } from './coords'

const HEXES: Hex[] = Array.from({ length: ROWS * COLS }, (_, i) => ({ r: Math.floor(i / COLS), c: i % COLS }))
const fill = new THREE.CircleGeometry(0.9, 6, Math.PI / 6).rotateX(-Math.PI / 2)
const edge = new THREE.RingGeometry(0.8, 0.96, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2)

export interface PlacementApi {
  /** 놓을 칸과 사정거리. null이면 감춘다. */
  show: (at: Hex | null, range: number) => void
}

/** 유닛을 끄는 동안 사정거리에 드는 칸과 놓을 칸을 보여 준다. */
export function Placement({ api }: { api: React.RefObject<PlacementApi | null> }) {
  const reach = useRef<THREE.InstancedMesh>(null)
  const target = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    let shown = ''
    api.current = {
      show(at, range) {
        const key = at ? `${at.r},${at.c},${range}` : ''
        if (key === shown) return
        shown = key
        reach.current!.visible = target.current!.visible = !!at
        if (!at) return
        const p = hexToWorld(at)
        target.current!.position.set(p.x, 0, p.z)
        let n = 0
        for (const h of HEXES) {
          const d = distance(at, h)
          if (d === 0 || d > range) continue
          const q = hexToWorld(h)
          reach.current!.setMatrixAt(n++, m.makeTranslation(q.x, 0.035, q.z))
        }
        reach.current!.count = n
        reach.current!.instanceMatrix.needsUpdate = true
      },
    }
    return () => void (api.current = null)
  }, [api])
  return (
    <>
      <instancedMesh ref={reach} args={[fill, undefined, HEXES.length]} visible={false} frustumCulled={false} raycast={() => null}>
        <meshBasicMaterial color="#2f7be0" transparent opacity={0.34} depthWrite={false} />
      </instancedMesh>
      <group ref={target} visible={false}>
        <mesh geometry={fill} position-y={0.036} raycast={() => null}>
          <meshBasicMaterial color="#ffffff" transparent opacity={0.45} depthWrite={false} />
        </mesh>
        <mesh geometry={edge} position-y={0.05} raycast={() => null}>
          <meshBasicMaterial color="#ffc93c" />
        </mesh>
      </group>
    </>
  )
}

/** 준비 단계에 배치한 수와 배치할 수 있는 수를 코트 바닥에 적는다. 내 유닛에 가리지 않게 비어 있는 상대 진영에 둔다. */
export function FloorCount({ count, max }: { count: number; max: number }) {
  const [canvas, texture] = useMemo(() => {
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = [256, 96]
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return [canvas, texture] as const
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => {
    let live = true
    const draw = () => {
      if (!live) return
      const g = canvas.getContext('2d')!
      g.clearRect(0, 0, 256, 96)
      g.font = '700 66px Galmuri11, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineJoin = 'round'
      g.lineWidth = 12
      g.strokeStyle = '#14312c'
      g.fillStyle = count < max ? '#ffd65c' : '#ffffff'
      g.strokeText(`${count}/${max}`, 128, 50)
      g.fillText(`${count}/${max}`, 128, 50)
      texture.needsUpdate = true
    }
    draw()
    void document.fonts.load('700 66px Galmuri11', '0').then(draw, () => {})
    return () => void (live = false)
  }, [canvas, texture, count, max])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, -3.1]} raycast={() => null}>
      <planeGeometry args={[4.2, 1.575]} />
      <meshBasicMaterial map={texture} transparent opacity={0.8} depthWrite={false} />
    </mesh>
  )
}
