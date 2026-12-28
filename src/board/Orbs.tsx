import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import bigNugget from '../assets/orbs/big-nugget.png'
import blueOrb from '../assets/orbs/blue-orb.png'
import pearl from '../assets/orbs/pearl.png'
import type { Orb, OrbLook } from '../game/types'
import { sprite, stamp } from './canvas'
import { COIN, COIN_COLORS } from './coin'
import { type Point, hexToWorld } from './coords'
import { PX, pixelTexture } from './pixels'
import { CAMERA_TILT, calm } from './UnitSprite'

/** 원작의 진주, 쪽빛구슬, 큰금구슬. x, y, size 는 그림에서 구슬이 든 칸이고, 좋은 것일수록 크다. 색을 구분하지 못해도 크기로 안다. */
const ART: Record<OrbLook, { url: string; sheet: number; x: number; y: number; size: number }> = {
  grey: { url: pearl, sheet: 32, x: 10, y: 11, size: 12 },
  blue: { url: blueOrb, sheet: 30, x: 8, y: 8, size: 14 },
  gold: { url: bigNugget, sheet: 32, x: 7, y: 7, size: 18 },
}
/** 원본이 작아 이만큼 키운다. */
const GROW = 1.25
const sideOf = (l: OrbLook) => (ART[l].size * GROW) / PX

function orbTexture(l: OrbLook): THREE.Texture {
  const { url, sheet, x, y, size } = ART[l]
  const t = new THREE.TextureLoader().load(url)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  t.repeat.setScalar(size / sheet)
  t.offset.set(x / sheet, 1 - (y + size) / sheet)
  return t
}

const TWINKLE = ['...w...', '...w...', '..lwl..', 'wwwwwww', '..lwl..', '...w...', '...w...']
function twinkleArt(): HTMLCanvasElement {
  const s = sprite(7, 7)
  stamp(s, TWINKLE, { w: '#ffffff', l: '#fff3b8' })
  return s.canvas
}

function coinArt(): HTMLCanvasElement {
  const s = sprite(COIN[0].length, COIN.length)
  stamp(s, COIN, COIN_COLORS)
  return s.canvas
}

let kit: ReturnType<typeof build> | undefined
function build() {
  const each = <T,>(make: (l: OrbLook) => T): Record<OrbLook, T> => ({ grey: make('grey'), blue: make('blue'), gold: make('gold') })
  const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })
  return {
    body: each((l) => new THREE.PlaneGeometry(sideOf(l), sideOf(l)).translate(0, sideOf(l) / 2, 0)),
    pile: new THREE.PlaneGeometry(19 / PX, 19 / PX).translate(0, 19 / PX / 2, 0),
    glow: new THREE.CircleGeometry(0.4, 24).rotateX(-Math.PI / 2),
    ball: each((l) => flat(orbTexture(l))),
    floor: new THREE.MeshBasicMaterial({ color: '#3b2a1a', transparent: true, opacity: 0.35, depthWrite: false }),
    coin: flat(pixelTexture(coinArt())),
    spark: new THREE.PlaneGeometry(7 / PX, 7 / PX),
    star: flat(pixelTexture(twinkleArt())),
  }
}

/** 이만큼 가까이 가면 줍는다. */
const REACH = 1.1
/** 날아가 떨어지는 시간과, 그 뒤 한 번 튀는 시간(초) */
const FALL = 0.4
const BOUNCE = 0.3

/** 반짝임이 뜨는 곳: 구슬 가운데에서 옆으로, 바닥에서 위로 */
const SPARKS = [[0.5, 0.95], [-0.52, 0.4], [0.55, 0.3], [-0.35, 1.05]] as const

/** 놓이는 곳. 구체에서 흩어진 골드는 열린 자리의 둘레에 놓인다. */
export function restOf(orb: Orb): Point {
  const { x, z } = hexToWorld(orb.at)
  if (orb.look !== 'loose') return { x, z }
  const [turn, far] = [orb.id * 2.4, orb.id % 2 ? 1.25 : 1.65]
  return { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far }
}

/** 떨어지고 지난 시간. 지난 라운드부터 남은 구체는 이미 놓여 있다. 다른 사람의 보드를 보고 돌아와도 다시 떨어지지 않게 밖에 둔다. */
const ages = new WeakMap<Orb, number>()

/** 아직 떨어지지 않은 구체는 보이지 않을 뿐 아니라 눌리지도 않는다. */
function hit(this: THREE.Mesh, ray: THREE.Raycaster, found: THREE.Intersection[]) {
  if (this.parent!.visible) THREE.Mesh.prototype.raycast.call(this, ray, found)
}

