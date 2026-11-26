// The app's bottom sheets. Each sheet lives in its own file under components/sheets/ (one sheet
// per file, shared pieces in components/sheets/shared/); this module re-exports them so every
// existing `import ... from './sheets.tsx'` keeps working.
export { type ConfirmOptions, confirmSheet } from './components/sheets/ConfirmSheet.tsx'
export { addDeviceDataMessage, addDeviceSetupMessage } from './components/sheets/add-device-text.ts'
export { type MenuItem, type MenuSection, type MenuOptions, menuSheet } from './components/sheets/MenuSheet.tsx'
export { loadStarterPlan, starterPlanSheet } from './components/sheets/StarterPlan.tsx'
export { type BwOptions, bwSheet } from './components/sheets/BwSheet.tsx'
export { weighInsSheet } from './components/sheets/WeighInsSheet.tsx'
export { bwDeltaColor } from './components/sheets/shared/bw-delta.ts'
export { plateInventorySheet } from './components/sheets/PlateInventorySheet.tsx'
export { dumbbellInventorySheet } from './components/sheets/DumbbellInventorySheet.tsx'
export { type DetailTag, detailTags } from './components/sheets/detail/detail-tags.ts'
export { exerciseDetailSheet } from './components/sheets/ExerciseDetailSheet.tsx'
export { exerciseHistorySheet } from './components/sheets/ExerciseHistorySheet.tsx'
export { customExSheet } from './components/sheets/CustomExSheet.tsx'
export { deleteCustomEx, mergeExerciseFlow } from './components/sheets/CustomExActions.tsx'
export { type PickExercise, type ExercisePickerOptions, exercisePicker } from './components/sheets/ExercisePicker.tsx'
export {
  swapActiveWorkoutExercise,
  swapActiveWorkoutToBackup,
  swapGroupSheet,
} from './components/sheets/ActiveSwap.tsx'
export { equipmentProfileSheet } from './components/sheets/EquipmentProfileSheet.tsx'
export { exConfigSheet } from './components/sheets/ExConfigSheet.tsx'
// Solid, and loaded when opened (its icon set stays out of the first load).
export const glyphPicker = (current: string | null | undefined, onPick: (glyph: string) => void) =>
  import('./components/sheets/GlyphPicker.solid.tsx').then((m) => m.glyphPicker(current, onPick))
export { effortPickerSheet } from './components/sheets/EffortPicker.tsx'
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
export { dayOverrideSheet } from './components/sheets/DayOverrideSheet.tsx'
// Solid (B1), loaded on first use: components/sheets/solid-sheets-lazy.ts.
export {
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
  loadSolidSheets,
} from './components/sheets/solid-sheets-lazy.ts'
export { workoutDateSheet, workoutDurationSheet } from './components/sheets/WorkoutEditSheets.tsx'
export { shareWorkoutSheet, workoutDetailSheet } from './components/sheets/WorkoutDetailSheet.tsx'
export { calendarSheet } from './components/sheets/CalendarSheet.tsx'
export { type WorkoutRowProps, WorkoutRow, DayNoteRow } from './components/sheets/WorkoutRow.tsx'
export {
  type StartOptions,
  startFlow,
  beginWorkout,
  repeatWorkout,
  startBuiltSession,
} from './components/sheets/StartFlow.tsx'
export { logPastWorkoutSheet } from './components/sheets/LogPastWorkout.tsx'
export { exerciseNoteSheet } from './components/sheets/ExerciseNoteSheet.tsx'
export { sessionNoteSheet, renameWorkoutSheet } from './components/sheets/SessionNotes.tsx'
export { type SupersetMeta, supersetSheet } from './components/sheets/SupersetSheet.tsx'
export { saveWorkoutEdits, exitWorkoutEdit } from './components/sheets/WorkoutEditExit.tsx'
export { type LineSet, setsLine, holdsLine } from './components/sheets/shared/sets-line.ts'
export { finishWorkout, finishWorkoutSheet, finishWorkoutNow } from './components/sheets/FinishWorkout.tsx'
