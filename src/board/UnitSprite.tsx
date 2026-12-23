import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import { type UnitView, sizeOf } from './player'
import { frameOf, isOpaque } from './sprites'
import { STATUS_ORDER, statusMaterial } from './statusIcons'

/** 카메라가 내려다보는 각도만큼 그림을 눕혀 정면을 보게 한다. */
export const CAMERA_TILT = 0.94
const HEIGHT = 1.9
const ALLY = '#1f7ae0'
const ENEMY = '#d8412f'

const shadow = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2)
// 색을 구분하지 못해도 편을 알 수 있게 아군은 원, 상대는 각진 테두리를 쓴다.
const ALLY_RING = new THREE.RingGeometry(0.56, 0.66, 32).rotateX(-Math.PI / 2)
const ENEMY_RING = new THREE.RingGeometry(0.58, 0.74, 4).rotateX(-Math.PI / 2)
const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#16301f', transparent: true, opacity: 0.35, depthWrite: false })
const ringMaterials = {
  a: new THREE.MeshBasicMaterial({ color: ALLY }),
  b: new THREE.MeshBasicMaterial({ color: ENEMY }),
}
const barGeometry = new THREE.PlaneGeometry(1.15, 0.55)

const iconGeometry = new THREE.PlaneGeometry(0.46, 0.46).translate(-0.8, -0.1, 0)

/** 그림이 그려진 곳만 누를 수 있다. */
function hitDrawn(this: THREE.Mesh, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const all: THREE.Intersection[] = []
  THREE.Mesh.prototype.raycast.call(this, ray, all)
  hits.push(...all.filter((h) => h.uv && isOpaque(h.uv.x, h.uv.y)))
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
}

export function UnitSprite({ view, now, selected = false, onPointerDown }: Props) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const bar = useRef<THREE.Mesh>(null)
  const icon = useRef<THREE.Mesh>(null)
  const { defId, star, side } = view
  const def = unitDef(defId)
  const size = sizeOf(def, star)

  const { geometry, material, bars } = useMemo(() => {
    const f = frameOf(defId, star, 'idle', 0)
    const geometry = new THREE.PlaneGeometry(HEIGHT, HEIGHT).translate(0, HEIGHT / 2, 0)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, f.u + uv.getX(i) * f.w, f.v + uv.getY(i) * f.h)
    return {
      geometry,
      material: new THREE.MeshBasicMaterial({ map: f.texture, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }),
      bars: barMaterial(side === 'a' ? '#2fa84f' : ENEMY, star),
    }
  }, [defId, star, side])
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
    const beat = Math.sin(time * 3 + view.id * 1.7)
    let [lift, lean, push, fade] = [0, 0, 0, 1]
    if (view.anim === 'walk') lift = Math.abs(Math.sin(time * 12)) * 0.16
    if (view.anim === 'attack') push = Math.sin(Math.min(1, t / 0.3) * Math.PI) * 0.38
    if (view.anim === 'hurt') lean = Math.sin(t * 50) * 0.06
    if (calm.matches) lift = lean = push = 0
    if (view.anim === 'faint') {
      fade = Math.max(0, 1 - t / 0.45)
      if (!calm.matches) lean = (1 - fade) * 1.2
    }
    g.visible = fade > 0
    g.position.set(view.x + push * view.face, 0, view.z)
    const s = size * view.scale * fade
    m.scale.set(s * view.face, s * (calm.matches ? 1 : 1 + beat * 0.02), s)
    m.position.set(0, 0.06 + lift, 0.3)
    m.rotation.set(-CAMERA_TILT, 0, lean)
    const dazed = view.statuses.has('stun')
    material.color.set(
      view.anim === 'hurt' ? '#ffb0a0' : dazed ? '#8fd0ff' : view.statuses.has('poison') ? '#d6a0ea' : view.statuses.has('burn') ? '#ffc08a' : '#ffffff',
    )
    // 준비 화면에는 막대가 없으므로 별을 키워 머리에 붙인다.
    const above = HEIGHT * s + (now ? 0.1 : -0.12)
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

  return (
    <group ref={root}>
      <mesh geometry={shadow} material={shadowMaterial} position-y={0.03} />
      {(now || selected) && (
        <mesh geometry={side === 'a' ? ALLY_RING : ENEMY_RING} material={ringMaterials[side]} position-y={0.04} />
      )}
      <mesh ref={body} geometry={geometry} material={material} raycast={hitDrawn} onPointerDown={onPointerDown} />
      <mesh ref={bar} geometry={barGeometry} material={bars} rotation-x={-CAMERA_TILT} renderOrder={10}>
        <mesh ref={icon} geometry={iconGeometry} visible={false} renderOrder={11} />
      </mesh>
    </group>
  )
}
