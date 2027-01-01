import { type ReactNode, useEffect, useRef } from 'react'
import { LobbyIcon } from './LobbyIcon'

/** 설정과 제작자 창. 초점 가두기, Esc 로 닫기, 닫은 뒤 초점 되돌리기는 브라우저의 dialog 가 한다. */
export function LobbyDialog({ title, className = '', describedBy, onClose, children }: { title: string; className?: string; describedBy?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} className={`settings ${className}`} onClose={onClose} aria-labelledby="dialog-title" aria-describedby={describedBy}>
      <div className="px">
        <div className="px2">
          <header>
            <h2 id="dialog-title">{title}</h2>
            <button className="close" onClick={() => ref.current?.close()} aria-label="닫기">
              <LobbyIcon name="close" width={20} />
            </button>
          </header>
          <div className="dialog-body">{children}</div>
        </div>
      </div>
    </dialog>
  )
}
