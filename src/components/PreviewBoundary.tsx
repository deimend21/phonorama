import { Component, type ReactNode } from 'react'

export class PreviewBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() {
    if (this.state.failed) return (
      <div className="scene-status scene-error" role="alert">
        <h2>手机模型未能加载</h2>
        <p>请检查网络和浏览器的 WebGL 支持，然后重新载入。</p>
        <p className="small-note">重新载入会恢复示例截图，已保存的视角仍会保留。</p>
        <button className="button button-primary" onClick={() => window.location.reload()}>重新载入</button>
      </div>
    )
    return this.props.children
  }
}
