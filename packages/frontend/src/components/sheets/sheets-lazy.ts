// The openers of the Solid sheets in solid-sheets.ts, same names and arguments, loading that chunk on
// first use (like glyphPicker in sheets.tsx; migration-plan.md, B1). Once it is loaded a sheet opens
// at once, in the same tick; the first open waits for the chunk. `loadSolidSheets()` fetches it ahead
// (tests call it in beforeAll so a sheet is on the stack right after its opener returns).
import type { LocalExtras } from '../../lib/sync-merge.ts'
import type { SlotCfg } from '../../lib/history.ts'
import type { Freestyle } from './config/progression-core.ts'
import type { Ex } from './shared/store.ts'
import type { CustomExercise, EquipProfile, Exercise, Routine } from '../../lib/domain-types.ts'
import type { EffortKind } from '../../lib/history.ts'
import type { SheetHandle } from '../../store/useUI.ts'
import type { LogOptions } from '../ActivitySheet.solid.tsx'
import type { BwOptions } from './BwSheet.solid.tsx'
import type { ExercisePickerOptions, PickExercise } from './ExercisePicker.solid.tsx'
import type { SupersetMeta } from './SupersetSheet.solid.tsx'
import type { Workout } from '../../lib/domain-types.ts'
import type { DailyCheckinOptions } from '../start/DailyCheckinSheet.solid.tsx'
import type { Leftovers } from '../../lib/leftovers.ts'
import type { PlanBundle } from './plan-file.ts'
import type { ParsedRoutineLink } from '../routine-share/RoutinePreviewSheet.solid.tsx'
import type { TempoSheetOptions } from '../tempo/TempoEditor.solid.tsx'
import type { TempoGuideOptions } from '../tempo/TempoGuide.solid.tsx'
import type { SetPlace } from '../../lib/set-videos.ts'
import type { ActiveSession } from '../../lib/domain-types.ts'

export type { BwOptions, ExercisePickerOptions, PickExercise, SupersetMeta }

type Sheets = typeof import('./solid-sheets.ts')
let loaded: Sheets | null = null
let loading: Promise<Sheets> | null = null

export const loadSolidSheets = (): Promise<Sheets> =>
  (loading ??= import('./solid-sheets.ts').then((m) => (loaded = m)))

function open(run: (m: Sheets) => void): void {
  if (loaded) run(loaded)
  else void loadSolidSheets().then(run)
}

/** Runs `run` with the chunk: at once when it is loaded, else once it is (plain modules that open its sheets, B5). */
export const withSolidSheets: (run: (m: Sheets) => void) => void = open
export type SolidSheets = Sheets

/**
 * For openers whose callers keep the sheet's handle (`picker.close()` from inside onPick): the handle
 * is given at once and follows the sheet once it is open; closed before that, the sheet never opens.
 */
function openHandle(run: (m: Sheets) => SheetHandle): SheetHandle {
  if (loaded) return run(loaded)
  let sheet: SheetHandle | null = null
  let closed = false
  let locked: boolean | null = null
  void loadSolidSheets().then((m) => {
    if (closed) return
    sheet = run(m)
    if (locked != null) sheet.lock(locked)
  })
  return {
    get id() {
      return sheet?.id ?? ''
    },
    close: () => {
      closed = true
      sheet?.close()
    },
    lock: (v) => {
      locked = v
      sheet?.lock(v)
    },
  }
}

export const barWeightSheet = (exId: string, cfg?: SlotCfg | null) => open((m) => m.barWeightSheet(exId, cfg))
export const workoutCompleteSheet = () => open((m) => m.workoutCompleteSheet())
export const goalSheet = () => open((m) => m.goalSheet())
export const addToRoutineSheet = (ex: Ex) => open((m) => m.addToRoutineSheet(ex))
export const setNoteSheet = (entryIdx: number, setIdx: number, title?: string) =>
  open((m) => m.setNoteSheet(entryIdx, setIdx, title))
export const addRoutineToSessionSheet = () => open((m) => m.addRoutineToSessionSheet())
export const dayNoteSheet = (iso: string) => open((m) => m.dayNoteSheet(iso))
export const barDefaultsSheet = () => open((m) => m.barDefaultsSheet())
export const dayAssignSheet = (day: number) => open((m) => m.dayAssignSheet(day))
export const askAddDeviceData = async (extras: LocalExtras) => (await loadSolidSheets()).askAddDeviceData(extras)
export const bwSheet = (opts: BwOptions = {}) => open((m) => m.bwSheet(opts))
export const weighInsSheet = () => open((m) => m.weighInsSheet())
export const calendarSheet = (start?: string | null, opts: { help?: boolean } = {}) =>
  open((m) => m.calendarSheet(start, opts))
