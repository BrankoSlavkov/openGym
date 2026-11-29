import { type OpsResult, type Person } from '../trainer-types.ts'
import type { CustomExerciseName } from '../../lib/trainer-core.ts'

/** A comment on one workout. It goes to their inbox, never into their data. */
export interface MemberSheetProps {
  member: Person
  close: () => void
  done?: () => void
}

// What a change does once sent, the same words on every sheet below.
export const sentToast = (r: OpsResult, member: Person) =>
  r.applied ? `Saved to ${member.name}’s log` : `Sent. ${member.name} decides.`

export const landsLine = (level: string | undefined) =>
  level === 'apply' ? 'It lands in their log with your name on it, and they can undo it.' : 'It waits for their yes.'

/** A typo fixed in a logged workout: the name, and the weight or reps of the sets it has. */
export interface LogSheetProps extends MemberSheetProps {
  customEx?: CustomExerciseName[]
  unit?: string
  level?: string
}

export type Field = 'w' | 'r'

export type FieldValue = number | string | null
