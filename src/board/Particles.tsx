import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { TypeId } from '../game/types'
import { TYPE_COLORS } from './art'

export interface At {
  x: number
  y: number
  z: number
}
export interface ParticlesApi {
  /** 한곳에서 사방으로 터진다. */
  burst: (at: At, type: TypeId, count: number, power?: number) => void
  /** from에서 to로 날아간다. */
  shoot: (from: At, to: At, type: TypeId, count: number, seconds: number) => void
}

const FLOATS = { aPos: 3, aVel: 3, aColor: 3, aLife: 4 } as const
const colors = new Map(Object.entries(TYPE_COLORS).map(([t, c]) => [t as TypeId, new THREE.Color(c)]))
const spread = () => Math.random() * 2 - 1

/** 입자 하나의 값은 태어날 때 한 번만 쓰고, 움직임은 GPU가 uTime으로 계산한다. */
export function Particles({ max, ref }: { max: number; ref: React.Ref<ParticlesApi> }) {
  const head = useRef(0)
  const clock = useRef(0)
  const { size, camera } = useThree()
  const dpr = useThree((s) => s.viewport.dpr)
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    for (const [name, n] of Object.entries(FLOATS))
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('position', geometry.attributes.aPos)
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false, // 기울어진 유닛 그림에 가리지 않게 한다.
      uniforms: { uTime: { value: 0 }, uPixels: { value: 1 } },
      vertexShader: `
        attribute vec3 aPos, aVel, aColor;
        attribute vec4 aLife; // 시작, 수명, 크기, 중력
        uniform float uTime, uPixels;
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          float age = uTime - aLife.x;
          float k = age / max(aLife.y, 0.001);
          vLeft = (k < 0.0 || k >= 1.0) ? 0.0 : 1.0 - k;
          vColor = aColor;
          vec3 p = aPos + aVel * age - vec3(0.0, 0.5 * aLife.w * age * age, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          gl_PointSize = vLeft > 0.0 ? aLife.z * uPixels * (0.4 + 0.6 * vLeft) / gl_Position.w : 0.0;
          if (vLeft <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(mix(vColor, vec3(1.0), smoothstep(0.25, 0.0, d) * 0.7), min(1.0, vLeft * 2.0));
          #include <colorspace_fragment>
        }`,
    })
    return { geometry, material }
  }, [max])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useImperativeHandle(ref, () => {
    const attr = (name: keyof typeof FLOATS) => geometry.getAttribute(name) as THREE.BufferAttribute
    const emit = (p: At, v: At, type: TypeId, life: number, size: number, gravity: number, delay = 0) => {
      const i = head.current
      head.current = (i + 1) % max
      const c = colors.get(type)!
      attr('aPos').setXYZ(i, p.x, p.y, p.z)
      attr('aVel').setXYZ(i, v.x, v.y, v.z)
      attr('aColor').setXYZ(i, c.r, c.g, c.b)
      attr('aLife').setXYZW(i, clock.current + delay, life, size, gravity)
      for (const [name, n] of Object.entries(FLOATS)) attr(name as keyof typeof FLOATS).addUpdateRange(i * n, n)
    }
    const flush = () => {
      for (const name of Object.keys(FLOATS) as (keyof typeof FLOATS)[]) attr(name).needsUpdate = true
    }
    // 낮은 화질에서는 개수를 상한에 맞춰 줄인다.
    const scaled = (n: number) => Math.max(1, Math.round(n * Math.min(1, max / 2000)))
    return {
      burst(at, type, count, power = 1) {
        for (let i = 0; i < scaled(count); i++) {
          const v = { x: spread() * 1.5 * power, y: (0.7 + Math.random() * 1.5) * power, z: spread() * 1.5 * power }
          emit(at, v, type, 0.35 + Math.random() * 0.35, 0.16 + Math.random() * 0.16, 4)
        }
        flush()
      },
      shoot(from, to, type, count, seconds) {
        const v = { x: (to.x - from.x) / seconds, y: (to.y - from.y) / seconds, z: (to.z - from.z) / seconds }
        const n = scaled(count)
        for (let i = 0; i < n; i++) emit(from, v, type, seconds, 0.4 - (0.25 * i) / n, 0, i * 0.018)
        flush()
      },
    }
  }, [geometry, max])

  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1)
    material.uniforms.uTime.value = clock.current
    // 원근 투영에서 길이 1이 차지하는 픽셀 수
    material.uniforms.uPixels.value = (size.height * dpr) / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
  })
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
}
