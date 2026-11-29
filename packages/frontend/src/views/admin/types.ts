import type { AdminUserDetail } from '../../generated/models/index.ts'
import type { Workout, WorkoutEntry } from '../../lib/domain-types.ts'

export type Close = () => void

/** A one-time code shown once: whose, the code, until when. */
export interface CodeSheetProps {
  name: string
  code: string
  expires: number
  close: Close
}

/** A profile's trainer and gym roles (TRAINERS=on), as GET /api/admin/user sends them. */
export interface TrainerRolesInfo {
  freeTrainer?: boolean
  staff: { gymId: string; role: string }[]
  memberOf: unknown[]
}
/** GET /api/admin/user: the workouts come straight off the user's state file, so they are checked before use. */
export type UserDetailAnswer = Omit<AdminUserDetail, 'workouts' | 'roles'> & {
  workouts?: unknown[]
  measurements?: unknown[]
  roles?: TrainerRolesInfo
}
export type ShownWorkout = Workout & { entries: WorkoutEntry[] }
// An entry that lacks its sets has nothing to show (see UserDetail).
export const drawable = (w: unknown): w is ShownWorkout =>
  !!w &&
  typeof w === 'object' &&
  'entries' in w &&
  Array.isArray(w.entries) &&
  w.entries.every((e: unknown) => !!e && typeof e === 'object' && 'sets' in e && Array.isArray(e.sets))

/** One gym on GET /api/admin/gyms, with its leads and trainers. */
export interface GymStaff {
  userId: string
  name: string
  role: string
}
export interface AdminGym {
  id: string
  name: string
  contact?: string
  disabled?: boolean
  counts: { members: number }
  staff: GymStaff[]
}
export interface GymsAnswer {
  gyms: AdminGym[]
  freeTrainers?: { name: string }[]
}
