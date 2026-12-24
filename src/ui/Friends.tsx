import { PixelIcon } from './PixelIcon'

/** 로비 오른쪽 위의 친구 창. 온라인 서버가 생기기 전까지는 늘 비어 있다. */
export function Friends() {
  return (
    <aside className="friends" aria-labelledby="friends-title">
      <h2 id="friends-title">친구</h2>
      <PixelIcon name="friends" />
      <p>아직 친구가 없습니다</p>
      <button disabled>친구 추가 (준비 중)</button>
    </aside>
  )
}
