interface View {
  /** 지금까지 사람이 확대한 배율 */
  zoom: number
  width: number
  dpr: number
}

/** 브라우저의 확대(Ctrl +) 배율. 확대하면 화소 밀도가 커진 만큼 창의 너비가 줄어든다. 둘 중 하나만 바뀌면 창 크기나 모니터가 바뀐 것이다.
    shortcut: 확대한 채로 열거나 새로고침하면 그때를 1 로 본다. 브라우저가 확대 배율을 알려 주면 그것을 쓴다. */
export function browserZoom(last: View, width: number, dpr: number): number {
  const grown = dpr / last.dpr
  const shrunk = last.width / width
  return grown !== 1 && Math.abs(shrunk / grown - 1) < 0.02 ? last.zoom * grown : last.zoom
}
