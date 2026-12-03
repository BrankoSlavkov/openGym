import type { ReactNode } from 'react'
// Fork: the "Auto" button on a timed exercise's card (lib/auto-run.js). It sits on the plan line,
// at its right: on, the holds of this workout start by themselves, with a 15 s pause between them.
import { useStore } from '../store/useStore.ts'
import { autoHoldsFor } from '../lib/auto-holds.ts'
import * as stylex from '@stylexjs/stylex'
import Icon from './Icon.tsx'
import { autoRunTitle, flipAutoRun } from './workout-pieces/auto-run-core.ts'
import { styles } from './workout-pieces/auto-run.styles.ts'

export default function AutoRunRow({
  show,
  target,
  children,
}: {
  show: boolean
  target?: { autoHold?: boolean } | null
  children?: ReactNode
}) {
  const S = useStore((s) => s.S)
  if (!show || !S.active) return children
  const on = autoHoldsFor(S, target)
  const flip = () => flipAutoRun(on)
  return (
    <div {...stylex.props(styles.row)}>
      <div {...stylex.props(styles.plan)}>{children}</div>
      <button
        type="button"
        {...stylex.props(styles.btn, on && styles.on)}
        aria-pressed={on}
        title={autoRunTitle(on)}
        onClick={flip}
      >
        <Icon name="play" />
        Auto
      </button>
    </div>
  )
}
