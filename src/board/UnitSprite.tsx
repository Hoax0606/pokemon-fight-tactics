import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import type { ItemId, Star } from '../game/types'
import { skillOf } from '../game/units'
import { BENCH_STEP, BENCH_Z, sameSpot } from './coords'
import { ART_SIZE, barArt, barScale, INK, itemAt, itemBoxes, LARGE, SMALL, type Spot, spread } from './healthBar'
import { itemPixels } from './itemArt'
import { EVOLVE, type Look, evolveLook } from './evolve'
import { type UnitView, sizeOf } from './player'
import { barTop, type Cell, formOf, frameAt, unitSize } from './sheets'
import { EDGE, cellGeometry, isOpaque, setCell, textureOf } from './sprites'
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
export const shadow = new THREE.CircleGeometry(0.32, 24).rotateX(-Math.PI / 2)
// 색을 구분하지 못해도 편을 알 수 있게 아군은 원, 상대는 각진 테두리를 쓴다.
const ALLY_RING = new THREE.RingGeometry(0.36, 0.43, 32).rotateX(-Math.PI / 2)
const ENEMY_RING = new THREE.RingGeometry(0.38, 0.5, 4).rotateX(-Math.PI / 2)
export const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#16301f', transparent: true, opacity: 0.35, depthWrite: false })
const ringMaterials = {
  a: new THREE.MeshBasicMaterial({ color: ALLY }),
  b: new THREE.MeshBasicMaterial({ color: ENEMY }),
}
const barGeometry = new THREE.PlaneGeometry(1, 1)
/** 화면의 크기(px)와 그에 맞는 체력바 그림. 모든 체력바가 함께 쓴다. */
const screen = { value: new THREE.Vector2(1, 1) }
const large = { value: false }
const scale = { value: 1 }
const drawing = new THREE.Vector2()
const anchor = new THREE.Vector3()
function fitBars(gl: THREE.WebGLRenderer) {
  gl.getDrawingBufferSize(drawing)
  if (drawing.equals(screen.value)) return
  screen.value.copy(drawing)
  const fit = barScale(drawing.y)
  large.value = fit.large
  scale.value = fit.scale
}
/** 싸우는 유닛들의 체력바. 한 프레임에 한 번 서로 비킨다. */
const spots: Spot[] = []
let spaced = -1
/** 머리에서 이보다 멀리 비키지 않는다(720p 의 px). */
const MOST_PUSH = 34
const up = new THREE.Vector3()
/** 체력바의 세로줄 하나가 뜻하는 체력 */
const HP_PER_LINE = 300

const iconGeometry = new THREE.PlaneGeometry(0.36, 0.36).translate(-0.84, 0.2, 0)

/** 그림이 그려진 곳만 누를 수 있다. */
function hitDrawn(this: THREE.Mesh, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const all: THREE.Intersection[] = []
  THREE.Mesh.prototype.raycast.call(this, ray, all)
  const { map, userData } = this.material as THREE.MeshBasicMaterial
  hits.push(...all.filter((h) => h.uv && isOpaque(map!, h.uv.x, h.uv.y, userData.cell)))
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

interface Paint {
  /** 볼에 드나드는 동안의 붉은 빛 */
  uGlow: { value: number }
  /** 진화하는 동안의 흰 빛 */
  uWhite: { value: number }
  /** 어디 있는지 알려 주는 노란 테두리 */
  uLit: { value: boolean }
  /** 지금 장의 자리(px). 옆 장이 비치지 않게 이 밖은 그리지 않는다. */
  uCell: { value: THREE.Vector4 }
}
function painted(material: THREE.MeshBasicMaterial, paint: Paint) {
  material.userData.cell = paint.uCell.value
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
uniform float uGlow, uWhite;
uniform bool uLit;
uniform vec4 uCell;
float solid(ivec2 q) {
  return q.x < int(uCell.x) || q.y < int(uCell.y) || q.x >= int(uCell.x + uCell.z) || q.y >= int(uCell.y + uCell.w) ? 0.0 : texelFetch(map, q, 0).a;
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
ivec2 at = ivec2(floor(vMapUv * vec2(textureSize(map, 0))));
if (solid(at) < 0.5) {
  bool edge = false;
  if (uLit)
    for (int y = -${EDGE}; y <= ${EDGE}; y++)
      for (int x = -${EDGE}; x <= ${EDGE}; x++)
        if (abs(x) + abs(y) <= ${EDGE} && solid(at + ivec2(x, y)) >= 0.5) edge = true;
  diffuseColor = edge ? vec4(${rgb('#ffe14d')}, 1.0) : vec4(0.0);
}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.03, 0.02), uGlow);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uWhite);`,
      )
  }
  return material
}

const arts = new Map<string, THREE.DataTexture>()
/** 별과 아이템이 같으면 한 장을 함께 쓴다. */
function artOf(star: Star, items: ItemId[]): THREE.DataTexture {
  const key = `${star} ${items.join()}`
  let art = arts.get(key)
  if (!art) {
    const data = barArt(star)
    const made = (art = new THREE.DataTexture(data, ...ART_SIZE))
    made.colorSpace = THREE.SRGBColorSpace
    made.needsUpdate = true
    arts.set(key, made)
    // 아이템 그림은 다 불러온 다음에 칠한다.
    for (const [spec, down] of [[SMALL, 0], [LARGE, SMALL.area[3]]] as const)
      for (const [i, [x, y, size]] of itemBoxes(spec, star, items.length).entries())
        void itemPixels(items[i], size).then((px) => {
          for (let r = 0; r < size; r++) data.set(px.subarray(r * size * 4, (r + 1) * size * 4), ((y + r - spec.area[1] + down) * ART_SIZE[0] + x - spec.area[0]) * 4)
          made.needsUpdate = true
        })
  }
  return art
}

const rgb = (hex: string) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(5)).join()})`
/** 두 크기의 값 가운데 화면에 맞는 것 */
const pick = (of: (spec: typeof SMALL) => number) => `(uLarge ? ${of(LARGE).toFixed(1)} : ${of(SMALL).toFixed(1)})`
const FILL = { a: ['#3fcf5a', '#9af5a6'], b: ['#ef4a3c', '#ff9a8e'] }

