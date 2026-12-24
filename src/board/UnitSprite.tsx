import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import { sameSpot } from './coords'
import { type UnitView, sizeOf } from './player'
import { type Cell, frameAt, sheetOf, unitSize } from './sheets'
import { cellGeometry, isOpaque, setCell, textureOf } from './sprites'
import { STATUS_ORDER, statusMaterial } from './statusIcons'

/** 카메라가 내려다보는 각도만큼 그림을 눕혀 정면을 보게 한다. */
export const CAMERA_TILT = 0.94
/** 발끝보다 아래로 뻗는 공격 그림이 땅에 묻히지 않게 카메라 쪽으로 띄우는 거리 */
const FLOAT = 0.6
const ALLY = '#1f7ae0'
const ENEMY = '#d8412f'

const grip = new THREE.CircleGeometry(1.1, 12).rotateX(-Math.PI / 2)
const shadow = new THREE.CircleGeometry(0.32, 24).rotateX(-Math.PI / 2)
// 색을 구분하지 못해도 편을 알 수 있게 아군은 원, 상대는 각진 테두리를 쓴다.
const ALLY_RING = new THREE.RingGeometry(0.36, 0.43, 32).rotateX(-Math.PI / 2)
const ENEMY_RING = new THREE.RingGeometry(0.38, 0.5, 4).rotateX(-Math.PI / 2)
const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#16301f', transparent: true, opacity: 0.35, depthWrite: false })
const ringMaterials = {
  a: new THREE.MeshBasicMaterial({ color: ALLY }),
  b: new THREE.MeshBasicMaterial({ color: ENEMY }),
}
const barGeometry = new THREE.PlaneGeometry(0.86, 0.41)

const iconGeometry = new THREE.PlaneGeometry(0.36, 0.36).translate(-0.62, -0.08, 0)

/** 그림이 그려진 곳만 누를 수 있다. */
function hitDrawn(this: THREE.Mesh, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const all: THREE.Intersection[] = []
  THREE.Mesh.prototype.raycast.call(this, ray, all)
  const { map } = this.material as THREE.MeshBasicMaterial
  hits.push(...all.filter((h) => h.uv && isOpaque(map!, h.uv.x, h.uv.y)))
}

/** 싸우는 유닛은 칸이 없으므로 발밑의 원 안을 가리킨다. */
function hitRing(this: THREE.Mesh, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const all: THREE.Intersection[] = []
  THREE.Mesh.prototype.raycast.call(this, ray, all)
  const at = this.parent!.position
  hits.push(...all.filter((h) => Math.hypot(h.point.x - at.x, h.point.z - at.z) < 0.5))
}

/** 유닛이 선 칸 안만 누를 수 있다. */
function hitSpot(this: THREE.Mesh, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const all: THREE.Intersection[] = []
  THREE.Mesh.prototype.raycast.call(this, ray, all)
  hits.push(...all.filter((h) => sameSpot(h.point, this.parent!.position)))
}

export const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

