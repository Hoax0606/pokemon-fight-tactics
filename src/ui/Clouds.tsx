import { useEffect, useRef } from 'react'
import { hash } from '../board/plants'

/** 화면의 절반을 넘게 덮는 구름 한 장(도트) */
const [W, H] = [320, 180]
const TONES = ['#c9e2f1', '#e6f3fa', '#ffffff']

function paint(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!
  g.fillStyle = TONES[1]
  g.fillRect(0, 0, W - 40, H)
  // 위에서부터 겹쳐 아래 구름의 둥근 머리가 위 구름의 그늘 앞에 온다.
  for (let row = 0; row < 9; row++)
    for (let i = 0; i < 9; i++) {
      const r = 16 + hash(i, row) * 13
      const [cx, cy] = [i * 33 + hash(row, i + 40) * 22 - 4, row * 24 - 6 + hash(i + 9, row) * 14]
      for (let y = -Math.floor(r); y <= r; y++) {
        const half = Math.floor(Math.sqrt(r * r - y * y))
        g.fillStyle = TONES[y > r * 0.5 ? 0 : y > 0 ? 1 : 2]
        g.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2, 1)
      }
    }
}

/** 다른 사람의 맵으로 옮겨 볼 때 양쪽에서 모였다가 걷히는 구름 */
export function Clouds({ shut }: { shut: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current!.querySelectorAll('canvas').forEach(paint), [])
  return (
    <div ref={box} className="clouds" data-shut={shut} aria-hidden="true">
      <i>
        <canvas width={W} height={H} />
      </i>
      <i>
        <canvas width={W} height={H} />
      </i>
    </div>
  )
}
