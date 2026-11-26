import { useStore, type StoreState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtNum } from '../../lib/format.ts'
import {
  measurementUnitLabel,
  measurementUnit,
  measurementValue,
  normalizeMeasurementsState,
  toMeasurementDisplay,
  type MeasurementField,
} from '../../lib/measurements.ts'
import type { AppState, LengthUnit, MeasurementEntry } from '../../lib/domain-types.ts'

export const sameMeasurementState = (a: AppState, b: AppState) =>
  a.measurements === b.measurements &&
  a.measurementEnabled === b.measurementEnabled &&
  a.customMeasurements === b.customMeasurements &&
  a.measureUnit === b.measureUnit &&
  a.unit === b.unit

// Every write leaves the list in its one-entry-per-day shape (normalizeMeasurementsState).
export const update = (fn: Parameters<StoreState['update']>[0], push?: boolean) =>
  useStore.getState().update((s) => {
    fn(s)
    normalizeMeasurementsState(s)
  }, push)
export const toast = (message: string) => useUI.getState().toast(message)

// The label after a number: empty for a unitless field (#718).
export const fieldUnit = (field: MeasurementField | undefined, profileUnit: LengthUnit) =>
  measurementUnitLabel(measurementUnit(profileUnit, field))
export const unitOptions = <const Unit extends string>(units: readonly Unit[]) =>
  units.map((value) => ({ value, label: value === 'none' ? 'No unit' : value }))
export const withUnit = (value: number, unit: string) => (unit ? fmtNum(value) + ' ' + unit : fmtNum(value))
export const shownValue = (
  entry: MeasurementEntry | null | undefined,
  field: MeasurementField,
  profileUnit: LengthUnit,
) => {
  const value = measurementValue(entry, field.key)
  if (value == null) return null
  return toMeasurementDisplay(value, profileUnit, field)
}
