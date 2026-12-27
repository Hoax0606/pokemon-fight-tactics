import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { REMOVER_ICON, itemIcon } from '../data/items'
import type { Orb, OrbLook } from '../game/types'
import { sprite, stamp } from './canvas'
import { COIN, COIN_COLORS } from './coin'
import { type Point, hexToWorld } from './coords'
import { ITEM_ART } from './itemArt'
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

function coinArt(): HTMLCanvasElement {
  const s = sprite(COIN[0].length, COIN.length)
  stamp(s, COIN, COIN_COLORS)
  return s.canvas
}

let kit: ReturnType<typeof build> | undefined
function build() {
  const each = (make: (l: OrbLook) => THREE.Material): Record<OrbLook, THREE.Material> => ({ grey: make('grey'), blue: make('blue'), gold: make('gold') })
  const side = SIZE / PX
  const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })
  const items = new Map<string, THREE.Material>()
  const loader = new THREE.TextureLoader()
  return {
    body: new THREE.PlaneGeometry(side, side).translate(0, side / 2, 0),
    glow: new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2),
    ball: each((l) => flat(pixelTexture(orbArt(l)))),
    floor: each((l) => new THREE.MeshBasicMaterial({ color: COLORS[l][3], transparent: true, opacity: 0.45, depthWrite: false })),
    coin: flat(pixelTexture(coinArt())),
    item(name: string): THREE.Material {
      let m = items.get(name)
      if (!m) {
        const map = loader.load(ITEM_ART[name])
        map.colorSpace = THREE.SRGBColorSpace
        map.magFilter = map.minFilter = THREE.NearestFilter
        map.generateMipmaps = false
        items.set(name, (m = flat(map)))
      }
      return m
    },
  }
}

/** 이만큼 가까이 가면 줍는다. */
const REACH = 0.75
/** 날아가 떨어지는 시간(초) */
const FALL = 0.4

/** 놓이는 곳. 구체에서 흩어진 것은 열린 자리에서 줍히지 않을 만큼 떨어진 둘레에 놓인다. */
export function restOf(orb: Orb): Point {
  const { x, z } = hexToWorld(orb.at)
  if (orb.look !== 'loose') return { x, z }
  const [turn, far] = [orb.id * 2.4, orb.id % 2 ? 1.25 : 1.65]
  return { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far }
}

/** 떨어지고 지난 시간과 이미 주운 것. 다른 사람의 보드를 보고 돌아와도 다시 떨어지지 않게 밖에 둔다. */
const ages = new WeakMap<Orb, number>()
const taken = new WeakSet<Orb>()

/** 아직 떨어지지 않은 구체는 보이지 않을 뿐 아니라 눌리지도 않는다. */
function hit(this: THREE.Mesh, ray: THREE.Raycaster, found: THREE.Intersection[]) {
  if (this.parent!.visible) THREE.Mesh.prototype.raycast.call(this, ray, found)
}

interface Props {
  orbs: readonly Orb[]
  /** 전투 시계(틱). 지닌 야생 포켓몬이 쓰러지기 전의 구체는 보이지 않는다. 싸우지 않으면 Infinity */
  clock: React.RefObject<number>
  /** 내 트레이너가 선 곳 */
  at: () => Point | undefined
  onGo: (to: Point) => void
  onCollect: (orb: Orb, at: Point) => void
}

/** 야생 포켓몬이 쓰러지며 떨어뜨린 구체와, 거기서 나온 골드와 아이템. 트레이너가 걸어가 닿으면 줍는다. */
export function Orbs({ orbs, clock, at, onGo, onCollect }: Props) {
  const { body, glow, ball, floor, coin, item } = (kit ??= build())
  const spots = useRef(new Map<Orb, THREE.Group>())
  useFrame((_, dt) => {
    const me = at()
    for (const [orb, g] of spots.current) {
      const fallen = orb.t === undefined || orb.t <= clock.current
      g.visible = fallen
      if (!fallen) continue
      const t = calm.matches ? 9 : (ages.get(orb) ?? 0) + Math.min(dt, 0.1)
      ages.set(orb, t)
      const [start, end] = [hexToWorld(orb.from ?? orb.at), restOf(orb)]
      const go = Math.min(1, t / FALL)
      g.position.set(start.x + (end.x - start.x) * go, 0, start.z + (end.z - start.z) * go)
      const [, thing] = g.children
      // 튀어 올랐다가 떨어져 한 번 더 튀고, 그 뒤로는 천천히 떠 있다.
      thing.position.y = calm.matches ? 0.12 : go < 1 ? 0.4 + 1.5 * Math.sin(go * Math.PI) - 0.3 * go : t < FALL + 0.3 ? 0.1 + 0.4 * Math.sin(((t - FALL) / 0.3) * Math.PI) : 0.16 + 0.06 * Math.sin(t * 3)
      // 금화는 제자리에서 돈다.
      thing.scale.x = calm.matches || orb.look !== 'loose' || !orb.gold ? 1 : Math.max(0.16, Math.abs(Math.cos(t * 3.2 + orb.id)))
      if (go < 1 || !me || taken.has(orb) || Math.hypot(me.x - end.x, me.z - end.z) > REACH) continue
      taken.add(orb)
      onCollect(orb, end)
    }
  })
  return orbs.map((orb) => {
    const go = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onGo(restOf(orb))
    }
    const look: OrbLook = orb.look !== 'loose' ? orb.look : orb.gold ? 'gold' : orb.items.length ? 'blue' : 'grey'
    const material = orb.look !== 'loose' ? ball[look] : orb.gold ? coin : item(orb.items.length ? itemIcon(orb.items[0]) : REMOVER_ICON)
    // 많이 든 더미일수록 조금 크다.
    const scale = orb.look === 'gold' ? 1.2 : orb.look !== 'loose' ? 1 : orb.gold ? 0.62 + Math.min(orb.gold, 5) * 0.05 : 1.35
    return (
      <group
        key={orb.id}
        ref={(g) => {
          if (g) spots.current.set(orb, g)
          return () => void spots.current.delete(orb)
        }}
        scale={scale}
        visible={false}
      >
        <mesh geometry={glow} material={floor[look]} position-y={0.04} raycast={() => null} />
        <mesh geometry={body} material={material} rotation-x={-CAMERA_TILT} raycast={hit} onPointerDown={go} />
      </group>
    )
  })
}
