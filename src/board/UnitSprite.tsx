import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import type { ItemId, VitaminId } from '../game/types'
import { skillOf } from '../game/units'
import { ITEM_COLORS } from './art'
import { sameSpot } from './coords'
import { type UnitView, sizeOf } from './player'
import { type Cell, frameAt, sheetOf, unitSize } from './sheets'
import { cellGeometry, isOpaque, setCell, textureOf } from './sprites'
import { STATUS_ORDER, statusMaterial } from './statusIcons'
import { sceneOf } from './ultimateScenes'

/** 카메라가 내려다보는 각도만큼 그림을 눕혀 정면을 보게 한다. */
export const CAMERA_TILT = 0.94
/** 발끝보다 아래로 뻗는 공격 그림이 땅에 묻히지 않게 카메라 쪽으로 띄우는 거리 */
const FLOAT = 0.6
/** 뛰어오르는 기술을 쓰는 동안 떠 있는 높이 */
const JUMP = 2.4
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
const [BAR_W, BAR_H] = [1.1, 0.44]
const barGeometry = new THREE.PlaneGeometry(BAR_W, BAR_H)

const iconGeometry = new THREE.PlaneGeometry(0.36, 0.36).translate(-0.74, -0.08, 0)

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

/** 볼에 드나드는 동안 몸 전체가 붉은 빛이 된다. */
function glowing(material: THREE.MeshBasicMaterial, glow: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow
    shader.fragmentShader = `uniform float uGlow;\n${shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.03, 0.02), uGlow);')}`
  }
  return material
}

