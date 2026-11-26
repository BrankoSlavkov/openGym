// The openers of the Solid sheets in solid-sheets.ts, same names and arguments, loading that chunk on
// first use (like glyphPicker in sheets.tsx; migration-plan.md, B1). Once it is loaded a sheet opens
// at once, in the same tick; the first open waits for the chunk. `loadSolidSheets()` fetches it ahead
// (tests call it in beforeAll so a sheet is on the stack right after its opener returns).
import type { LocalExtras } from '../../lib/sync-merge.ts'
import type { SlotCfg } from '../../lib/history.ts'
import type { Ex } from './shared/store.ts'
import type { EquipProfile } from '../../lib/domain-types.ts'
import type { BwOptions } from './BwSheet.solid.tsx'

export type { BwOptions }

type Sheets = typeof import('./solid-sheets.ts')
let loaded: Sheets | null = null
let loading: Promise<Sheets> | null = null

export const loadSolidSheets = (): Promise<Sheets> =>
  (loading ??= import('./solid-sheets.ts').then((m) => (loaded = m)))

function open(run: (m: Sheets) => void): void {
  if (loaded) run(loaded)
  else void loadSolidSheets().then(run)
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
