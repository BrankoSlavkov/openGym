import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import { bodyCSV } from './export-csv.ts'
import { parseCSV } from './csv.test-util.ts'
import {
  CUSTOM_MEASUREMENT_UNITS,
  fromMeasurementDisplay,
  measurementSeries,
  measurementUnitLabel,
  normalizeMeasurementsState,
} from './measurements.ts'

// #718 follow-ups: a unitless custom field (a score, a count), and the units written into the
// body CSV, so the export says what each column means.
const custom: import('./domain-types.ts').CustomMeasurement[] = [
  { id: 'ratio', name: 'Muscle ratio', unit: '%', enabled: true },
  { id: 'lean', name: 'Lean mass', unit: 'lb' as const, enabled: true },
  { id: 'knee', name: 'Knee', enabled: true },
  { id: 'visc', name: 'Visceral fat', unit: 'none', enabled: true },
]
const state = () =>
  normalizeMeasurementsState({
    unit: 'kg' as const,
    bodyweight: [{ d: '2026-10-01', w: 80, t: 1 }],
    customMeasurements: structuredClone(custom),
    measurements: [
      {
        d: '2026-10-01',
        t: 1,
        waist: 84.5,
        other: [
          { id: 'ratio', name: 'Muscle ratio', value: 40.5, unit: '%' },
          { id: 'lean', name: 'Lean mass', value: 60, unit: 'lb' as const },
          { id: 'knee', name: 'Knee', value: 38.1 },
          { id: 'visc', name: 'Visceral fat', value: 0, unit: 'none' },
        ],
      },
    ],
  })

describe('a custom measurement without a unit', () => {
  it('is one of the units, shows no label and keeps a zero', () => {
    expect(CUSTOM_MEASUREMENT_UNITS).toContain('none')
    expect(measurementUnitLabel('none')).toBe('')
    expect(fromMeasurementDisplay(0, 'kg', { unit: 'none' })).toBe(0)
    expect(fromMeasurementDisplay(12, 'lb', { unit: 'none' })).toBe(12)
    const S = state()
    expect(requiredTestValue(requiredTestValue(S.measurements)[0].other).find((o) => o.id === 'visc')).toMatchObject({ value: 0, unit: 'none' })
    expect(measurementSeries({ ...S, unit: 'lb' as const }, 'other:visc').map((p) => p.y)).toEqual([0])
  })
})

describe('the body CSV with custom units (#718)', () => {
  const text = bodyCSV(state())
  const rows = parseCSV(text)

  it("says each custom field's unit in its column and writes the values in it", () => {
    expect(rows[0]).toEqual([
      'date',
      'weight_kg',
      'waist_cm',
      'Muscle ratio (%)',
      'Lean mass (lb)',
      'Knee (cm)',
      'Visceral fat',
    ])
    expect(rows[1]).toEqual(['2026-10-01', '80', '84.5', '40.5', '132.3', '38.1', '0'])
  })
})
