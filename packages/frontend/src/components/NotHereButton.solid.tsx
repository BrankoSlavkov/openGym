/** @jsxImportSource @solidjs/web */
// The small "Not at my gym" button beside a machine exercise, when there is one to take out, in Solid
// (migration-plan.md, C2; the React one is NotHereButton in MachinePicker.tsx, the rule in
// not-at-my-gym.ts). One per row of a list, so a screen reader hears the exercise first (P4).
import { createMemo, Show } from 'solid-js'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import type { MachineProfile } from '../lib/machine-kinds.ts'
import type { EquipProfile } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'
import { notAtMyGym, notHereLabel, type NotHereEx } from './not-at-my-gym.ts'

export default function NotHereButton(props: {
  /** The gym the list is filtered for; nothing is shown without one. */
  profile: (MachineProfile & Pick<EquipProfile, 'id'>) | null | undefined
  ex: NotHereEx | null | undefined
  onDone?: () => void
}) {
  const label = createMemo(() => (props.profile && props.ex ? notHereLabel(props.profile, props.ex) : null))
  return (
    <Show when={label()}>
      {(l) => (
        <button
          type="button"
          class="iconbtn mk-not"
          aria-label={nameIn(exerciseNameText(props.ex), l())}
          title={l()}
          onClick={(ev) => {
            ev.stopPropagation()
            const p = props.profile
            if (p && props.ex && notAtMyGym(p.id, props.ex)) props.onDone?.()
          }}
        >
          <Icon name="machineOff" />
        </button>
      )}
    </Show>
  )
}
