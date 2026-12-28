import { useFrame } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CELL, GLYPHS, type HitNumber, HitStack, LANES, LIFE, glyphArt } from './hits'
import type { UnitView } from './player'
import { calm } from './UnitSprite'

export interface HitNumbersApi {
  show: (numbers: HitNumber[], views: Map<number, UnitView>) => void
  clear: () => void
}

/** 한꺼번에 떠 있을 수 있는 글자 수. 넘으면 오래된 것부터 지운다. */
const MAX = 256
/** 아이템을 든 유닛은 체력바가 올라가므로 숫자도 그만큼 위에서 시작한다(글자의 px). */
const GEAR_LIFT = 7
const drawing = new THREE.Vector2()
const color = new THREE.Color()

/** 맞은 만큼, 회복한 만큼의 숫자. 글자마다 태어날 때 한 번만 쓰고 움직임은 GPU가 계산해 한 번에 그린다. */
export function HitNumbers({ ref }: { ref: React.Ref<HitNumbersApi> }) {
  const clock = useRef(0)
  const head = useRef(0)
  const stack = useRef<HitStack>(null)
  stack.current ??= new HitStack()
  const { geometry, material, attrs } = useMemo(() => {
    const geometry = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    geometry.index = quad.index
    geometry.setAttribute('position', quad.attributes.position)
    const attr = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage)
    const attrs = { aAt: attr(3), aColor: attr(3), aGlyph: attr(4), aBorn: attr(1) }
    attrs.aBorn.array.fill(-LIFE)
    for (const [name, a] of Object.entries(attrs)) geometry.setAttribute(name, a)
    geometry.instanceCount = MAX
    const art = new THREE.DataTexture(glyphArt(), CELL[0] * GLYPHS.length, CELL[1])
    art.needsUpdate = true
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uScreen: { value: new THREE.Vector2(1, 1) }, uArt: { value: art }, uRise: { value: calm.matches ? 0 : 14 } },
      vertexShader: `
        attribute vec3 aAt, aColor;
        attribute vec4 aGlyph; // 가운데에서 벗어난 x, y, 글자, 급소면 1
        attribute float aBorn;
        uniform float uTime, uRise;
        uniform vec2 uScreen;
        varying vec2 vPx;
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          float k = (uTime - aBorn) / ${LIFE.toFixed(2)};
          vLeft = 1.0 - k;
          if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vColor = aColor;
          vec2 cell = vec2(${CELL.map((n) => n.toFixed(1)).join()});
          vPx = vec2(position.x + 0.5, 0.5 - position.y) * cell + vec2(aGlyph.z * cell.x, 0.0);
          // 도트가 번지지 않게 화면 픽셀에 맞춘다. 720 보다 작게 그릴 때는 함께 줄인다.
          float size = uScreen.y < 720.0 ? uScreen.y / 360.0 : floor(uScreen.y / 480.0 + 0.5);
          // 급소는 뜨는 순간에만 한 단계 크다.
          if (aGlyph.w > 0.5 && k < 0.18 && uRise > 0.0) size += 1.0;
          vec4 at = projectionMatrix * modelViewMatrix * vec4(aAt, 1.0);
          float rise = uRise * (1.0 - (1.0 - k) * (1.0 - k));
          vec2 mid = floor((at.xy / at.w * 0.5 + 0.5) * uScreen + vec2(aGlyph.x, aGlyph.y + rise) * size + 0.5);
          gl_Position = vec4((mid + vec2(position.x + 0.5, position.y + 0.5) * cell * size) / uScreen * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uArt;
        varying vec2 vPx;
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          vec4 c = texelFetch(uArt, ivec2(floor(vPx)), 0);
          if (c.a < 0.5) discard;
          gl_FragColor = vec4(mix(vec3(0.007, 0.008, 0.014), vColor, c.r), min(1.0, vLeft * 4.0));
          #include <colorspace_fragment>
        }`,
    })
    return { geometry, material, attrs }
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.uniforms.uArt.value.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useImperativeHandle(ref, () => ({
    show(numbers, views) {
      if (!numbers.length) return
      for (const number of numbers) {
        const v = views.get(number.id)
        if (!v) continue
        const shown = stack.current!.add(number, clock.current)
        const { text, color: hex, crit, born, lane, glyphs } = shown
        // 더한 숫자는 앞서 띄운 글자를 지우고 그 자리에 다시 쓴다.
        for (const n of glyphs) attrs.aBorn.setX(n, -LIFE)
        glyphs.length = 0
        const [x, low] = LANES[lane]
        const y = low + (v.items.length ? GEAR_LIFT : 0)
        color.set(hex)
        // 글자 사이는 테두리를 한 줄 겹친다.
        const step = CELL[0] - 1
        for (let i = 0; i < text.length; i++) {
          const n = head.current
          head.current = (n + 1) % MAX
          glyphs.push(n)
          attrs.aAt.setXYZ(n, v.x, 0.55, v.z)
          attrs.aColor.setXYZ(n, color.r, color.g, color.b)
          attrs.aGlyph.setXYZW(n, x + (i - text.length / 2) * step, y, GLYPHS.indexOf(text[i]), crit ? 1 : 0)
          attrs.aBorn.setX(n, born)
        }
      }
      for (const a of Object.values(attrs)) a.needsUpdate = true
    },
    clear() {
      stack.current!.clear()
      attrs.aBorn.array.fill(-LIFE)
      attrs.aBorn.needsUpdate = true
    },
  }), [attrs])

  useFrame(({ gl }, dt) => {
    clock.current += Math.min(dt, 0.1)
    material.uniforms.uTime.value = clock.current
    material.uniforms.uScreen.value.copy(gl.getDrawingBufferSize(drawing))
  })
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={12} raycast={() => null} />
}
