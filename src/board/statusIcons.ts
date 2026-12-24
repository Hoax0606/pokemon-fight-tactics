import * as THREE from 'three'
import type { Status } from '../game/types'

/** 앞에 있는 상태부터 하나만 보여 준다. */
export const STATUS_ORDER: Status[] = ['stun', 'invuln', 'taunt', 'root', 'burn', 'poison', 'slow', 'immune']

const SHAPES: Record<Status, { color: string; path: string }> = {
  stun: { color: '#f0c02c', path: 'M36 8 14 36h14l-6 20 26-30H33z' },
  root: { color: '#4f9e4a', path: 'M29 58V34C16 34 10 26 10 14c12 0 19 5 22 13 3-10 10-16 22-16 0 14-7 22-19 23v24z' },
  taunt: { color: '#e0453a', path: 'M26 6h12l-3 32h-6zM26 44h12v12H26z' },
  invuln: { color: '#ffffff', path: 'M32 8 52 15v16c0 13-9 21-20 26C21 52 12 44 12 31V15z' },
  burn: { color: '#e8643c', path: 'M34 6c2 12 16 18 16 32a18 18 0 0 1-36 0c0-8 5-12 8-18 2 4 4 6 7 7 2-7 1-13 5-21z' },
  poison: { color: '#9b55b0', path: 'M32 6c9 14 18 22 18 33a18 18 0 0 1-36 0C14 28 23 20 32 6z' },
  slow: { color: '#74cbd6', path: 'M12 12 32 28 52 12v14L32 42 12 26zM12 32 32 48 52 32v12L32 60 12 44z' },
  immune: { color: '#ea9ac6', path: 'M32 8 52 15v16c0 13-9 21-20 26C21 52 12 44 12 31V15zM29 20v9h-9v6h9v9h6v-9h9v-6h-9v-9z' },
}
const made = new Map<Status, THREE.Material>()

export function statusMaterial(status: Status): THREE.Material {
  let material = made.get(status)
  if (!material) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const path = new Path2D(SHAPES[status].path)
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#14312c'
    ctx.stroke(path)
    ctx.fillStyle = SHAPES[status].color
    ctx.fill(path, 'evenodd')
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    material = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false })
    made.set(status, material)
  }
  return material
}
