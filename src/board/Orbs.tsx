import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { Orb, OrbLook } from '../game/types'
import { sprite, stamp } from './canvas'
import { type Point, hexToWorld } from './coords'
import { PX, pixelTexture } from './pixels'
import { CAMERA_TILT, calm } from './UnitSprite'

/** 테두리, 그늘, 바탕, 밝은 곳, 빛, 글자 */
const COLORS: Record<OrbLook, string[]> = {
  grey: ['#2b3038', '#6f7a88', '#a3adb9', '#d3dae2', '#ffffff', '#3a424d'],
  blue: ['#0d2350', '#1c5fb8', '#2f97ea', '#7fd4ff', '#ffffff', '#ffffff'],
  gold: ['#5c2f08', '#c9780f', '#f7b727', '#ffe577', '#ffffff', '#7a3d05'],
}
const MARK = ['.qqq.', 'q...q', '...q.', '..q..', '.....', '..q..']
const SIZE = 15

function orbArt(look: OrbLook): HTMLCanvasElement {
  const s = sprite(SIZE, SIZE)
  const [line, shade, base, light, shine, mark] = COLORS[look]
  const mid = (SIZE - 1) / 2
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [(x - mid) / mid, (y - mid) / mid]
      const d = Math.hypot(u, v)
      if (d > 1.04) continue
      const lit = -u * 0.6 - v * 0.8
      s.ink(d > 0.86 ? line : lit > 0.5 ? light : lit > -0.35 ? base : shade)(x, y)
    }
  s.ink(shine)(4, 3, 2, 1)
  s.ink(shine)(3, 4, 1, 1)
  stamp(s, MARK, { q: mark }, 5, 5)
  return s.canvas
}

let kit: ReturnType<typeof build> | undefined
function build() {
  const each = (make: (l: OrbLook) => THREE.Material): Record<OrbLook, THREE.Material> => ({ grey: make('grey'), blue: make('blue'), gold: make('gold') })
  const side = SIZE / PX
  return {
    body: new THREE.PlaneGeometry(side, side).translate(0, side / 2, 0),
    glow: new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2),
    ball: each((l) => new THREE.MeshBasicMaterial({ map: pixelTexture(orbArt(l)), alphaTest: 0.5 })),
    floor: each((l) => new THREE.MeshBasicMaterial({ color: COLORS[l][3], transparent: true, opacity: 0.45, depthWrite: false })),
  }
}

/** 이만큼 가까이 가면 줍는다. */
const REACH = 0.75

interface Props {
  orbs: readonly Orb[]
  /** 내 트레이너가 선 곳 */
  at: () => Point | undefined
  onGo: (to: Point) => void
  onCollect: (orb: Orb, at: Point) => void
}

/** 야생 라운드가 끝나면 떨어지는 구체. 트레이너가 걸어가 닿으면 줍는다. */
export function Orbs({ orbs, at, onGo, onCollect }: Props) {
  const { body, glow, ball, floor } = (kit ??= build())
  const items = useRef(new Map<Orb, THREE.Mesh>())
  const taken = useRef(new WeakSet<Orb>())
  const age = useRef(0)
  useFrame((_, dt) => {
    age.current += Math.min(dt, 0.1)
    const me = at()
    let i = 0
    for (const [orb, m] of items.current) {
      const t = age.current - 0.25 - i++ * 0.08
      m.visible = t > 0 || calm.matches
      // 떨어져 두 번 튀고, 그 뒤로는 천천히 떠 있다.
      m.position.y = calm.matches ? 0.12 : t < 0.35 ? 0.1 + 3 * (1 - (t / 0.35) ** 2) : t < 0.8 ? 0.1 + 0.5 * Math.abs(Math.sin(((t - 0.35) / 0.45) * Math.PI)) : 0.16 + 0.06 * Math.sin(t * 3 + i)
      const p = m.parent!.position
      if (t < 0.35 || !me || taken.current.has(orb) || Math.hypot(me.x - p.x, me.z - p.z) > REACH) continue
      taken.current.add(orb)
      onCollect(orb, { x: p.x, z: p.z })
    }
  })
  return orbs.map((orb) => {
    const { x, z } = hexToWorld(orb.at)
    const go = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onGo({ x, z })
    }
    const scale = orb.look === 'gold' ? 1.2 : 1
    return (
      <group key={orb.id} position={[x, 0, z]} scale={scale}>
        <mesh geometry={glow} material={floor[orb.look]} position-y={0.04} raycast={() => null} />
        <mesh
          ref={(m) => {
            if (m) items.current.set(orb, m)
            return () => void items.current.delete(orb)
          }}
          visible={false}
          geometry={body}
          material={ball[orb.look]}
          rotation-x={-CAMERA_TILT}
          onPointerDown={go}
        />
      </group>
    )
  })
}
