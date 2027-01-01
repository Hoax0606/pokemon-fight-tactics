import { useEffect, useRef } from 'react'
import { formOf, frameAt } from '../board/sheets'
import type { Star } from '../game/types'

/** 도트 하나의 크기(px) */
const DOT = 3

/** 앞을 보고 서서 움직이는 포켓몬 */
export function Sprite({ defId, star, shiny }: { defId: string; star: Star; shiny?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { sheet, url } = formOf(defId, star, shiny)
  const [, , w, h] = sheet.idle.rows[0]
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const image = new Image()
    let [time, timer] = [0, 0]
    const draw = () => {
      const { x, y } = frameAt(sheet, 'idle', 0, time)
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(image, x, y, w, h, 0, 0, w, h)
    }
    image.onload = () => {
      draw()
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      timer = window.setInterval(() => {
        time += 0.08
        draw()
      }, 80)
    }
    image.src = url
    return () => {
      image.onload = null
      clearInterval(timer)
    }
  }, [url, sheet, w, h])
  return <canvas ref={ref} className="sprite" width={w} height={h} style={{ width: w * DOT, height: h * DOT }} aria-hidden="true" />
}