/**
 * 체력바. 카메라와 거리에 상관없이 화면 픽셀에 맞춰 그려 선이 번지지 않는다.
 * 든 아이템은 막대 바로 아래에 그림으로 붙고, 벤치에서는 싸우지 않으므로 아이템만 남긴다.
 * 세로줄은 체력 300마다 하나라 체력이 많을수록 촘촘하다. 양 끝 마개가 별을 나타낸다: 동 1성, 은 2성, 금 3성.
 */
const barMaterial = (side: 'a' | 'b', star: Star, items: ItemId[]) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uScreen: screen, uLarge: large, uScale: scale, uArt: { value: artOf(star, items) },
      uBench: { value: false }, uLift: { value: items.length ? 1 : 0 }, uTop: { value: new THREE.Vector2(itemBoxes(SMALL, star, 1)[0][1], itemBoxes(LARGE, star, 1)[0][1]) }, uHp: { value: 1 }, uShield: { value: 0 }, uMana: { value: 0 }, uMaxHp: { value: 1 },
      uUp: { value: false }, uDown: { value: false },
    },
    vertexShader: `
      uniform vec2 uScreen;
      uniform bool uLarge, uBench;
      uniform float uScale, uLift;
      varying vec2 vPx;
      void main() {
        vec4 at = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 mid = floor((at.xy / at.w * 0.5 + 0.5) * uScreen + 0.5);
        // 막대 몸통의 왼쪽 위가 (0, 0) 이고 아래로 갈수록 y 가 커진다.
        vPx = vec2(${pick((s) => s.area[0])}, ${pick((s) => s.area[1])}) + vec2(position.x + 0.5, 0.5 - position.y) * vec2(${pick((s) => s.area[2])}, ${pick((s) => s.area[3])});
        vec2 px = mid + vec2(vPx.x - ${pick((s) => Math.floor(s.w / 2))}, ${pick((s) => s.rise)} + uLift * ${pick((s) => s.lift)} - vPx.y) * uScale;
        gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vPx;
      uniform bool uLarge, uBench, uUp, uDown;
      uniform vec2 uTop;
      uniform sampler2D uArt;
      uniform float uHp, uShield, uMana, uMaxHp;
      float near(float v) { return floor(v + 0.5); }
      void main() {
        vec2 p = floor(vPx);
        // 막대 아래 가운데는 아이템, 양옆은 별 마개다.
        if (uBench && p.y < (uLarge ? uTop.y : uTop.x)) discard;
        vec2 cell = p - vec2(${pick((s) => s.area[0])}, ${pick((s) => s.area[1])});
        vec4 c = texelFetch(uArt, ivec2(cell) + ivec2(0, uLarge ? ${SMALL.area[3]} : 0), 0);
        if (c.a < 0.5) {
          float line = ${pick((s) => s.line)}, hp = ${pick((s) => s.hp)};
          vec2 size = vec2(${pick((s) => s.w)}, ${pick((s) => s.h)});
          // 막대 오른쪽의 화살표. 위는 오른 능력치, 아래는 내린 능력치
          float tall = ${pick((s) => s.arrow[1])}, side = abs(p.x - ${pick((s) => s.arrow[0])}), low = 2.0 * tall - p.y;
          bool rises = uUp && p.y >= 0.0 && p.y < tall && side <= p.y, falls = uDown && low >= 0.0 && low < tall && side <= low;
          if (rises || falls || (uUp && p.y >= -1.0 && p.y <= tall && side <= p.y + 1.0) || (uDown && low >= -1.0 && low <= tall && side <= low + 1.0)) {
            gl_FragColor = vec4(rises ? ${rgb('#8dff7a')} : falls ? ${rgb('#ff7d6e')} : ${rgb(INK)}, 1.0);
            #include <colorspace_fragment>
            return;
          }
          if (p.x < 0.0 || p.y < 0.0 || p.x >= size.x || p.y >= size.y) discard;
          c = vec4(${rgb(INK)}, 1.0);
          float wide = size.x - 2.0 * line;
          vec2 q = p - line;
          if (q.x >= 0.0 && q.x < wide && q.y >= 0.0) {
            if (q.y < hp) {
              float whole = max(1.0, uHp + uShield);
              float filled = max(near(wide * uHp / whole), uHp > 0.0 ? 1.0 : 0.0), kept = filled + near(wide * uShield / whole);
              bool top = q.y < ${pick((s) => s.shine)};
              c.rgb = q.x < filled ? (top ? ${rgb(FILL[side][1])} : ${rgb(FILL[side][0])})
                : q.x < kept ? (top ? vec3(1.0) : ${rgb('#d8dce6')})
                : ${rgb('#2f3340')};
              float total = uMaxHp * whole, gap = wide * ${HP_PER_LINE}.0 / total, k = near(q.x / gap);
              if (gap >= 2.0) {
                if (k >= 1.0 && k * ${HP_PER_LINE}.0 < total && near(k * gap) == q.x) c.rgb = ${rgb(INK)};
              } else {
                // 줄이 2px 보다 촘촘하면 2px 마다 긋고 사이를 그만큼 어둡게 한다. 남은 체력이 보일 만큼은 색을 남긴다.
                c.rgb = mix(c.rgb, ${rgb(INK)}, mod(q.x, 2.0) == 1.0 ? 1.0 : min(0.7, 2.0 / gap - 1.0));
              }
            } else if (q.y > hp && q.y <= hp + ${pick((s) => s.mana)}) c.rgb = q.x < near(wide * uMana) ? ${rgb('#3c9cff')} : ${rgb('#222a44')};
          }
        }
        gl_FragColor = vec4(c.rgb, 1.0);
        #include <colorspace_fragment>
      }`,
  })

