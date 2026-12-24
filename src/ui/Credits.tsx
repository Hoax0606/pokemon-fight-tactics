import { useEffect, useRef } from 'react'
import { CREDITS } from '../data/credits'
import { unitDef } from '../data/units'
import { PixelIcon } from './PixelIcon'

export function Credits({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} className="settings credits" onClose={onClose} aria-labelledby="credits-title">
      <header>
        <h2 id="credits-title">그림 제작자</h2>
        <button className="btn square" onClick={() => ref.current?.close()} aria-label="닫기">
          <PixelIcon name="close" />
        </button>
      </header>
      <p>
        포켓몬 그림은{' '}
        <a href="https://sprites.pmdcollab.org/" target="_blank" rel="noreferrer">
          PMDCollab
        </a>
        에서 가져와 게임에 맞게 자르고 모았습니다. 이용 조건은{' '}
        <a href="https://creativecommons.org/licenses/by-nc/4.0/deed.ko" target="_blank" rel="noreferrer">
          CC BY-NC 4.0
        </a>
        과{' '}
        <a href="https://github.com/PMDCollab/SpriteCollab" target="_blank" rel="noreferrer">
          PMDCollab 조건
        </a>
        입니다. CHUNSOFT라고 적힌 것은 원작 게임의 그림이며, 위 조건으로 허락받은 것이 아닙니다.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">포켓몬</th>
            <th scope="col">제작자</th>
            <th scope="col">이용 조건</th>
          </tr>
        </thead>
        <tbody>
          {CREDITS.map((c) => (
            <tr key={c.defId}>
              <td>{[...new Set(unitDef(c.defId).names)].join(', ')}</td>
              <td>{c.authors.join(', ')}</td>
              <td>{c.license}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </dialog>
  )
}
