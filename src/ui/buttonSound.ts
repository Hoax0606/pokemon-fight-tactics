import { playUi } from '../sound'

const BUTTON = 'button:not(:disabled, [aria-disabled="true"]), a[href], summary, label:has(input)'
const buttonAt = (t: EventTarget | null) => (t instanceof Element ? t.closest(BUTTON) : null)

/** 단추에 마우스를 올리거나 누르면 소리가 난다. volume 은 그때의 효과음 크기 */
export function buttonSound(volume: () => number): () => void {
  let over: Element | null = null
  let last = -Infinity
  const hover = (e: PointerEvent) => {
    const at = e.pointerType === 'mouse' ? buttonAt(e.target) : null
    if (at !== over && at) playUi('hover', volume())
    over = at
  }
  const click = (e: MouseEvent) => {
    // 이름표를 누르면 그 안의 입력 칸에서도 한 번 더 눌린다.
    if (!buttonAt(e.target) || e.timeStamp - last < 40) return
    last = e.timeStamp
    playUi('click', volume())
  }
  addEventListener('pointerover', hover, { capture: true, passive: true })
  addEventListener('click', click, { capture: true, passive: true })
  return () => {
    removeEventListener('pointerover', hover, { capture: true })
    removeEventListener('click', click, { capture: true })
  }
}
