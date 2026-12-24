import { Component, type ReactNode } from 'react'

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
        <p>인터넷 연결을 확인하고 다시 불러오세요. 이어한 뒤에도 반복되면 새 게임을 시작하세요.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          다시 불러오기
        </button>
      </main>
    )
  }
}
