import { hash } from '../board/plants'
import { formOf, frameAt } from '../board/sheets'
import { trainerSize, trainerUrl } from '../board/trainerSheets'
import type { TrainerId } from '../data/trainers'
import { unitDef } from '../data/units'
import type { Unit } from '../game/types'

const CONFETTI = ['#ffcb1f', '#fffaea', '#e06848', '#7cc8f4', '#80c65c']
const PIECES = 80
/** 하나씩 뛰어내리는 간격과 떨어지는 시간(초) */
const [STEP, DROP] = [0.08, 0.26]

/** 떨어져 내려앉고, 그 뒤로 가끔 기뻐 뛴다. 땅에서 뜬 높이(도트)를 돌려준다. */
function hop(t: number, i: number): number {
  if (t < DROP) return 70 * (1 - (t / DROP) ** 2)
  const land = t - DROP
  if (land < 0.2) return 5 * Math.sin((land / 0.2) * Math.PI)
  const cheer = land - 0.5 - i * 0.37
  const beat = cheer % 2.6
  return cheer > 0 && beat < 0.5 ? 9 * Math.abs(Math.sin((beat / 0.25) * Math.PI)) : 0
}

/** 우승한 팀이 둥근 풀밭 위에 모이고 색종이가 내린다. 돌려주는 함수를 부르면 멈춘다. */
export function victoryScene(canvas: HTMLCanvasElement, units: Unit[], trainer: TrainerId, shinies: ReadonlySet<string>): () => void {
  const ctx = canvas.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const load = (src: string) => Object.assign(new Image(), { src })
  const coach = load(trainerUrl(trainer))
  const size = trainerSize(trainer)
  // 비싼 포켓몬일수록 트레이너 가까이에 선다.
  const team = units
    .filter((u) => u.pos.zone === 'board')
    .sort((a, b) => b.star * unitDef(b.defId).cost - a.star * unitDef(a.defId).cost)
    .map((u) => formOf(u.defId, u.star, shinies.has(u.defId)))
    .map(({ sheet, url }, i) => ({ sheet, image: load(url), side: (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1) }))
  const wide = Math.ceil(team.length / 2)
  let frame = 0
  let wait = 0
  let start = 0
  const oval = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color
    for (let y = -ry; y <= ry; y++) {
      const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2))
      ctx.fillRect(cx - half, cy + y, half * 2, 1)
    }
  }
  const draw = (now: number) => {
    start ||= now
    const time = calm ? 60 : (now - start) / 1000
    const dot = Math.max(1, Math.floor(Math.min(innerWidth / 426, innerHeight / 240)))
    const [w, h] = [Math.ceil(innerWidth / dot), Math.ceil(innerHeight / dot)]
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      canvas.style.width = `${w * dot}px`
    }
    ctx.clearRect(0, 0, w, h)
    const [cx, floor] = [Math.round(w / 2), Math.round(h * 0.69)]
    const gap = Math.min(42, (w / 2 - 34) / Math.max(1, wide))
    const reach = Math.round(gap * wide + 34)
    const paper = (from: number, to: number) => {
      if (calm) return
      for (let i = from; i < to; i++) {
        const fall = (time - 0.3 - hash(i, 1) * 4) * (24 + hash(i, 2) * 22)
        if (fall < 0) continue
        const y = fall % (h + 8)
        const x = (hash(i, 3) * w + Math.sin(time * 2 + i) * 7 + w) % w
        ctx.fillStyle = CONFETTI[i % CONFETTI.length]
        // 팔랑거리며 뒤집힌다.
        ctx.fillRect(Math.round(x), Math.round(y) - 4, 3, Math.sin(time * 6 + i * 2) > 0 ? 3 : 1)
      }
    }
    paper(0, PIECES * 0.7)
    oval(cx, floor + 7, reach, 15, '#14402f')
    oval(cx, floor + 3, reach, 15, '#4f9c4a')
    oval(cx, floor + 1, reach, 15, '#98d974')
    oval(cx, floor + 1, reach - 5, 12, '#78c462')
    const cast = (x: number, foot: number, half: number, up: number) => up < 40 && oval(x, foot, Math.round(half * (1 - up / 90)), 3, '#4f9c4a')
    // 바깥에 선 포켓몬이 뒤에 있으므로 먼저 그린다.
    for (let i = team.length - 1; i >= 0; i--) {
      const { sheet, image, side } = team[i]
      const t = time - 0.55 - i * STEP
      if (t < 0 || !image.naturalWidth) continue
      const [x, foot, up] = [cx + Math.round(side * gap), floor + 5 - Math.abs(side) * 2, calm ? 0 : Math.round(hop(t, i))]
      const c = frameAt(sheet, 'idle', 0, calm ? 0 : time + i * 0.37)
      cast(x, foot, 11, up)
      ctx.drawImage(image, c.x, c.y, c.w, c.h, x + Math.round(c.left), foot - Math.round(c.top) - up, c.w, c.h)
    }
    const t = time - 0.35
    if (t >= 0 && coach.naturalWidth) {
      const up = calm ? 0 : Math.round(hop(t, 1))
      cast(cx, floor + 9, 9, up)
      ctx.drawImage(coach, size.w, 0, size.w, size.h, cx - size.w / 2, floor + 11 - size.h - up, size.w, size.h)
    }
    paper(PIECES * 0.7, PIECES)
    // 움직임을 줄였을 때는 그림이 늦게 오거나 창이 바뀌는 것만 따라간다.
    if (calm) wait = window.setTimeout(draw, 500, 0)
    else frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(wait)
  }
}