const BLACK = new THREE.Color('#000000')
/** 왼쪽 볼의 종류로 몇 성인지(몬스터볼, 슈퍼볼, 하이퍼볼), 위쪽 네모로 든 아이템을 보여 준다. */
const barMaterial = (color: string, star: number, items: ItemId[]) => {
  const pairs = items.map((i) => i.split('+') as VitaminId[]).map(([x, y = x]) => [ITEM_COLORS[x], ITEM_COLORS[y]])
  const slots = (side: 0 | 1) => [0, 1, 2].map((i) => (pairs[i] ? new THREE.Color(pairs[i][side]) : BLACK))
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uHp: { value: 1 }, uShield: { value: 0 }, uMana: { value: 0 },
      uStar: { value: star }, uColor: { value: new THREE.Color(color) },
      uItems: { value: pairs.length }, uA: { value: slots(0) }, uB: { value: slots(1) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uHp, uShield, uMana, uStar, uItems;
      uniform vec3 uColor, uA[3], uB[3];
      const vec4 INK = vec4(0.01, 0.03, 0.02, 1.0);
      void main() {
        vec2 p = vUv * vec2(${BAR_W}, ${BAR_H});
        vec4 c = vec4(0.0);
        vec2 b = (p - vec2(0.14, 0.145)) / 0.135;
        float r = length(b);
        if (r < 1.0) {
          vec3 top = uStar < 1.5 ? vec3(0.78, 0.06, 0.04) : uStar < 2.5 ? vec3(0.04, 0.19, 0.68) : vec3(0.03, 0.03, 0.05);
          if (uStar > 1.5 && uStar < 2.5 && abs(b.x) > 0.42 && b.y > 0.3) top = vec3(1.0, 0.12, 0.08);
          if (uStar > 2.5 && abs(abs(b.x) - 0.4) < 0.17) top = vec3(1.0, 0.63, 0.04);
          c = vec4(b.y > 0.0 ? top : vec3(1.0), 1.0);
          if (r > 0.8 || abs(b.y) < 0.13 || r < 0.42) c = INK;
          if (r < 0.27) c = vec4(1.0);
        } else if (p.x > 0.24 && p.y > 0.035 && p.y < 0.255) {
          c = vec4(INK.rgb, 0.92);
          float x = (p.x - 0.285) / 0.79;
          if (x > 0.0 && x < 1.0) {
            float total = max(1.0, uHp + uShield);
            if (p.y > 0.115 && p.y < 0.23) {
              if (x * total < uHp) c = vec4(uColor, 1.0);
              else if (x * total < uHp + uShield) c = vec4(0.8, 0.85, 0.85, 1.0);
            } else if (p.y > 0.055 && p.y < 0.1 && x < uMana) c = vec4(0.12, 0.5, 0.95, 1.0);
          }
        } else if (p.y > 0.27 && p.x > 0.29) {
          float i = floor((p.x - 0.29) / 0.19);
          vec2 q = vec2(p.x - 0.29 - i * 0.19, p.y - 0.27) / 0.165;
          if (i < uItems && q.x < 1.0 && q.y < 1.0) {
            int n = int(i);
            vec3 one = n == 0 ? uA[0] : n == 1 ? uA[1] : uA[2];
            vec3 two = n == 0 ? uB[0] : n == 1 ? uB[1] : uB[2];
            bool rim = min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) < 0.14;
            c = rim ? INK : vec4(q.y > q.x ? one : two, 1.0);
          }
        }
        if (c.a < 0.01) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  })
}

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
  const ring = useRef<THREE.Mesh>(null)
  const { defId, star, side, items } = view
  const def = unitDef(defId)
  const sheet = sheetOf(defId, star)
  const dot = unitSize(sheet, sizeOf(def, star))
  const cell = useRef({} as Cell)
  const air = useRef(0)

  const { geometry, material, bars, glow } = useMemo(() => {
    const geometry = cellGeometry()
    const glow = { value: 0 }
    setCell(geometry, frameAt(sheet, 'idle', 0, 0), sheet, dot)
    return {
      geometry,
      glow,
      material: glowing(new THREE.MeshBasicMaterial({ map: textureOf(def.dex[star - 1]), alphaTest: 0.5, alphaToCoverage: true }), glow),
      bars: barMaterial(side === 'a' ? '#2fa84f' : ENEMY, star, items),
    }
  }, [def, sheet, dot, star, side, items])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      bars.dispose()
    },
    [geometry, material, bars],
  )

  useFrame(({ clock }, dt) => {
    const [g, m, b, i] = [root.current, body.current, bar.current, icon.current]
    if (!g || !m || !b || !i) return
    const time = now?.() ?? clock.elapsedTime
    const t = time - view.animFrom / CONFIG.tickRate
    const c = cell.current
    const [x, y, flip] = [c.x, c.y, c.flip]
    if (calm.matches) frameAt(sheet, 'idle', view.dir, 0, c)
    // 되풀이되는 동작은 전체 시계를 따른다. 칸마다 걸음이 처음으로 돌아가지 않고, 나란히 선 유닛이 똑같이 숨 쉬지 않는다.
    else frameAt(sheet, view.anim, view.dir, view.anim === 'idle' || view.anim === 'walk' ? time + 60 + view.id * 0.37 : t, c)
    if (c.x !== x || c.y !== y || c.flip !== flip) setCell(geometry, c, sheet, dot)
    const fade = view.anim === 'faint' ? Math.max(0, 1 - t / 0.45) : 1
    // 볼에 가까울수록 가늘고 길게 빨려 들어간다.
    const drawn = Math.min(1, view.out / 0.75)
    const whole = view.out === 1
    glow.value = Math.min(1, (1 - view.out) * 4)
    g.visible = fade > 0 && drawn > 0
    g.position.set(view.x, 0, view.z)
    const s = view.scale * fade
    const lift = sceneOf(view)?.jump && view.statuses.has('invuln') ? JUMP : 0
    air.current += (lift - air.current) * (calm.matches ? 1 : Math.min(1, dt * 9))
    m.scale.set(s * drawn * drawn, s * Math.sqrt(drawn), s)
    m.position.set(0, air.current + 0.06 + FLOAT * Math.sin(CAMERA_TILT), 0.3 + FLOAT * Math.cos(CAMERA_TILT))
    m.rotation.set(-CAMERA_TILT, 0, calm.matches ? 0 : (1 - fade) * 1.2)
    const dazed = view.statuses.has('stun')
    material.color.set(
      view.anim === 'hurt' ? '#ffb0a0' : dazed ? '#8fd0ff' : view.statuses.has('poison') ? '#d6a0ea' : view.statuses.has('burn') ? '#ffc08a' : '#ffffff',
    )
    // 뛰어들어 때리는 동안에는 몸이 떠나므로 발밑 표시를 감춘다. 빈 땅에 표시만 남지 않게.
    if (ring.current) ring.current.visible = view.anim !== 'attack' && view.alive && whole
    const above = sheet.tall * dot * s + 0.22
    b.position.set(0, air.current + 0.06 + above * Math.cos(CAMERA_TILT), 0.3 - above * Math.sin(CAMERA_TILT))
    b.visible = view.alive && whole
    const status = STATUS_ORDER.find((s) => view.statuses.has(s))
    i.visible = !!status
    if (status) i.material = statusMaterial(status)
    const u = bars.uniforms
    u.uHp.value = view.hp / view.maxHp
    u.uShield.value = view.shield / view.maxHp
    u.uMana.value = view.mana / skillOf(view).mana
  })

  // 앞뒤 유닛이 겹치면 앞의 유닛만 가리킨다. 가려진 쪽이 벗어난 다음에 올라오도록 순서를 지킨다.
  const pointer = {
    onPointerDown,
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!onHover || !view.alive || view.out < 1) return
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
        <mesh ref={ring} geometry={side === 'a' ? ALLY_RING : ENEMY_RING} material={ringMaterials[side]} position-y={0.04} />
      )}
      <mesh ref={body} geometry={geometry} material={material} raycast={hitDrawn} {...pointer} />
      <mesh ref={bar} geometry={barGeometry} material={bars} rotation-x={-CAMERA_TILT} renderOrder={10}>
        <mesh ref={icon} geometry={iconGeometry} visible={false} renderOrder={11} />
      </mesh>
    </group>
  )
}
