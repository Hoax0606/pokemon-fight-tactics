import { Component, type ReactNode } from 'react'

/** 파일을 받지 못했거나 예상 못 한 오류가 나면 빈 화면 대신 안내를 보여 준다. */
export class Recover extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="start" role="alert">
        <h1>게임을 불러오지 못했습니다</h1>
        <p>인터넷 연결을 확인하고 다시 불러오세요. 이번 라운드 준비 단계부터 이어할 수 있습니다.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          다시 불러오기
        </button>
      </main>
    )
  }
}
