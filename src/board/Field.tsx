import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  BENCH, BRIDGE, BUSHES, FLOWERS, LAMPS, LILIES, PILLARS, PINES, POSTS, type Prop, RIM, ROCKS, SHAPES, TILES, TREES, TUFTS, floorGeometry,
  landGeometry, waterGeometry,
} from './scenery'
import { calm } from './UnitSprite'

const shared = { uTime: { value: 0 }, uPaint: { value: null as THREE.Texture | null } }

/** 붓 자국 무늬. 이어 붙여도 경계가 보이지 않는다. */
function paint(): THREE.Texture {
  const N = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = N
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, N, N)
  ctx.lineCap = 'round'
  const stroke = (width: number, length: number, alpha: number) => {
    const [x, y, a] = [Math.random() * N, Math.random() * N, Math.random() * 0.9 - 0.45 + Math.PI / 2]
    ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${alpha})`
    ctx.lineWidth = width
    for (const ox of [-N, 0, N])
      for (const oy of [-N, 0, N]) {
        ctx.beginPath()
        ctx.moveTo(x + ox, y + oy)
        ctx.lineTo(x + ox + Math.cos(a) * length, y + oy + Math.sin(a) * length)
        ctx.stroke()
      }
  }
  for (let i = 0; i < 160; i++) stroke(26, 34, 0.05)
  for (let i = 0; i < 1100; i++) stroke(2.2, 9, 0.09)
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

/** 붓 자국과 흘러가는 구름 그림자를 입힌 재질. sway는 바람에 흔들리는 정도다. */
function painted(detail: number, sway = 0): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = `uniform float uTime; varying vec3 vGround;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 ground = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        ground = instanceMatrix * ground;
      #endif
      vGround = ground.xyz;
      ${sway ? `transformed.x += sin(uTime * 1.4 + ground.x * 0.6 + ground.z * 0.4) * ${sway.toFixed(3)} * max(position.y, 0.0);` : ''}`,
    )
    shader.fragmentShader = `uniform float uTime; uniform sampler2D uPaint; varying vec3 vGround;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float brush = texture2D(uPaint, vGround.xz * 0.21 + vGround.y * 0.13).r + texture2D(uPaint, vGround.zx * 0.037).r - 1.0;
      float cloud = texture2D(uPaint, vGround.xz * 0.006 + uTime * 0.0012).r;
      diffuseColor.rgb *= (1.0 + brush * ${detail.toFixed(2)}) * mix(0.86, 1.04, smoothstep(0.42, 0.56, cloud));`,
    )
  }
  m.customProgramCacheKey = () => `painted/${detail}/${sway}`
  return m
}

const MATERIALS = {
  ground: painted(1.1),
  tile: painted(0.85),
  hard: painted(0.6),
  leaves: painted(0.5, 0.03),
  grass: painted(0.2, 0.16),
  lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
}

const waterMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: shared,
    vertexShader: `attribute float aDepth; varying float vDepth; varying vec2 vAt;
      void main() { vDepth = aDepth; vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform sampler2D uPaint; varying float vDepth; varying vec2 vAt;
      void main() {
        float a = texture2D(uPaint, vAt * 0.055 + vec2(uTime * 0.006, uTime * 0.004)).r;
        float b = texture2D(uPaint, vAt.yx * 0.075 - vec2(uTime * 0.005, uTime * 0.007)).r;
        float wave = a + b - 1.0;
        vec3 color = mix(vec3(0.16, 0.62, 0.66), vec3(0.03, 0.31, 0.47), smoothstep(0.1, 1.3, vDepth));
        color += smoothstep(0.0, 0.12, wave) * 0.05;
        // 얇게 이어지는 물결 빛줄기
        color += vec3(0.16, 0.2, 0.18) * smoothstep(0.02, 0.0, abs(wave - 0.05)) * smoothstep(0.5, 0.56, a);
        // 물가로 밀려오는 거품 두 줄
        float edge = vDepth + wave * 0.35;
        float roll = fract(uTime * 0.11);
        float foam = smoothstep(0.1, 0.05, edge) + smoothstep(0.045, 0.0, abs(edge - 0.42 * (1.0 - roll) - 0.06)) * roll * 0.8;
        color = mix(color, vec3(0.92, 1.0, 0.98), clamp(foam, 0.0, 0.9));
        gl_FragColor = vec4(color, smoothstep(-0.02, 0.05, vDepth) * mix(0.72, 0.94, smoothstep(0.0, 0.9, vDepth)));
        #include <colorspace_fragment>
      }`,
  })

interface InstancesProps {
  shape: THREE.BufferGeometry
  material: THREE.Material
  items: Prop[]
  /** 그림자를 드리우는지 */
  cast?: boolean
}

function Instances({ shape, material, items, cast = false }: InstancesProps) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach(({ x, y, z, s = 1, turn = 0, color }, i) => {
      o.position.set(x, y, z)
      o.rotation.y = turn
      if (typeof s === 'number') o.scale.setScalar(s)
      else o.scale.set(...s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(i, c.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[shape, material, items.length]} castShadow={cast} receiveShadow raycast={() => null} />
}

/** 가운데 줄과 몬스터볼 무늬. 분필로 그린 듯 군데군데 지워졌다. */
function chalk(): THREE.Texture {
  const [w, h] = [1024, 512]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 13
  const ring = (r: number) => {
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, r, 0, 7)
    ctx.stroke()
  }
  ring(200)
  ring(62)
  ctx.beginPath()
  for (const s of [-1, 1]) {
    ctx.moveTo(w / 2 + s * 62, h / 2)
    ctx.lineTo(w / 2 + s * 505, h / 2)
  }
  ctx.stroke()
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 2600; i++) {
    ctx.globalAlpha = Math.random() * 0.7
    ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 2 + Math.random() * 3)
  }
  const t = new THREE.CanvasTexture(canvas)
  t.anisotropy = 4
  return t
}

/** 깃대에 달린 진영 깃발. 바깥쪽으로 날린다. */
const flagShape = new THREE.Shape().moveTo(0, 0).lineTo(1.5, 0).lineTo(1.15, 0.45).lineTo(1.5, 0.9).lineTo(0, 0.9)
const flagGeometry = new THREE.ShapeGeometry(flagShape)
const poleGeometry = new THREE.CylinderGeometry(0.05, 0.06, 2.5, 7)

function Flag({ x, z, color, high, phase }: { x: number; z: number; color: string; high: number; phase: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    ref.current!.rotation.y = Math.sin(shared.uTime.value * 1.8 + phase) * 0.16
  })
  return (
    <group position={[x + Math.sign(x) * 0.35, 0, z < 0 ? z + 0.5 : z - 0.3]}>
      <mesh geometry={poleGeometry} position-y={high - 0.35} castShadow>
        <meshLambertMaterial color="#8a5c38" />
      </mesh>
      <group position-y={high} rotation-x={-0.55} scale={[Math.sign(x) * 0.7, 0.7, 1]}>
        <mesh ref={ref} geometry={flagGeometry} castShadow>
          <meshLambertMaterial color={color} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/** 움직이지 않는 물건의 그림자는 한 번만 그려 두고 계속 쓴다. */
function BakeShadows() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const bake = () => {
      gl.shadowMap.autoUpdate = false
      gl.shadowMap.needsUpdate = true
    }
    bake()
    gl.domElement.addEventListener('webglcontextrestored', bake)
    return () => gl.domElement.removeEventListener('webglcontextrestored', bake)
  }, [gl])
  return null
}

// 처음 화면과 게임이 같은 경기장을 쓰므로 한 번만 만든다.
const LAND = landGeometry()
const FLOOR = floorGeometry()
const WATER = waterGeometry()
const WATER_MATERIAL = waterMaterial()
const CHALK = chalk()
shared.uPaint.value = paint()

export function Field() {
  useFrame((_, dt) => {
    if (!calm.matches) shared.uTime.value += Math.min(dt, 0.1)
  })
  const { ground, tile, hard, leaves, grass, lamp } = MATERIALS
  return (
    <>
      <color attach="background" args={['#3f8f52']} />
      <hemisphereLight args={['#dff1ff', '#7f9a6a', 1.75]} />
      <directionalLight
        position={[-11, 15, 3]}
        color="#fff0cf"
        intensity={2.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={20}
        shadow-camera-bottom={-16}
        shadow-camera-far={50}
        shadow-normalBias={0.04}
      />
      <BakeShadows />
      <mesh geometry={LAND} material={ground} receiveShadow />
      <mesh geometry={WATER} material={WATER_MATERIAL} renderOrder={1} />
      <mesh geometry={FLOOR} material={ground} receiveShadow />
      <Instances shape={SHAPES.stone} material={hard} items={RIM} cast />
      <Instances shape={SHAPES.tile} material={tile} items={TILES} />
      <Instances shape={SHAPES.bench} material={hard} items={BENCH} cast />
      <Instances shape={SHAPES.stone} material={hard} items={BRIDGE} cast />
      <Instances shape={SHAPES.post} material={hard} items={POSTS} cast />
      <Instances shape={SHAPES.pillar} material={hard} items={PILLARS} cast />
      <Instances shape={SHAPES.lamp} material={lamp} items={LAMPS} />
      {PILLARS.map((p, i) => (
        <Flag key={i} x={p.x} z={p.z} color={p.flag} high={p.high} phase={i} />
      ))}
      <Instances shape={SHAPES.tree} material={leaves} items={TREES} cast />
      <Instances shape={SHAPES.pine} material={leaves} items={PINES} cast />
      <Instances shape={SHAPES.bush} material={leaves} items={BUSHES} cast />
      <Instances shape={SHAPES.rock} material={hard} items={ROCKS} cast />
      <Instances shape={SHAPES.tuft} material={grass} items={TUFTS} />
      <Instances shape={SHAPES.flower} material={grass} items={FLOWERS} />
      <Instances shape={SHAPES.lily} material={leaves} items={LILIES} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} renderOrder={2}>
        <planeGeometry args={[13, 6.5]} />
        <meshBasicMaterial map={CHALK} transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </>
  )
}