export const activitySheet = (opts: LogOptions = {}) => openHandle((m) => m.activitySheet(opts))
export const recoverySheet = (opts: LogOptions = {}) => openHandle((m) => m.recoverySheet(opts))
export const dayOverrideSheet = (iso: string) => open((m) => m.dayOverrideSheet(iso))
export const plateInventorySheet = () => open((m) => m.plateInventorySheet())
export const dumbbellInventorySheet = () => open((m) => m.dumbbellInventorySheet())
export const equipmentProfileSheet = (profile?: EquipProfile | null) => open((m) => m.equipmentProfileSheet(profile))
export const bandsSheet = () => open((m) => m.bandsSheet())
export const exerciseDetailSheet = (ex: Ex) => open((m) => m.exerciseDetailSheet(ex))
export const exerciseHistorySheet = (exId: string) => open((m) => m.exerciseHistorySheet(exId))
export const exerciseNoteSheet = (entryIdx: number) => open((m) => m.exerciseNoteSheet(entryIdx))
export const sessionNoteSheet = () => open((m) => m.sessionNoteSheet())
export const renameWorkoutSheet = () => open((m) => m.renameWorkoutSheet())
export const logPastWorkoutSheet = (initial?: unknown) => open((m) => m.logPastWorkoutSheet(initial))
export const exercisePicker = (onPick: PickExercise, opts: ExercisePickerOptions = {}) =>
  openHandle((m) => m.exercisePicker(onPick, opts))
export const customExSheet = (
  existing?: CustomExercise | null,
  onDone?: ((ex: Exercise) => void) | null,
  prefill?: string,
) => openHandle((m) => m.customExSheet(existing, onDone, prefill))
export const deleteCustomEx = (ex: CustomExercise, afterDelete?: () => void) =>
  open((m) => m.deleteCustomEx(ex, afterDelete))
export const mergeExerciseFlow = (ex: Ex, afterMerge?: () => void) => open((m) => m.mergeExerciseFlow(ex, afterMerge))
export const effortPickerSheet = (
  kind: EffortKind,
  value: number | null | undefined,
  onPick: (v: number | null) => void,
  opts: { cardio?: boolean } = {},
) => openHandle((m) => m.effortPickerSheet(kind, value, onPick, opts))
export const swapActiveWorkoutExercise = (index: number, opts: { askCoach?: (() => void) | null } = {}) =>
  open((m) => m.swapActiveWorkoutExercise(index, opts))
export const swapActiveWorkoutToBackup = (index: number, backupId: string) =>
  open((m) => m.swapActiveWorkoutToBackup(index, backupId))
export const swapGroupSheet = (choose: (disposition: 'keep' | 'detach') => void) =>
  open((m) => m.swapGroupSheet(choose))
export const supersetSheet = (
  meta: SupersetMeta,
  onSave: (meta: {
    name: string
    rest: number
    circuit: import('../../lib/domain-types.ts').CircuitConfig | null
  }) => void,
  opts: { single?: boolean } = {},
) => openHandle((m) => m.supersetSheet(meta, onSave, opts))
export const exConfigSheet = (
  ex: Ex,
  existing: SlotCfg | null | undefined,
  onSave: (cfg: SlotCfg) => void,
  onDelete?: (() => void) | null,
  routine?: Routine | null,
  initial?: SlotCfg | null,
  onReplace?: (() => void) | null,
  saveLabel?: string,
  opts: { backups?: boolean; freestyle?: Freestyle | null } = {},
) => openHandle((m) => m.exConfigSheet(ex, existing, onSave, onDelete, routine, initial, onReplace, saveLabel, opts))
export const workoutDateSheet = (w: Workout, onDone?: (() => void) | null) =>
  openHandle((m) => m.workoutDateSheet(w, onDone))
export const workoutDurationSheet = (w: Workout, onDone?: (() => void) | null) =>
  openHandle((m) => m.workoutDurationSheet(w, onDone))
