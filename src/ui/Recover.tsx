import { Component, type ReactNode } from 'react'
import { clearMatch, loadMatch } from '../save/save'

/** 파일을 받지 못했거나 예상 못 한 오류가 나면 빈 화면 대신 안내를 보여 준다. */
export class Recover extends Component<{ children: ReactNode; /** 장식이 깨졌을 때 안내 대신 보여 줄 것 */ fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback
    return (
      <main className="start" role="alert">
        <h1>문제가 생겨 게임을 멈췄습니다</h1>
        <p>인터넷 연결을 확인하고 다시 불러오세요. 하던 판이 있으면 그 판으로 다시 접속합니다.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          다시 불러오기
        </button>
        {/* 판 자체가 깨졌으면 다시 접속해도 또 멈추므로 빠져나갈 길을 둔다. */}
        {typeof loadMatch() === 'object' && (
          <button
            className="btn"
            onClick={() => {
              if (!confirm('이 판은 끝나고 되돌릴 수 없습니다. 기권할까요?')) return
              clearMatch()
              location.reload()
            }}
          >
            기권하고 처음 화면으로
          </button>
        )}
      </main>
    )
  }
}
