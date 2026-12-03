import { Component, createRef } from 'react'
import type { PropsWithChildren } from 'react'
import { restoreAnchor, takeAnchor, type AnchorSnapshot } from './workout-pieces/scroll-anchor-core.ts'

type AnchorProps = PropsWithChildren<{ collapsed: string; enabled?: boolean }>

// A layout-effect cleanup is too late to measure the old DOM. React's snapshot lifecycle
// brackets the collapse itself, including changes made while the Layout sheet locks the body.
// The measuring is workout-pieces/scroll-anchor-core.ts, shared with WorkoutScrollAnchor.solid.tsx.
export default class WorkoutScrollAnchor extends Component<AnchorProps, Record<string, never>, AnchorSnapshot> {
  root = createRef<HTMLDivElement>()

  override getSnapshotBeforeUpdate(prev: Readonly<AnchorProps>): AnchorSnapshot {
    return takeAnchor(this.root.current, prev.collapsed, this.props.collapsed)
  }

  override componentDidUpdate(
    _prev: Readonly<AnchorProps>,
    _state: Readonly<Record<string, never>>,
    snapshot: AnchorSnapshot,
  ) {
    restoreAnchor(this.root.current, snapshot)
  }

  override render() {
    return (
      <div ref={this.root} className="narrow" style={{ overflowAnchor: this.props.enabled ? 'none' : undefined }}>
        {this.props.children}
      </div>
    )
  }
}
