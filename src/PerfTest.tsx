import { GOODS } from './data/shop'
import { useEffect, useMemo, useRef, useState } from 'react'
import { PERSONALITIES } from './ai/personalities'
import Board from './board/Board'
import type { InterestProps } from './board/Interest'
import { CONFIG } from './data/config'
import { UNITS } from './data/units'
import { createMatch } from './game/match'
import type { BattleEvent, Fight, Star } from './game/types'
import { playAiTurns, proceed } from './session'

const WARMUP = 1500
const MEASURE = 10_000
const PER_SIDE = 15
const TRAINERS = [{ key: 0, look: 'boy', hp: 80, mine: true }, { key: 1, look: 'professor', hp: 60 }] as const
const INTEREST: InterestProps = { who: [0, 1], mine: 5, foe: 3, onHover: () => {} }

const FIELDS = ['firestorm', 'tree', 'freeze', 'tidal'] as const

/** ?shiny 면 내 편을 파는 이로치로 채운다. */
const SHINY = location.search.includes('shiny') ? GOODS.filter((g) => g.kind === 'shiny').map((g) => g.id.slice(6)) : null
const SHINIES = new Set(SHINY)

/** 30마리가 쉬지 않고 공격하고 적 5마리씩 맞히는 기술을 쓰며 2초마다 전장 시너지(불비, 나무, 얼음, 해일)가 차례로 터지는 전투. 아무도 쓰러지지 않는다. */
function stressFight(): Fight {
  const events: BattleEvent[] = Array.from({ length: PER_SIDE * 2 }, (_, id) => {
    const a = id < PER_SIDE
    const n = id % PER_SIDE
    const row = Math.floor(n / 7)
    return {
      t: 0, k: 'spawn', id, side: a ? 'a' : 'b', defId: a && SHINY ? SHINY[n % SHINY.length] : UNITS[id * 2].id, star: ((id % 3) + 1) as Star,
      at: { r: a ? 4 + row : 3 - row, c: n % 7 }, hp: 1000, scale: 1, clone: false, items: [],
    }
  })
  const end = ((WARMUP + MEASURE) / 1000 + 6) * CONFIG.tickRate
  for (let t = 1; t < end; t++) {
    for (let id = 0; id < PER_SIDE * 2; id++) {
      const target = (id + PER_SIDE) % (PER_SIDE * 2)
      if ((t + id * 3) % 15 === 0) {
        events.push({ t, k: 'attack', id, target, miss: false })
        events.push({ t, k: 'hp', id: target, hp: 300 + ((t * 37 + id * 91) % 700), shield: 0, delta: -50, crit: false, by: { from: id, cause: 'attack', kind: 'physical', amount: 50 } })
      }
      if ((t + id * 7) % 60 === 0) events.push({ t, k: 'cast', id, targets: [0, 1, 2, 3, 4].map((n) => (id < PER_SIDE ? PER_SIDE : 0) + ((id + n) % PER_SIDE)) })
    }
    // 적이 1초 묶여 덩굴이나 얼음이 붙어 있다가 풀린다.
    if (t % 60 === 0) {
      for (let id = 0; id < PER_SIDE * 2; id++) events.push({ t, k: 'status', id, status: 'stun', on: true })
      for (const side of ['a', 'b'] as const) events.push({ t, k: 'field', effect: FIELDS[(t / 60) % FIELDS.length], side })
    }
    if (t % 60 === 30) for (let id = 0; id < PER_SIDE * 2; id++) events.push({ t, k: 'status', id, status: 'stun', on: false })
  }
  events.push({ t: end, k: 'end', winner: 'draw' })
  return { a: 0, b: 1, ghost: false, seed: 0, teams: { a: [], b: [] }, gifts: [], result: { winner: 'draw', survivors: { a: 15, b: 15 }, ticks: end, events } }
}

/** AI 8명 판의 20라운드부터 한 번에 걸린 가장 긴 시간(ms). 전투는 게임처럼 하나씩 나눠 계산한다 (useMatch.ts). */
function worstProceed(): number {
  const names = PERSONALITIES.map((p) => p.name)
  let s = playAiTurns(createMatch(1, [...names, names[0]]))
  let worst = 0
  while (s.phase !== 'over') {
    const { round } = s
    const time = <T,>(run: () => T): T => {
      const from = performance.now()
      const made = run()
      if (round >= 20) worst = Math.max(worst, performance.now() - from)
      return made
    }
    s = time(() => proceed(s))
    for (const f of s.fights) time(() => f.result)
  }
  return worst
}

function gpuName(): string {
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '알 수 없음'
}

export default function PerfTest() {
  const fight = useMemo(stressFight, [])
  const drawn = useRef(false)
  const [result, setResult] = useState<Record<string, string | number> | null>(null)
  const quality = (['high', 'low'] as const).find((q) => location.search.includes(q)) ?? 'auto'

  useEffect(() => {
    const frames: number[] = []
    let start = performance.now()
    let last = start
    let hidden = false
    let raf = requestAnimationFrame(function tick(now) {
      hidden ||= document.hidden
      // 보드를 만드는 동안의 멈춤은 불러오기에 들어간다. 보드가 그려진 뒤부터 센다.
      if (!drawn.current) start = now
      if (last - start > WARMUP) frames.push(now - last)
      last = now
      if (now - start < WARMUP + MEASURE) {
        raf = requestAnimationFrame(tick)
        return
      }
      const sorted = frames.toSorted((a, b) => b - a)
      const slowest = sorted.slice(0, Math.max(1, Math.round(frames.length / 100)))
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
      const canvas = document.querySelector('canvas')!
      setResult({
        '평균 fps': (1000 / mean(frames)).toFixed(1),
        '가장 느린 1% fps': (1000 / mean(slowest)).toFixed(1),
        '가장 긴 프레임(ms)': sorted[0].toFixed(1),
        '50ms 이상 횟수': sorted.filter((ms) => ms >= 50).length,
        '한 단계 진행 최대(ms)': worstProceed().toFixed(1),
        '화질 배율': (canvas.width / canvas.clientWidth).toFixed(2),
        '그린 크기': `${canvas.width}×${canvas.height}`,
        그래픽: gpuName(),
        ...(hidden && { 주의: '측정 중에 탭이 숨겨져 믿을 수 없습니다. 새로고침해 다시 재세요.' }),
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="perf">
      <Board map={new URLSearchParams(location.search).get('map') ?? undefined} shinies={SHINIES} units={[]} fight={fight} speed={1} quality={quality} selected={null} onSelect={() => {}} interest={INTEREST} trainers={TRAINERS} onDone={() => {}} onDrawn={() => { drawn.current = true }} />
      <dl id="perf-result" data-done={!!result}>
        {result ? (
          Object.entries(result).map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))
        ) : (
          <div>
            <dt>약 12초 동안 재고 있습니다. 이 탭을 그대로 두세요.</dt>
          </div>
        )}
      </dl>
    </div>
  )
}
