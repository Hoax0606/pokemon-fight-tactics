const COLORS = ['#ffcb1f', '#fffaea', '#ffcb1f', '#7ce0cc']
const PIECES = 8

/** 단추를 누른 자리에서 도트 조각이 튄다. 창(dialog) 위에도 보이도록 브라우저의 맨 위층에 띄운다. */
export function clickSpark(): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || calm.matches || !(e.target instanceof Element)) return
      if (!e.target.closest('button:not(:disabled, [aria-disabled="true"]), label, summary')) return
      const box = document.createElement('div')
      box.className = 'spark'
      box.setAttribute('aria-hidden', 'true')
      box.popover = 'manual'
      box.style.translate = `${e.clientX}px ${e.clientY}px`
      for (let i = 0; i < PIECES; i++) {
        const angle = ((i + 0.5) / PIECES) * Math.PI * 2
        const far = i % 2 ? 20 : 30
        const piece = box.appendChild(document.createElement('i'))
        piece.style.background = COLORS[i % COLORS.length]
        piece.animate([{ translate: `${Math.cos(angle) * 8}px ${Math.sin(angle) * 8}px` }, { translate: `${Math.cos(angle) * far}px ${Math.sin(angle) * far}px`, scale: 0.4 }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })
      }
      document.body.append(box)
      box.showPopover?.()
      setTimeout(() => box.remove(), 260)
    },
    { capture: true, passive: true },
  )
}
