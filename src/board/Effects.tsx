import { useFrame } from '@react-three/fiber'
import { useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import type { BattleEvent, TypeId } from '../game/types'
import { TYPE_COLORS } from './art'
import { attackScene } from './attackScenes'
import { type At, Particles, type ParticlesApi } from './Particles'
import { HitNumbers, type HitNumbersApi } from './HitNumbers'
import { evolveScene, levelScene, splitScene, synergyScene, tidalScene } from './evolve'
import { hitNumbers } from './hits'
import type { UnitView } from './player'
import { SkillFx, type SkillFxApi } from './SkillFx'
import { windUp } from './skillScenes'
import { sceneOf, targetsOf } from './ultimateScenes'
import { calm } from './UnitSprite'

export interface EffectsApi {
  /** tick 은 전투 시계다. 뒤이은 장면을 때맞춰 그리는 데 쓴다. */
  play: (events: BattleEvent[], views: Map<number, UnitView>, tick: number) => void
  /** seconds 초 뒤에 기술을 쓸 유닛이 힘을 모은다. */
  wind: (v: UnitView, seconds: number) => void
  /** 별이 오른 유닛이 진화한다. */
  evolve: (v: UnitView) => void
  /** 시너지 단계가 오른 타입의 포켓몬들 */
  synergy: (team: UnitView[], type: TypeId, top: boolean) => void
  levelUp: () => void
  /** 원본에게서 갈라져 나오는 분신 */
  split: (v: UnitView) => void
  /** 이긴 쪽이 진 트레이너에게 던지는 빛. big 은 이긴 트레이너가 던지는 큰 것이다. */
  hurl: (from: At, to: At, type: TypeId, big: boolean, seconds: number) => void
  /** 그 빛이 맞거나 구체가 열리며 터진다. */
  pop: (at: At, type: TypeId, big: boolean) => void
}

const FIELD: Record<Extract<BattleEvent, { k: 'field' }>['effect'], TypeId> = {
  firestorm: 'fire', tidal: 'water', tree: 'grass', freeze: 'ice',
}
const chest = (v: UnitView): At => ({ x: v.x, y: 0.4, z: v.z })

interface Props {
  max: number
  /** 흔들 대상. 움직임 줄이기 설정이면 흔들지 않는다. */
  world: React.RefObject<THREE.Group | null>
  ref: React.Ref<EffectsApi>
}

export function Effects({ max, world, ref }: Props) {
  const particles = useRef<ParticlesApi>(null)
  const skills = useRef<SkillFxApi>(null)
  const numbers = useRef<HitNumbersApi>(null)
  const flash = useRef<THREE.MeshBasicMaterial>(null)
  const shake = useRef(0)
  /** 번쩍임이 1초에 옅어지는 양 */
  const fade = useRef(1)
  const queue = useRef<{ views: Map<number, UnitView> | null; list: { tick: number; run: () => void }[] }>({ views: null, list: [] })

  useImperativeHandle(ref, () => ({
    wind(v, seconds) {
      if (v.alive) windUp(skills.current!, sceneOf(v), v, seconds)
    },
    evolve: (v) => evolveScene(skills.current!, v),
    synergy: (team, type, top) => synergyScene(skills.current!, team, type, top),
    levelUp: () => levelScene(skills.current!),
    split: (v) => splitScene(skills.current!, v),
    hurl(from, to, type, big, seconds) {
      skills.current!.add('orb', type, from, { life: seconds, w: big ? 1.1 : 0.6, to, arc: big ? 1.6 : 0.9 })
      particles.current!.shoot(from, to, type, big ? 16 : 6, seconds)
    },
    pop(at, type, big) {
      skills.current!.add('burst', type, at, { life: 0.3, w: big ? 2.2 : 1.2 })
      particles.current!.burst(at, type, big ? 26 : 8, big ? 1.6 : 1)
    },
    play(events, views, tick) {
      // 보는 전투가 바뀌면 앞 전투의 장면은 버린다.
      if (queue.current.views !== views) {
        queue.current = { views, list: [] }
        skills.current!.clear()
        numbers.current!.clear()
        flash.current!.opacity = shake.current = 0
      }
      const { list } = queue.current
      for (let i = list.length - 1; i >= 0; i--) if (list[i].tick <= tick) list.splice(i, 1)[0].run()
      numbers.current!.show(hitNumbers(events), views)
      const p = particles.current!
      for (const e of events) {
        if (e.k === 'field') {
          const type = FIELD[e.effect]
          for (const v of views.values()) if (v.alive && v.side !== e.side) p.burst(chest(v), type, 40, 1.6)
          if (e.effect === 'tidal' && !calm.matches) tidalScene(skills.current!, e.side === 'a')
          if (!calm.matches) {
            flash.current!.color.set(TYPE_COLORS[type])
            flash.current!.opacity = 0.45
            fade.current = 1
            shake.current = 0.16
          }
          continue
        }
        if (!('id' in e)) continue
        const v = views.get(e.id)
        if (!v) continue
        const main = unitDef(v.defId).types[0]
        const scene = sceneOf(v)
        if (e.k === 'attack') {
          const target = views.get(e.target)
          if (target) attackScene(skills.current!, v, target, !e.miss)
        } else if (e.k === 'cast' && scene) {
          const targets = targetsOf(e, v, views)
          const draw = e.again && scene.again ? scene.again : scene.hit
          draw({
            fx: skills.current!,
            me: v,
            foes: targets.filter((t) => t.side !== v.side),
            allies: targets.filter((t) => t.side === v.side),
            after: (seconds, run) => void list.push({ tick: e.t + seconds * CONFIG.tickRate, run }),
          })
          if (calm.matches) continue
          if (scene.shake) shake.current = Math.max(shake.current, scene.shake)
          // 힘을 모으는 동안 맵이 어두워지고, 터질 때 기술 색으로 번쩍인다.
          if (scene.flash) {
            flash.current!.color.set(e.again ? TYPE_COLORS[scene.flash] : '#0d0a1e')
            flash.current!.opacity = e.again ? 0.5 : 0.7
            fade.current = e.again ? 1 : 0.25
          }
        } else if (e.k === 'cast') {
          p.burst(chest(v), main, 12, 1.1)
          for (const id of e.targets) {
            const target = views.get(id)
            if (!target) continue
            if (target !== v) p.shoot(chest(v), chest(target), main, 14, 0.2)
            p.burst(chest(target), main, 18, 1.3)
          }
        } else if (e.k === 'gear') p.burst(chest(v), 'electric', 18, 1.2)
        else if (e.k === 'death') p.burst(chest(v), main, 22, 1.2)
        else if (e.k === 'revive') p.burst({ ...chest(v), y: 0.1 }, 'fairy', 30, 1.5)
      }
    },
  }))

  useFrame(({ clock }, dt) => {
    if (flash.current!.opacity > 0) flash.current!.opacity = Math.max(0, flash.current!.opacity - dt * fade.current)
    flash.current!.visible = flash.current!.opacity > 0
    shake.current = Math.max(0, shake.current - dt * 0.4)
    world.current?.position.set(Math.sin(clock.elapsedTime * 55) * shake.current, 0, 0)
  })
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial ref={flash} transparent opacity={0} depthWrite={false} />
      </mesh>
      <SkillFx ref={skills} />
      <Particles ref={particles} max={max} />
      <HitNumbers ref={numbers} />
    </>
  )
}