interface Props {
  view: UnitView
  /** 전투 시계(초). 없으면 준비 화면이다. */
  now?: () => number
  selected?: boolean
  /** 그림 둘레에 노란 테두리를 두른다. */
  lit?: boolean
  /** 이로치 색으로 보인다. */
  shiny?: boolean
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void
  /** 마우스가 올라오면 true, 벗어나면 false */
  onHover?: (on: boolean) => void
  /** 체력바 아래의 아이템에 마우스가 올라오면 그 아이템과 마우스의 자리(-1 ~ 1), 벗어나면 null */
  onItem?: (item: ItemId | null, x: number, y: number) => void
}

export function UnitSprite({ view, now, selected = false, lit = false, shiny = false, onPointerDown, onHover, onItem }: Props) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const bar = useRef<THREE.Mesh>(null)
  const icon = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const { defId, star, side, items } = view
  const def = unitDef(defId)
  const { sheet, url } = formOf(defId, star, shiny)
  const dot = unitSize(sheet, sizeOf(def, star))
  const cell = useRef({} as Cell)
  const air = useRef(0)
  /** 새로 놓이거나 가리킨 순간. 그때부터 잠깐 눌렸다 펴진다. */
  const bounce = useRef({ from: -1, x: NaN, z: NaN, lit: false })
  /** 체력바의 자리(그림의 px). 몸을 돌리면 새 자리로 미끄러진다. */
  const spotOfBar = useRef<{ x: number; y: number } | null>(null)
  const looks = useRef({} as Look)

  // 진화하는 동안 번갈아 보일 옛 모습
  const past = Math.max(1, star - 1) as Star
  const { sheet: pastSheet, url: pastUrl } = formOf(defId, past, shiny)
  const pastDot = unitSize(pastSheet, sizeOf(def, past))

  const { geometry, material, bars, paint } = useMemo(() => {
    const geometry = cellGeometry()
    const paint: Paint = { uGlow: { value: 0 }, uWhite: { value: 0 }, uLit: { value: false }, uCell: { value: new THREE.Vector4() } }
    const c = frameAt(sheet, 'idle', 0, 0)
    setCell(geometry, c, sheet, dot)
    paint.uCell.value.set(c.x, c.y, c.w, c.h)
    return {
      geometry,
      paint,
      material: painted(new THREE.MeshBasicMaterial({ map: textureOf(url), alphaTest: 0.5, alphaToCoverage: true }), paint),
      bars: barMaterial(side, star, items),
    }
  }, [url, sheet, dot, star, side, items])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      bars.dispose()
    },
    [geometry, material, bars],
  )

  const spot = useRef<Spot & { now: number }>(null)
  const fighting = !!now
  useEffect(() => {
    if (!fighting) return
    const mine = (spot.current = { x: NaN, y: 0, w: 0, h: 0, push: 0, now: 0 })
    spots.push(mine)
    return () => {
      spots.splice(spots.indexOf(mine), 1)
      spot.current = null
    }
  }, [fighting])

  const over = useRef<ItemId | null>(null)
  const tell = useRef(onItem)
  tell.current = onItem
  useEffect(() => () => void (over.current && tell.current?.(null, 0, 0)), [])

  useFrame(({ clock, gl, pointer, camera }, dt) => {
    const [g, m, b, i] = [root.current, body.current, bar.current, icon.current]
    if (!g || !m || !b || !i) return
    const time = now?.() ?? clock.elapsedTime
    const t = time - view.animFrom / CONFIG.tickRate
    const c = cell.current
    const [x, y, flip] = [c.x, c.y, c.flip]
    const look = view.evolving === undefined ? null : evolveLook(view.evolving, looks.current)
    const old = !!look?.old
    const form = old ? pastSheet : sheet
    const map = textureOf(old ? pastUrl : url)
    if (calm.matches) frameAt(form, 'idle', view.dir, 0, c)
    // 되풀이되는 동작은 전체 시계를 따른다. 칸마다 걸음이 처음으로 돌아가지 않고, 나란히 선 유닛이 똑같이 숨 쉬지 않는다.
    else frameAt(form, view.anim, view.dir, view.anim === 'idle' || view.anim === 'walk' ? time + 60 + view.id * 0.37 : t, c)
    if (c.x !== x || c.y !== y || c.flip !== flip || material.map !== map) {
      setCell(geometry, c, form, old ? pastDot : dot)
      paint.uCell.value.set(c.x, c.y, c.w, c.h)
    }
    material.map = map
    paint.uLit.value = lit || (selected && (!!now || side === 'a'))
    paint.uWhite.value = look?.white ?? 0
    const fade = view.anim === 'faint' ? Math.max(0, 1 - t / 0.45) : 1
    // 볼에 가까울수록 가늘고 길게 빨려 들어간다.
    const drawn = Math.min(1, view.out / 0.75)
    const whole = view.out === 1
    paint.uGlow.value = Math.min(1, (1 - view.out) * 4)
    g.visible = fade > 0 && drawn > 0
    g.position.set(view.x, 0, view.z)
    const s = view.scale * fade * (look?.grow ?? 1)
    const lift = sceneOf(view)?.jump && view.statuses.has('invuln') && !view.braced ? JUMP : view.flying ? JUMP * 0.6 : 0
    air.current += (lift - air.current) * (calm.matches ? 1 : Math.min(1, dt * 9))
    const hop = bounce.current
    if (!now && (hop.x !== view.x || hop.z !== view.z || (lit && !hop.lit))) hop.from = clock.elapsedTime
    ;[hop.x, hop.z, hop.lit] = [view.x, view.z, lit]
    const since = (clock.elapsedTime - hop.from) / 0.32
    const squash = calm.matches || since > 1 ? 0 : Math.sin(since * Math.PI * 2) * (1 - since) * 0.18
    m.scale.set(s * drawn * drawn * (1 + squash), s * Math.sqrt(drawn) * (1 - squash), s)
    m.position.set(0, air.current + 0.06 + FLOAT * Math.sin(CAMERA_TILT), 0.3 + FLOAT * Math.cos(CAMERA_TILT))
    m.rotation.set(-CAMERA_TILT, 0, calm.matches ? 0 : (1 - fade) * 1.2)
    const dazed = view.statuses.has('stun')
    material.color.set(
      view.anim === 'hurt' ? '#ffb0a0' : dazed ? '#b8e0ff' : view.statuses.has('poison') ? '#d6a0ea' : view.statuses.has('burn') ? '#ffc08a' : '#ffffff',
    )
    // 뛰어들어 때리는 동안에는 몸이 떠나므로 발밑 표시를 감춘다. 빈 땅에 표시만 남지 않게.
    if (ring.current) ring.current.visible = view.anim !== 'attack' && view.alive && whole
    // 몸과 같은 거리에, 서 있는 그림의 한가운데 위에 둔다. 공격하는 동안에도 흔들리지 않는다.
    const barX = view.dir > 4 ? -sheet.mid[8 - view.dir] : sheet.mid[view.dir]
    const barY = barTop(sheet, view.dir)
    const at = (spotOfBar.current ??= { x: barX, y: barY })
    const slide = calm.matches ? 1 : Math.min(1, dt * 12)
    at.x += (barX - at.x) * slide
    at.y += (barY - at.y) * slide
    // 위쪽 벤치는 화면 위 막대에 닿으므로 발밑에 둔다.
    const above = view.z <= -BENCH_Z ? -0.45 : at.y * dot * s
    b.position.set(
      at.x * dot * s,
      air.current + 0.06 + FLOAT * Math.sin(CAMERA_TILT) + above * Math.cos(CAMERA_TILT),
      0.3 + FLOAT * Math.cos(CAMERA_TILT) - above * Math.sin(CAMERA_TILT),
    )
    fitBars(gl)
    b.visible = view.alive && whole && (view.evolving ?? EVOLVE.burst) >= EVOLVE.burst
    const mine = spot.current
    if (mine) {
      if (spaced !== gl.info.render.frame) {
        spaced = gl.info.render.frame
        spread(spots, MOST_PUSH * scale.value * (large.value ? 1.5 : 1))
      }
      const spec = large.value ? LARGE : SMALL
      anchor.copy(b.position).add(g.position).applyMatrix4(camera.matrixWorldInverse)
      /** 이 거리에서 화면 1px 의 크기 */
      const px = (-2 * anchor.z) / (camera.projectionMatrix.elements[5] * screen.value.y)
      const tall = items.length ? itemBoxes(spec, star, 1)[0][1] + spec.item : spec.h - spec.area[1]
      mine.x = b.visible ? anchor.x / px : NaN
      mine.y = anchor.y / px + (spec.rise + (items.length ? spec.lift : 0) - tall) * scale.value
      mine.w = (spec.w - 2 * spec.area[0]) * scale.value
      mine.h = (tall - spec.area[1]) * scale.value
      mine.now += (mine.push - mine.now) * (calm.matches ? 1 : Math.min(1, dt * 10))
      b.position.addScaledVector(up.setFromMatrixColumn(camera.matrixWorld, 1), mine.now * px)
    }
    // 체력바는 화면 픽셀에 맞춰 그리므로 광선이 아니라 화면에서 잰다. 셰이더의 자리 계산과 같다.
    let held: ItemId | null = null
    // 다른 창이 덮고 있으면 마우스가 캔버스 위에 없다.
    if (items.length && b.visible && tell.current && gl.domElement.matches(':hover')) {
      anchor.copy(b.position).add(g.position).project(camera)
      const [px, py] = [((pointer.x - anchor.x) / 2) * screen.value.x, ((anchor.y - pointer.y) / 2) * screen.value.y]
      const n = itemAt(px, py, star, items.length, { large: large.value, scale: scale.value })
      if (n >= 0) held = items[n]
    }
    if (held !== over.current) tell.current?.((over.current = held), pointer.x, pointer.y)
    const status = STATUS_ORDER.find((s) => view.statuses.has(s))
    i.visible = !!status
    if (status) i.material = statusMaterial(status)
    const u = bars.uniforms
    u.uBench.value = !now && Math.abs(view.z) > BENCH_Z - BENCH_STEP / 2
    u.uUp.value = !!view.up
    u.uDown.value = !!view.down
    u.uMaxHp.value = view.maxHp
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
      {(now || (selected && side === 'b')) && (
        <mesh ref={ring} geometry={side === 'a' ? ALLY_RING : ENEMY_RING} material={ringMaterials[side]} position-y={0.04} />
      )}
      <mesh ref={body} geometry={geometry} material={material} raycast={hitDrawn} {...pointer} />
      <mesh ref={bar} geometry={barGeometry} material={bars} rotation-x={-CAMERA_TILT} renderOrder={10}>
        <mesh ref={icon} geometry={iconGeometry} visible={false} renderOrder={11} />
      </mesh>
    </group>
  )
}
