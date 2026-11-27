// The app's bottom sheets. Each sheet lives in its own file under components/sheets/ (one sheet
// per file, shared pieces in components/sheets/shared/); this module re-exports them so every
// existing `import ... from './sheets.tsx'` keeps working.
export { type ConfirmOptions, confirmSheet } from './components/sheets/ConfirmSheet.tsx'
export { addDeviceDataMessage, addDeviceSetupMessage } from './components/sheets/add-device-text.ts'
export { type MenuItem, type MenuSection, type MenuOptions, menuSheet } from './components/sheets/MenuSheet.tsx'
export { loadStarterPlan, starterPlanSheet } from './components/sheets/StarterPlan.tsx'
export { bwDeltaColor } from './components/sheets/shared/bw-delta.ts'
export { type DetailTag, detailTags } from './components/sheets/detail/detail-tags.ts'
export { exerciseDetailSheet, exerciseHistorySheet } from './components/sheets/solid-sheets-lazy.ts'
// Solid (B6), loaded on first use: components/sheets/solid-sheets-lazy.ts.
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
} from './components/sheets/solid-sheets-lazy.ts'
export { exConfigSheet } from './components/sheets/solid-sheets-lazy.ts'
// Solid, and loaded when opened (its icon set stays out of the first load).
export const glyphPicker = (current: string | null | undefined, onPick: (glyph: string) => void) =>
  import('./components/sheets/GlyphPicker.solid.tsx').then((m) => m.glyphPicker(current, onPick))
export {
  planHasRoutines,
  exportPlanFile,
  exportProgrammeFile,
  printPlanSheet,
  printWholePlan,
  importPlanFile,
  type PlanBundle,
  planImportSheet,
} from './components/sheets/PlanFile.tsx'
// Solid (B1, B2, B3), loaded on first use: components/sheets/solid-sheets-lazy.ts.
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
  loadSolidSheets,
} from './components/sheets/solid-sheets-lazy.ts'
// Solid (B5), loaded on first use; the share picture is still React.
export { workoutDateSheet, workoutDurationSheet, workoutDetailSheet } from './components/sheets/solid-sheets-lazy.ts'
export { shareWorkoutSheet } from './components/sheets/ShareWorkoutSheet.tsx'
export { type WorkoutRowProps, WorkoutRow, DayNoteRow } from './components/sheets/WorkoutRow.tsx'
export {
  type StartOptions,
  startFlow,
  beginWorkout,
  repeatWorkout,
  startBuiltSession,
} from './components/sheets/StartFlow.tsx'
export {
  logPastWorkoutSheet,
  exerciseNoteSheet,
  sessionNoteSheet,
  renameWorkoutSheet,
} from './components/sheets/solid-sheets-lazy.ts'
export { saveWorkoutEdits, exitWorkoutEdit } from './components/sheets/edit-exit/workout-edit-exit.ts'
export { type LineSet, setsLine, holdsLine } from './components/sheets/shared/sets-line.ts'
export { finishWorkout, finishWorkoutSheet, finishWorkoutNow } from './components/sheets/finish/finish-flow.ts'