interface Props {
  orbs: readonly Orb[]
  /** 전투 시계(틱). 지닌 야생 포켓몬이 쓰러지기 전의 구체는 보이지 않는다. 싸우지 않으면 Infinity */
  clock: React.RefObject<number>
  /** 벤치에 자리가 없어 열지 않는 구체와, 트레이너가 그런 구체에 닿거나 떠났을 때 */
  full?: ReadonlySet<Orb>
  onFull?: (orb: Orb | null) => void
  /** 내 트레이너가 선 곳 */
  at: () => Point | undefined
  onGo: (to: Point) => void
  onCollect: (orb: Orb, at: Point) => void
}

/** 야생 포켓몬이 쓰러지며 떨어뜨린 구체와, 거기서 나온 골드. 둘 다 내 트레이너가 걸어가 닿아야 열리거나 주워진다. */
export function Orbs({ orbs, clock, full, onFull, at, onGo, onCollect }: Props) {
  const { body, pile, glow, ball, floor, coin, spark, star } = (kit ??= build())
  const spots = useRef(new Map<Orb, THREE.Group>())
  const told = useRef<Orb | null>(null)
  /** 하나를 받을 때의 구체들과 벤치. 받은 것이 반영되어 바뀌기 전에는 다음 것을 받지 않는다. */
  const sent = useRef<{ orbs: unknown; full: unknown }>(null)
  useFrame((_, dt) => {
    const me = at()
    let stuck: Orb | null = null
    for (const [orb, g] of spots.current) {
      const fallen = orb.t === undefined || (orb.t < Infinity && orb.t <= clock.current)
      g.visible = fallen
      if (!fallen) continue
      const t = calm.matches ? 9 : (ages.get(orb) ?? (orb.look !== 'loose' && orb.nth === undefined ? 9 : 0)) + Math.min(dt, 0.1)
      ages.set(orb, t)
      const [start, end] = [hexToWorld(orb.from ?? orb.at), restOf(orb)]
      const go = Math.min(1, t / FALL)
      g.position.set(start.x + (end.x - start.x) * go, 0, start.z + (end.z - start.z) * go)
      const [, thing, twinkle] = g.children
      // 튀어 올랐다가 떨어져 한 번 더 튀고, 그 뒤로는 천천히 떠 있다.
      thing.position.y = calm.matches ? 0.12 : go < 1 ? 0.4 + 1.5 * Math.sin(go * Math.PI) - 0.3 * go : t < FALL + BOUNCE ? 0.1 + 0.4 * Math.sin(((t - FALL) / BOUNCE) * Math.PI) : 0.16 + 0.06 * Math.sin(t * 3)
      // 금화는 제자리에서 돈다.
      thing.scale.x = calm.matches || orb.look !== 'loose' ? 1 : Math.max(0.16, Math.abs(Math.cos(t * 3.2 + orb.id)))
      if (twinkle) {
        // 반짝임이 구슬 둘레의 네 곳을 차례로 돈다.
        const [beat, turn] = [(t * 0.9 + orb.id * 0.37) % 1, Math.floor(t * 0.9 + orb.id * 0.37) % 4]
        twinkle.scale.setScalar(calm.matches ? 0.8 : Math.max(0.001, Math.sin(beat * Math.PI)))
        const wide = sideOf(orb.look as OrbLook) * 0.84
        const up = SPARKS[turn][1] * wide
        twinkle.position.set(SPARKS[turn][0] * wide, thing.position.y + up * Math.cos(CAMERA_TILT) + 0.05, 0.05 - up * Math.sin(CAMERA_TILT))
      }
      // 튀는 동안에는 열리지 않는다.
      if (t < FALL + (orb.look === 'loose' ? 0 : BOUNCE) || !me || Math.hypot(me.x - end.x, me.z - end.z) > REACH) continue
      if (full?.has(orb)) {
        stuck ??= orb
        continue
      }
      if (sent.current?.orbs === orbs && sent.current.full === full) continue
      sent.current = { orbs, full }
      onCollect(orb, end)
    }
    if (told.current !== stuck) onFull?.((told.current = stuck))
  })
  return orbs.map((orb) => {
    const go = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onGo(restOf(orb))
    }
    const look: OrbLook = orb.look === 'loose' ? 'gold' : orb.look
    const material = orb.look === 'loose' ? coin : ball[look]
    // 많이 든 더미일수록 조금 크다.
    const scale = orb.look !== 'loose' ? 1 : 0.62 + Math.min(orb.gold, 5) * 0.05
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
        <mesh geometry={glow} material={floor} position-y={0.04} scale={orb.look === 'loose' ? 1 : sideOf(look) * 0.84} raycast={() => null} />
        <mesh geometry={orb.look === 'loose' ? pile : body[look]} material={material} rotation-x={-CAMERA_TILT} raycast={hit} onPointerDown={go} />
        {(orb.look === 'blue' || orb.look === 'gold') && <mesh geometry={spark} material={star} rotation-x={-CAMERA_TILT} raycast={() => null} />}
      </group>
    )
  })
}
