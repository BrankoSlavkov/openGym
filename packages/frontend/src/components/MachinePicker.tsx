// The one-tap "Not at my gym" button beside a machine exercise (#923), for the React lists that still
// draw it (the exercise picker, the Coach's review). The machine cards themselves are Solid now
// (MachinePicker.solid.tsx, migration-plan.md B3); the Solid button is NotHereButton.solid.tsx. The
// rules live in lib/machine-kinds.ts and not-at-my-gym.ts.
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import type { MachineProfile } from '../lib/machine-kinds.ts'
import { notAtMyGym, notHereLabel, type NotHereEx } from './not-at-my-gym.ts'
import type { EquipProfile } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'

/** The small "Not at my gym" button beside a machine exercise, when there is one to take out. */
interface NotHereButtonProps {
  /** The gym the list is filtered for; nothing is shown without one. */
  profile: (MachineProfile & Pick<EquipProfile, 'id'>) | null | undefined
  ex: NotHereEx | null | undefined
  onDone?: () => void
}

export function NotHereButton({ profile, ex, onDone }: NotHereButtonProps) {
  const label = notHereLabel(profile, ex)
  if (!label || !profile || !ex) return null
  // One per row of a list, so a screen reader hears the exercise first (P4).
  return (
    <button
      type="button"
      className="iconbtn mk-not"
      aria-label={nameIn(exerciseNameText(ex), label)}
      title={label}
      onClick={(ev) => {
        ev.stopPropagation()
        if (notAtMyGym(profile.id, ex)) onDone?.()
      }}
    >
      <Icon name="machineOff" />
    </button>
  )
}