const barMaterial = (color: string, star: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uHp: { value: 1 }, uShield: { value: 0 }, uMana: { value: 0 }, uBars: { value: 1 },
      uStar: { value: star }, uColor: { value: new THREE.Color(color) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uHp, uShield, uMana, uBars, uStar;
      uniform vec3 uColor;
      void main() {
        vec4 c = vec4(0.0);
        if (vUv.y > 0.56) {
          // 별 수만큼 마름모
          float x = (vUv.x - 0.5) * 5.0 + uStar * 0.5;
          vec2 p = vec2(fract(x) - 0.5, (vUv.y - 0.78) * 2.7);
          float d = abs(p.x) + abs(p.y);
          if (x > 0.0 && x < uStar && d < 0.5) c = d < 0.3 ? vec4(1.0, 0.62, 0.03, 1.0) : vec4(0.01, 0.03, 0.02, 1.0);
        } else if (uBars > 0.5) {
          c = vec4(0.01, 0.03, 0.02, 0.9);
          float x = (vUv.x - 0.03) / 0.94;
          if (x > 0.0 && x < 1.0) {
            float total = max(1.0, uHp + uShield);
            if (vUv.y > 0.23 && vUv.y < 0.5) {
              if (x * total < uHp) c = vec4(uColor, 1.0);
              else if (x * total < uHp + uShield) c = vec4(0.8, 0.85, 0.85, 1.0);
            } else if (vUv.y > 0.06 && vUv.y < 0.17 && x < uMana) c = vec4(0.12, 0.5, 0.95, 1.0);
          }
        }
        if (c.a < 0.01) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  })

interface Props {
  view: UnitView
  /** 전투 시계(초). 없으면 준비 화면이다. */
  now?: () => number
  selected?: boolean
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void
  /** 마우스가 올라오면 true, 벗어나면 false */
  onHover?: (on: boolean) => void
}

export function UnitSprite({ view, now, selected = false, onPointerDown, onHover }: Props) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const bar = useRef<THREE.Mesh>(null)
  const icon = useRef<THREE.Mesh>(null)
  const { defId, star, side } = view
  const def = unitDef(defId)
  const sheet = sheetOf(defId, star)
  const dot = unitSize(sheet, sizeOf(def, star))
  const cell = useRef({} as Cell)

  const { geometry, material, bars } = useMemo(() => {
    const geometry = cellGeometry()
    setCell(geometry, frameAt(sheet, 'idle', 0, 0), sheet, dot)
    return {
      geometry,
      material: new THREE.MeshBasicMaterial({ map: textureOf(def.dex[star - 1]), alphaTest: 0.5, alphaToCoverage: true }),
      bars: barMaterial(side === 'a' ? '#2fa84f' : ENEMY, star),
    }
  }, [def, sheet, dot, star, side])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      bars.dispose()
    },
    [geometry, material, bars],
  )

  useFrame(({ clock }) => {
    const [g, m, b, i] = [root.current, body.current, bar.current, icon.current]
    if (!g || !m || !b || !i) return
    const time = now?.() ?? clock.elapsedTime
    const t = time - view.animFrom / CONFIG.tickRate
    const c = cell.current
    const [x, y, flip] = [c.x, c.y, c.flip]
    if (calm.matches) frameAt(sheet, 'idle', view.dir, 0, c)
    // 되풀이되는 동작은 전체 시계를 따른다. 칸마다 걸음이 처음으로 돌아가지 않고, 나란히 선 유닛이 똑같이 숨 쉬지 않는다.
    else frameAt(sheet, view.anim, view.dir, view.anim === 'idle' || view.anim === 'walk' ? time + view.id * 0.37 : t, c)
    if (c.x !== x || c.y !== y || c.flip !== flip) setCell(geometry, c, sheet, dot)
    const fade = view.anim === 'faint' ? Math.max(0, 1 - t / 0.45) : 1
    g.visible = fade > 0
    g.position.set(view.x, 0, view.z)
    const s = view.scale * fade
    m.scale.setScalar(s)
    m.position.set(0, 0.06 + FLOAT * Math.sin(CAMERA_TILT), 0.3 + FLOAT * Math.cos(CAMERA_TILT))
    m.rotation.set(-CAMERA_TILT, 0, calm.matches ? 0 : (1 - fade) * 1.2)
    const dazed = view.statuses.has('stun')
    material.color.set(
      view.anim === 'hurt' ? '#ffb0a0' : dazed ? '#8fd0ff' : view.statuses.has('poison') ? '#d6a0ea' : view.statuses.has('burn') ? '#ffc08a' : '#ffffff',
    )
    // 준비 화면에는 막대가 없으므로 별을 키워 머리에 붙인다.
    const above = sheet.tall * dot * s + (now ? 0.22 : 0.12)
    b.position.set(0, 0.06 + above * Math.cos(CAMERA_TILT), 0.3 - above * Math.sin(CAMERA_TILT))
    b.scale.setScalar(now ? 1 : 1.3)
    b.visible = view.alive
    const status = STATUS_ORDER.find((s) => view.statuses.has(s))
    i.visible = !!status
    if (status) i.material = statusMaterial(status)
    const u = bars.uniforms
    u.uHp.value = view.hp / view.maxHp
    u.uShield.value = view.shield / view.maxHp
    u.uMana.value = view.mana / def.stats.manaMax
    u.uBars.value = now ? 1 : 0
  })

  // 앞뒤 유닛이 겹치면 앞의 유닛만 가리킨다. 가려진 쪽이 벗어난 다음에 올라오도록 순서를 지킨다.
  const pointer = {
    onPointerDown,
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!onHover || !view.alive) return
      e.stopPropagation()
      onHover(true)
    },
    onPointerOut: () => onHover?.(false),
  }
  return (
    <group ref={root}>
      <mesh geometry={shadow} material={shadowMaterial} position-y={0.03} />
      {/* 작은 포켓몬도 쉽게 잡히게 칸 전체를 누를 수 있다. */}
      <mesh geometry={grip} position-y={0.02} visible={false} raycast={now ? hitRing : hitSpot} {...pointer} />
      {(now || selected) && (
        <mesh geometry={side === 'a' ? ALLY_RING : ENEMY_RING} material={ringMaterials[side]} position-y={0.04} />
      )}
      <mesh ref={body} geometry={geometry} material={material} raycast={hitDrawn} {...pointer} />
      <mesh ref={bar} geometry={barGeometry} material={bars} rotation-x={-CAMERA_TILT} renderOrder={10}>
        <mesh ref={icon} geometry={iconGeometry} visible={false} renderOrder={11} />
      </mesh>
    </group>
  )
}
