import { useEffect, useRef, useState } from 'react'
import { preload } from '../preload'
import logo from './logo.png'
import { runScene } from './runScene'

/** 게임을 켤 때 한 번 나온다. leaving 이면 뒤에 다음 화면이 있고 서서히 걷힌다. */
export function Loading({ leaving, onReady }: { leaving: boolean; onReady: () => void }) {
  const [part, setPart] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ready = useRef(onReady)
  useEffect(() => {
    let live = true
    void preload((p) => live && setPart(p)).then(() => live && ready.current())
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    try {
      return runScene(canvas.current!)
    } catch {
      // 장식이라 못 그려도 로딩은 계속한다.
    }
  }, [])
  const percent = Math.round(part * 100)
  return (
    <div className="boot run" data-leaving={leaving}>
      <canvas ref={canvas} aria-hidden="true" />
      <img src={logo} alt="Pokemon Fight Tactics" />
      <div className="run-bar" style={{ '--part': part } as React.CSSProperties}>
        <span>포켓몬을 부르는 중</span>
        <b>{percent}%</b>
        <div role="progressbar" aria-label="게임 불러오기" aria-valuenow={percent}>
          <i />
        </div>
      </div>
    </div>
  )
}
