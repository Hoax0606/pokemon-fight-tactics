import { useFrame } from '@react-three/fiber'
import { useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { unitDef } from '../data/units'
import type { BattleEvent, TypeId } from '../game/types'
import { TYPE_COLORS } from './art'
import { type At, Particles, type ParticlesApi } from './Particles'
import type { UnitView } from './player'

export interface EffectsApi {
  play: (events: BattleEvent[], views: Map<number, UnitView>) => void
}

const FIELD: Record<Extract<BattleEvent, { k: 'field' }>['effect'], TypeId> = {
  firestorm: 'fire', tidal: 'water', tree: 'grass', freeze: 'ice',
}
const chest = (v: UnitView): At => ({ x: v.x, y: 0.7, z: v.z })
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

interface Props {
  max: number
  /** 흔들 대상. 움직임 줄이기 설정이면 흔들지 않는다. */
  world: React.RefObject<THREE.Group | null>
  ref: React.Ref<EffectsApi>
}

export function Effects({ max, world, ref }: Props) {
  const particles = useRef<ParticlesApi>(null)
  const flash = useRef<THREE.MeshBasicMaterial>(null)
  const shake = useRef(0)

  useImperativeHandle(ref, () => ({
    play(events, views) {
      const p = particles.current!
      for (const e of events) {
        if (e.k === 'field') {
          const type = FIELD[e.effect]
          for (const v of views.values()) if (v.alive && v.side !== e.side) p.burst(chest(v), type, 40, 1.6)
          if (!calm.matches) {
            flash.current!.color.set(TYPE_COLORS[type])
            flash.current!.opacity = 0.45
            shake.current = 0.16
          }
          continue
        }
        if (!('id' in e)) continue
        const v = views.get(e.id)
        if (!v) continue
        const def = unitDef(v.defId)
        const main = def.types[0]
        if (e.k === 'attack') {
          const target = views.get(e.target)
          if (!target) continue
          if (def.stats.range > 1) p.shoot(chest(v), chest(target), main, 7, 0.16)
          else if (!e.miss) p.burst(chest(target), main, 5, 0.7)
        } else if (e.k === 'cast') {
          p.burst(chest(v), main, 12, 1.1)
          for (const id of e.targets) {
            const target = views.get(id)
            if (!target) continue
            if (target !== v) p.shoot(chest(v), chest(target), main, 14, 0.2)
            p.burst(chest(target), main, 18, 1.3)
          }
        } else if (e.k === 'death') p.burst(chest(v), main, 22, 1.2)
        else if (e.k === 'revive') p.burst({ ...chest(v), y: 0.1 }, 'fairy', 30, 1.5)
      }
    },
  }))

  useFrame(({ clock }, dt) => {
    if (flash.current!.opacity > 0) flash.current!.opacity = Math.max(0, flash.current!.opacity - dt)
    flash.current!.visible = flash.current!.opacity > 0
    shake.current = Math.max(0, shake.current - dt * 0.4)
    world.current?.position.set(Math.sin(clock.elapsedTime * 55) * shake.current, 0, 0)
  })
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <planeGeometry args={[14.6, 12]} />
        <meshBasicMaterial ref={flash} transparent opacity={0} depthWrite={false} />
      </mesh>
      <Particles ref={particles} max={max} />
    </>
  )
}
