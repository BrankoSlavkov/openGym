/** @jsxImportSource @solidjs/web */
// Fork: the "Auto" button on a timed exercise's card (lib/auto-run.ts), in Solid (migration-plan.md,
// E1; the React row, AutoRunButton.tsx, stays for the React workout until E3). It sits on the plan
// line, at its right: on, the holds of this workout start by themselves, 15 s apart.
import { children, createMemo, Show, type Element as SolidElement } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { autoHoldsFor } from '../lib/auto-holds.ts'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'
import { autoRunTitle, flipAutoRun } from './workout-pieces/auto-run-core.ts'
import { styles } from './workout-pieces/auto-run.styles.ts'

export default function AutoRunRow(props: {
  show: boolean
  target?: { autoHold?: boolean } | null
  children?: SolidElement
}) {
  // Only what autoHoldsFor reads, so typing a weight elsewhere does not re-run more than a boolean.
  const active = useStore.select((s) => s.S.active)
  const autoHolds = useStore.select((s) => s.S.autoHolds)
  const shown = createMemo(() => props.show && !!active())
  const on = createMemo(() => autoHoldsFor({ active: active(), autoHolds: autoHolds() }, props.target))
  // Created once: both branches draw the same children.
  const kids = children(() => props.children)
  return (
    <Show when={shown()} fallback={kids()}>
      <div {...sx(null, styles.row)}>
        <div {...sx(null, styles.plan)}>{kids()}</div>
        <button
          type="button"
          {...sx(null, styles.btn, on() && styles.on)}
          aria-pressed={on() ? 'true' : 'false'}
          title={autoRunTitle(on())}
          onClick={() => flipAutoRun(on())}
        >
          <Icon name="play" />
          Auto
        </button>
      </div>
    </Show>
  )
}
