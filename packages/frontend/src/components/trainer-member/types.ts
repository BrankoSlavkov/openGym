import type { MemberDetail, ProjectedRoutine, ProjectedWorkout } from '../trainer-types.ts'

export type WorkoutHandler = ((w: ProjectedWorkout) => void) | null | undefined

/**
 * `d` is a projection (GET /api/trainer/member or /api/sharing/preview). The handlers are optional:
 * without them the view is read-only (the member's preview, a gym lead).
 */
export interface TrainerMemberProps {
  d: MemberDetail
  onBack?: (() => void) | null
  onComment?: WorkoutHandler
  onEdit?: WorkoutHandler
  onLog?: (() => void) | null
  onAssign?: (() => void) | null
  onWeigh?: (() => void) | null
  onMeasure?: (() => void) | null
  onRemoveRoutine?: ((r: ProjectedRoutine) => void) | null
  onDisconnect?: (() => void) | null
  onMore?: (() => void) | null
  more?: boolean
  preview?: boolean
}