export const workoutDetailSheet = (w: Workout) => openHandle((m) => m.workoutDetailSheet(w))
// The start flow's sheets and the plan sheets (B8).
export const dailyCheckinSheet = (opts: DailyCheckinOptions) => open((m) => m.dailyCheckinSheet(opts))
export const askLeftovers = (left: Leftovers, ids: string[]) => open((m) => m.askLeftovers(left, ids))
export const startPickerSheet = () => open((m) => m.startPickerSheet())
export const previewSheet = (ids?: string | readonly string[] | null) => open((m) => m.previewSheet(ids))
export const starterPlanSheet = () => open((m) => m.starterPlanSheet())
export const planImportSheet = (bundle: PlanBundle) => open((m) => m.planImportSheet(bundle))
// Sharing a routine with a friend, and the preview of one that came in (C7a).
export const shareRoutineSheet = (routine: Routine) => open((m) => m.shareRoutineSheet(routine))
export const routinePreviewSheet = (parsed: ParsedRoutineLink) => open((m) => m.routinePreviewSheet(parsed))
// The print step, a routine from a past workout, and the session builder (C7b).
export const printPlanSheet = (opts: { routineId?: string; name?: string } = {}) => open((m) => m.printPlanSheet(opts))
export const printWholePlan = () => open((m) => m.printWholePlan())
export const routineFromWorkoutSheet = (onSaved?: (id: string) => void) =>
  open((m) => m.routineFromWorkoutSheet(onSaved))
export const sessionBuilderSheet = (terms: readonly string[]) => open((m) => m.sessionBuilderSheet(terms))
// The sheets behind the Stats cards: strength levels, cardio goals, set ranges, the weight rate (D5a).
export const aboutYouSheet = () => open((m) => m.aboutYouSheet())
export const cardioGoalsSheet = () => open((m) => m.cardioGoalsSheet())
export const muscleTargetsSheet = () => open((m) => m.muscleTargetsSheet())
export const rateGoalSheet = () => open((m) => m.rateGoalSheet())
// "Ask the Coach" on an exercise of the running workout (D6): a chunk of its own, with the Coach's
// requests and the data layer, so the sheets above do not bring them.
type CoachSheet = typeof import('../WorkoutCoachSheet.solid.tsx')
let coachSheet: Promise<CoachSheet> | null = null
export const loadWorkoutCoachSheet = (): Promise<CoachSheet> =>
  (coachSheet ??= import('../WorkoutCoachSheet.solid.tsx'))
export const workoutCoachSheet = (entryIdx: number, reason: string | null = null) =>
  void loadWorkoutCoachSheet().then((m) => m.workoutCoachSheet(entryIdx, reason))

export const shareWorkoutSheet = (w: Workout) => openHandle((m) => m.shareWorkoutSheet(w))
export const shareCardSheet = (options: import('../ShareCard.solid.tsx').ShareCardOptions) =>
  openHandle((m) => m.shareCardSheet(options))
export const profileBadgesSheet = (info?: import('../../lib/levels.ts').StreakBadgesInfo | null) =>
  openHandle((m) => m.profileBadgesSheet(info))
// Look and workout defaults (D3).
export const streakRuleSheet = () => open((m) => m.streakRuleSheet())
export const newExDefaultsSheet = () => open((m) => m.newExDefaultsSheet())
// The performance report, the CSV export and deleting workouts (Data page, History, Stats; F-prep).
export const reportSheet = () => open((m) => m.reportSheet())
export const csvExportSheet = () => open((m) => m.csvExportSheet())
export const deleteWorkoutsSheet = (opts: import('../DeleteWorkouts.solid.tsx').DeleteWorkoutsOptions) =>
  open((m) => m.deleteWorkoutsSheet(opts))
// The workout's sheets (E1).
export const sessionMusclesSheet = () => open((m) => m.sessionMusclesSheet())
export const workoutSettingsSheet = () => open((m) => m.workoutSettingsSheet())
export const tempoSheet = (opts: TempoSheetOptions) => open((m) => m.tempoSheet(opts))
export const tempoGuideSheet = (opts: TempoGuideOptions) => open((m) => m.tempoGuideSheet(opts))
export const laddersSheet = () => open((m) => m.laddersSheet())
export const filmSetSheet = (at: SetPlace, title: string) => open((m) => m.filmSetSheet(at, title))
export const removeExercisePickSheet = (A: ActiveSession, unit: number[], onPick: (idx: number) => void) =>
  open((m) => m.removeExercisePickSheet(A, unit, onPick))
