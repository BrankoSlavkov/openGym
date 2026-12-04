// The app's bottom sheets. Each sheet lives in its own file under components/sheets/ (one sheet
// per file, shared pieces in components/sheets/shared/).
export { addDeviceDataMessage, addDeviceSetupMessage } from './components/sheets/add-device-text.ts'
export { loadStarterPlan } from './components/sheets/starter-plan-load.ts'
export { bwDeltaColor } from './components/sheets/shared/bw-delta.ts'
export { type DetailTag, detailTags } from './components/sheets/detail/detail-tags.ts'
export { exerciseDetailSheet, exerciseHistorySheet } from './components/sheets/sheets-lazy.ts'
export {
  customExSheet,
  deleteCustomEx,
  mergeExerciseFlow,
  type PickExercise,
  type ExercisePickerOptions,
  exercisePicker,
  swapActiveWorkoutExercise,
  swapActiveWorkoutToBackup,
  swapGroupSheet,
  effortPickerSheet,
  type SupersetMeta,
  supersetSheet,
} from './components/sheets/sheets-lazy.ts'
export { exConfigSheet } from './components/sheets/sheets-lazy.ts'
// Load the glyph picker and its icon set when opened.
export const glyphPicker = (current: string | null | undefined, onPick: (glyph: string) => void) =>
  import('./components/sheets/GlyphPicker.tsx').then((m) => m.glyphPicker(current, onPick))
export {
  planHasRoutines,
  exportPlanFile,
  exportProgrammeFile,
  importPlanFile,
  type PlanBundle,
} from './components/sheets/plan-file.ts'
export { printPlanSheet, printWholePlan } from './components/sheets/sheets-lazy.ts'
export {
  type BwOptions,
  bwSheet,
  weighInsSheet,
  calendarSheet,
  dayOverrideSheet,
  askAddDeviceData,
  goalSheet,
  barWeightSheet,
  barDefaultsSheet,
  addToRoutineSheet,
  dayNoteSheet,
  dayAssignSheet,
  addRoutineToSessionSheet,
  setNoteSheet,
  workoutCompleteSheet,
  plateInventorySheet,
  dumbbellInventorySheet,
  equipmentProfileSheet,
  starterPlanSheet,
  planImportSheet,
  loadSheets,
} from './components/sheets/sheets-lazy.ts'
export { workoutDateSheet, workoutDurationSheet, workoutDetailSheet } from './components/sheets/sheets-lazy.ts'
export { shareWorkoutSheet } from './components/sheets/sheets-lazy.ts'
export {
  type StartOptions,
  startFlow,
  beginWorkout,
  repeatWorkout,
  startBuiltSession,
} from './components/start/start-flow.ts'
export {
  logPastWorkoutSheet,
  exerciseNoteSheet,
  sessionNoteSheet,
  renameWorkoutSheet,
} from './components/sheets/sheets-lazy.ts'
export { saveWorkoutEdits, exitWorkoutEdit } from './components/sheets/edit-exit/workout-edit-exit.ts'
export { type LineSet, setsLine, holdsLine } from './components/sheets/shared/sets-line.ts'
export { finishWorkout, finishWorkoutSheet, finishWorkoutNow } from './components/sheets/finish/finish-flow.ts'
