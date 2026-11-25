// Canonical storage: lengths in cm, masses in kg, percentages and plain numbers as-is. A custom
// field's unit selects its display unit ('none' is a score or a count with no unit at all).
// Legacy fields without one still follow the profile's cm/in choice.

import type {
  AppState,
  CustomMeasurement,
  CustomMeasurementUnit,
  MeasurementEntry,
  MeasurementKey,
  MeasurementOther,
} from './domain-types.ts'

/** A measurement the screens list: a built-in one, or a custom one (`other:<id>`). */
export interface MeasurementField {
  key: string
  label: string
  group: string
  kind?: 'percent' | 'mmHg' | 'bpm'
  optional?: boolean
  pair?: string
  csv?: string
  custom?: boolean
  unit?: CustomMeasurementUnit
}
export type BuiltinMeasurementField = MeasurementField & { key: MeasurementKey }
/** Any value read back as a check-in (a stored entry, a backup row): every field unchecked. */
export type MeasurementInput = { d?: unknown; t?: unknown; note?: unknown; other?: unknown; [key: string]: unknown }
type MeasurementState = Pick<AppState, 'measurements' | 'measurementEnabled' | 'customMeasurements' | 'measureUnit' | 'unit'>
/** Something carrying a unit to read (a custom field, a stored reading). */
type HasUnit = { unit?: unknown } | null | undefined
type UnitField = { key?: string; unit?: unknown } | null | undefined
type BloodPressure = { sys: number | null; dia: number | null; pulse: number | null }
export interface MeasurementPoint {
  t: number
  d: string
  y: number
}

export const MEASUREMENT_FIELDS: readonly BuiltinMeasurementField[] = [
  { key: 'neck', label: 'Neck', group: 'Torso' },
  { key: 'shoulders', label: 'Shoulders', group: 'Torso' },
  { key: 'chest', label: 'Chest', group: 'Torso' },
  { key: 'waist', label: 'Waist', group: 'Torso' },
  { key: 'hips', label: 'Hips', group: 'Torso' },
  { key: 'abdomen', label: 'Abdomen', group: 'Torso', optional: true },
  { key: 'upperArmLeft', label: 'Left upper arm', group: 'Arms' },
  { key: 'upperArmRight', label: 'Right upper arm', group: 'Arms' },
  { key: 'forearmLeft', label: 'Left forearm', group: 'Arms' },
  { key: 'forearmRight', label: 'Right forearm', group: 'Arms' },
  { key: 'wristLeft', label: 'Left wrist', group: 'Arms', optional: true },
  { key: 'wristRight', label: 'Right wrist', group: 'Arms', optional: true },
  { key: 'thighLeft', label: 'Left thigh', group: 'Legs' },
  { key: 'thighRight', label: 'Right thigh', group: 'Legs' },
  { key: 'calfLeft', label: 'Left calf', group: 'Legs' },
  { key: 'calfRight', label: 'Right calf', group: 'Legs' },
  { key: 'ankleLeft', label: 'Left ankle', group: 'Legs', optional: true },
  { key: 'ankleRight', label: 'Right ankle', group: 'Legs', optional: true },
  { key: 'bodyFat', label: 'Body fat', group: 'Other', kind: 'percent', optional: true },
  // Blood pressure (#313): a pair, systolic over diastolic in mmHg, logged and charted as one
  // reading, with the pulse beside it. Three stored keys, one switch (`pair`), never converted.
  {
    key: 'bpSys',
    label: 'Systolic',
    group: 'Health',
    kind: 'mmHg',
    optional: true,
    pair: 'bp',
    csv: 'bp_systolic_mmhg',
  },
  {
    key: 'bpDia',
    label: 'Diastolic',
    group: 'Health',
    kind: 'mmHg',
    optional: true,
    pair: 'bp',
    csv: 'bp_diastolic_mmhg',
  },
  { key: 'pulse', label: 'Resting pulse', group: 'Health', kind: 'bpm', optional: true, pair: 'bp', csv: 'pulse_bpm' },
]

export const MEASUREMENT_KEYS = MEASUREMENT_FIELDS.map((f) => f.key)
const BUILTIN = new Map<string, BuiltinMeasurementField>(MEASUREMENT_FIELDS.map((f) => [f.key, f]))
// The fixed unit of a built-in that is not a length: body fat's %, blood pressure's mmHg, pulse's bpm.
export const builtinUnit = (key?: string | undefined) => {
  const k = key === undefined ? undefined : BUILTIN.get(key)?.kind
  return k === 'percent' ? '%' : k === 'mmHg' || k === 'bpm' ? k : null
}
// The keys of a pair, for the one switch and the one chart: 'bp' → bpSys, bpDia, pulse.
export const pairKeys = (pair: string) => MEASUREMENT_FIELDS.filter((f) => f.pair === pair).map((f) => f.key)
export const BP_KEY = 'pair:bp'
// What a reading may be: blood pressure and a pulse a person can actually have.
const RANGE = { bpSys: [50, 260], bpDia: [30, 160], pulse: [25, 230] } as const
const inMeasurementRange = (key: keyof typeof RANGE, value: number) => {
  const [min, max] = RANGE[key]
  return value >= min && value <= max
}
// A check-in's own note ("after the holidays", "cuff on the left arm"), shown in the history and
// the journal (lib/journal.js).
export const MEASUREMENT_NOTE_MAX = 500
export const DEFAULT_MEASUREMENT_KEYS = MEASUREMENT_FIELDS.filter((f) => !f.optional).map((f) => f.key)

const round = (n: number) => Math.round(n * 10) / 10
const valid = (v: unknown, unit: string | null) => {
  if (v == null || v === '') return null
  const value = Number(v)
  if (!Number.isFinite(value)) return null
  if (unit === '%' ? value < 0 || value > 100 : unit === 'none' ? value < 0 : value <= 0) return null
  if (unit === 'kg' || unit === 'lb') return Math.round(value * 1000) / 1000
  if (unit === 'mmHg' || unit === 'bpm') return Math.round(value)
  return round(value)
}
const LB_PER_KG = 2.2046226218
export const CUSTOM_MEASUREMENT_UNITS: readonly CustomMeasurementUnit[] = ['cm', 'in', '%', 'kg', 'lb', 'none']
const unitOf = (field: HasUnit) => CUSTOM_MEASUREMENT_UNITS.find(unit => field?.unit === unit) ?? null
const withUnit = (field: HasUnit): { unit?: CustomMeasurementUnit } => {
  const unit = unitOf(field)
  return unit ? { unit } : {}
}
const unitKind = (unit: CustomMeasurementUnit | null) =>
  unit === '%' ? 'percent' : unit === 'none' ? 'none' : unit === 'kg' || unit === 'lb' ? 'mass' : 'length'
// What goes after the number: nothing for a unitless field.
export const measurementUnitLabel = <Unit extends string | null | undefined>(unit: Unit): Unit | '' => (unit === 'none' ? '' : unit)
// A unit where 0 is a reading, not an empty field: 0 % or a score of 0.
export const zeroIsReading = (unit?: string | null | undefined) => unit === '%' || unit === 'none'

// The unit lengths are shown in: the body-measurement sheet's own choice (`measureUnit`, #932),
// else the one that goes with the weight unit (lb → in). Someone weighing in pounds may still
// measure their waist in centimetres. Readings are stored in cm either way.
export const lengthUnitOf = (S?: Pick<MeasurementState, 'unit' | 'measureUnit'> | null | undefined) =>
  S?.measureUnit === 'cm' || S?.measureUnit === 'in' ? S.measureUnit : S?.unit === 'lb' ? 'in' : 'cm'
// `unit`: a length unit (lengthUnitOf), or the profile's kg/lb as older callers pass it.
export const measurementUnit = (unit?: string | null | undefined, field?: UnitField) =>
  builtinUnit(field?.key) || unitOf(field) || (unit === 'lb' || unit === 'in' ? 'in' : 'cm')
export function toMeasurementDisplay(value: number, unit: string | null | undefined, field?: UnitField): number
export function toMeasurementDisplay(value: number | null | undefined, unit: string | null | undefined, field?: UnitField): number | null
export function toMeasurementDisplay(value?: number | null | undefined, unit?: string | null | undefined, field?: UnitField) {
  if (value == null) return null
  const display = measurementUnit(unit, field)
  return round(display === 'in' ? value / 2.54 : display === 'lb' ? value * LB_PER_KG : value)
}
export const fromMeasurementDisplay = (value?: number | string | null | undefined, unit?: string | null | undefined, field?: UnitField) => {
  const display = measurementUnit(unit, field)
  return valid(
    display === 'in' && value != null ? +value * 2.54 : display === 'lb' && value != null ? +value / LB_PER_KG : value,
    display,
  )
}

// A unit change can convert cm/in or kg/lb, but cannot turn recorded lengths into percentages.
// An empty custom field may still choose any type. Readings keep a unit for orphaned backups.
export function customMeasurementUnits(field: { id: string; unit?: unknown }, entries: readonly MeasurementEntry[] = []) {
  const logged = entries.flatMap((e) => e.other || []).filter((o) => o.id === field.id && o.value != null)
  if (!logged.length) return CUSTOM_MEASUREMENT_UNITS
  const kinds = [...new Set(logged.map((o) => unitKind(unitOf(o) || unitOf(field))))]
  return CUSTOM_MEASUREMENT_UNITS.filter((unit) => kinds.every((kind) => kind === unitKind(unit)))
}

export function emptyMeasurement(date: string, custom: readonly CustomMeasurement[] = []): MeasurementEntry & { other: MeasurementOther[] } {
  const entry: MeasurementEntry = { d: date, t: new Date(date + 'T12:00:00').getTime() }
  for (const key of MEASUREMENT_KEYS) entry[key] = null
  const other: MeasurementOther[] = custom.map((c) => ({ id: c.id, name: c.name, value: null, ...withUnit(c) }))
  return { ...entry, other }
}

// Complete old or partial entries into the stable schema. Unknown custom values are preserved:
// a backup must not lose history merely because its custom-field definition is absent.
export function normalizeMeasurementEntry(
  raw: MeasurementInput = {},
  custom: readonly CustomMeasurement[] = [],
): MeasurementEntry & { other: MeasurementOther[] } {
  const entry = emptyMeasurement(typeof raw.d === 'string' ? raw.d : raw.d ? String(raw.d) : '', custom)
  entry.t = Number.isFinite(Number(raw.t)) ? Number(raw.t) : entry.t
  for (const key of MEASUREMENT_KEYS) entry[key] = valid(raw[key], builtinUnit(key))
  const note =
    typeof raw.note === 'string'
      ? raw.note
          // oxlint-disable-next-line no-control-regex -- Control characters must be matched explicitly when sanitizing imported text.
          .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
          .trim()
          .slice(0, MEASUREMENT_NOTE_MAX)
      : ''
  if (note) entry.note = note

  const known = new Map<unknown, CustomMeasurement>(custom.map((c) => [c.id, c]))
  const seen = new Set<unknown>()
  const rows: unknown[] = Array.isArray(raw.other) ? raw.other : []
  entry.other = rows
    .map((row): MeasurementOther | null => {
      const o: Record<string, unknown> | null = row && typeof row === 'object' ? { ...row } : null
      if (!o || !o.id || seen.has(o.id)) return null
      seen.add(o.id)
      const field = known.get(o.id)
      const unit = unitOf(o) || unitOf(field)
      return {
        id: String(o.id),
        name: String(field?.name || o.name || 'Other'),
        value: valid(o.value, unit),
        ...withUnit({ unit }),
      }
    })
    .filter((o): o is MeasurementOther => o != null)
  for (const c of custom) if (!seen.has(c.id)) entry.other.push({ id: c.id, name: c.name, value: null, ...withUnit(c) })
  return entry
}

// Fold a second entry for a date into the first. The later reading wins per field, but a field
// it left empty keeps the earlier value — two partial rows on one date are two halves of the
// same check-in, not a reason to throw one away.
type FullEntry = MeasurementEntry & { other: MeasurementOther[] }
function mergeMeasurementEntries(a: FullEntry, b: FullEntry): FullEntry {
  const entry = { ...a, t: b.t }
  for (const key of MEASUREMENT_KEYS) entry[key] = b[key] ?? a[key]
  if (b.note || a.note) entry.note = b.note || a.note
  const other = new Map(a.other.map((o) => [o.id, o]))
  for (const o of b.other) {
    const prev = other.get(o.id)
    // An empty later reading must not replace the unit attached to the value we keep.
    other.set(o.id, prev && o.value == null ? { ...prev, name: o.name } : o)
  }
  entry.other = [...other.values()]
  return entry
}

export function normalizeMeasurementsState<T extends MeasurementState>(state: T): T {
  const rawCustom = Array.isArray(state.customMeasurements) ? state.customMeasurements : []
  const ids = new Set<string>()
  state.customMeasurements = rawCustom
    .map((c) => {
      if (!c || !c.id || !String(c.name || '').trim() || ids.has(String(c.id))) return null
      const id = String(c.id)
      ids.add(id)
      return { id, name: String(c.name).trim().slice(0, 60), enabled: c.enabled !== false, ...withUnit(c) }
    })
    .filter(c => c !== null)

  const enabled = Array.isArray(state.measurementEnabled) ? state.measurementEnabled : DEFAULT_MEASUREMENT_KEYS
  state.measurementEnabled = [...new Set(enabled.filter((k) => MEASUREMENT_KEYS.includes(k)))]
  const entries = (Array.isArray(state.measurements) ? state.measurements : [])
    .filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.d || ''))
    .map((e) => normalizeMeasurementEntry(e, state.customMeasurements))
    .sort((a, b) => a.d.localeCompare(b.d) || a.t - b.t)

  // One entry per date is what the logging form enforces and what every reader assumes — the
  // history keys on the date, editing looks up by it and deleting filters by it. State that
  // never went through the form (an imported backup, a sync from another client) can still
  // carry two rows for a day, so they are folded here rather than left to surface as a
  // duplicate React key and an edit that silently drops the other row.
  const byDate = new Map<string, FullEntry>()
  for (const entry of entries) {
    const prev = byDate.get(entry.d)
    byDate.set(entry.d, prev ? mergeMeasurementEntries(prev, entry) : entry)
  }
  state.measurements = [...byDate.values()]
  return state
}

export function measurementValue(entry: MeasurementEntry | null | undefined, key: string): number | null {
  if (!entry) return null
  if (!key.startsWith('other:')) return valid((entry as Record<string, unknown>)[key], builtinUnit(key))
  const row = (entry.other || []).find((o) => o.id === key.slice(6))
  return valid(row?.value, unitOf(row))
}

// Order comes from MEASUREMENT_FIELDS, not from measurementEnabled: that array is a set the
// toggles append to, so reading it in stored order would move a field to the end of the logging
// form the moment you switched it off and on again, interleaving the Torso/Arms/Legs groups.
export function enabledMeasurementFields(state: MeasurementState): MeasurementField[] {
  const enabled = new Set<string>(state.measurementEnabled || DEFAULT_MEASUREMENT_KEYS)
  const builtins = MEASUREMENT_FIELDS.filter((f) => enabled.has(f.key))
  const custom = (state.customMeasurements || [])
    .filter((c) => c.enabled !== false)
    .map((c): MeasurementField => ({ key: 'other:' + c.id, label: c.name, group: 'Other', custom: true, ...withUnit(c) }))
  return [...builtins, ...custom]
}

export function measurementSeries(state: MeasurementState, key: string, range = 0, now = Date.now()): MeasurementPoint[] {
  const cutoff = range ? now - range * 86400000 : -Infinity
  const unit = lengthUnitOf(state)
  const field: { key?: string; unit?: unknown } = key.startsWith('other:')
    ? (state.customMeasurements || []).find((c) => c.id === key.slice(6)) || { key }
    : { key }
  return (state.measurements || [])
    .map((entry): MeasurementPoint | null => {
      const raw = measurementValue(entry, key)
      const at = new Date(entry.d + 'T12:00:00').getTime()
      if (raw == null || at < cutoff) return null
      const stored = key.startsWith('other:') ? entry.other?.find((o) => o.id === key.slice(6)) : null
      // An incomplete backup may retain a reading without its custom definition.
      const displayField = unitOf(field) ? field : { ...field, ...withUnit(stored) }
      if (stored && unitKind(unitOf(stored) || unitOf(field)) !== unitKind(unitOf(displayField))) return null
      return { t: at, d: entry.d, y: toMeasurementDisplay(raw, unit, displayField) }
    })
    .filter((p): p is MeasurementPoint => p != null)
}

export function latestMeasurement(
  state: MeasurementState,
  key: string,
): { entry: MeasurementEntry; value: number } | null {
  const all = state.measurements || []
  for (let i = all.length - 1; i >= 0; i--) {
    const entry = all[i]
    const value = measurementValue(entry, key)
    if (entry && value != null) return { entry, value }
  }
  return null
}

export function measurementEntryHasValues(entry?: MeasurementEntry | null | undefined): boolean {
  return (
    MEASUREMENT_KEYS.some((k) => valid(entry?.[k], builtinUnit(k)) != null) ||
    (entry?.other || []).some((o) => valid(o?.value, unitOf(o)) != null)
  )
}

// ---- CSV columns (lib/export-csv.ts bodyCSV) ----
// A built-in field is a fixed snake_case column in cm (body fat in percent). A custom field's
// column is its name with its unit in brackets, "Muscle ratio (%)", its values in that unit; a
// legacy field without a unit stores cm, so its column says cm. A unitless field is its bare name.
export const builtinCsvColumn = (f: MeasurementField) =>
  f.csv || (f.kind === 'percent' ? 'body_fat_percent' : f.key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()) + '_cm')
export const customCsvColumn = (name: string, unit: unknown) => (unit === 'none' ? name : `${name} (${unitOf({ unit }) || 'cm'})`)
// A custom reading as the field shows it: in the field's unit, or cm for a legacy field.
export const customDisplayValue = (value: number | null | undefined, unit: unknown) =>
  unitOf({ unit }) ? toMeasurementDisplay(value, 'kg', { unit }) : value

// ---- Blood pressure as one reading (#313) ----
/** The day's blood pressure as { sys, dia, pulse } (any may be null), or null when it has none. */
export function bpOf(entry?: MeasurementEntry | null | undefined): BloodPressure | null {
  if (!entry) return null
  const sys = measurementValue(entry, 'bpSys'),
    dia = measurementValue(entry, 'bpDia'),
    pulse = measurementValue(entry, 'pulse')
  return sys != null || dia != null || pulse != null ? { sys, dia, pulse } : null
}
/** "128/82" (or one half with a dash for the other), '' for none. */
export const bpText = (bp?: Partial<BloodPressure> | null | undefined): string => (bp && (bp.sys != null || bp.dia != null) ? `${bp.sys ?? '–'}/${bp.dia ?? '–'}` : '')
/** The two series of the blood-pressure chart, in the range: { sys, dia } of { t, d, y }. */
export function bpSeries(state: MeasurementState, range = 0, now = Date.now()): { sys: MeasurementPoint[]; dia: MeasurementPoint[] } {
  return { sys: measurementSeries(state, 'bpSys', range, now), dia: measurementSeries(state, 'bpDia', range, now) }
}
/**
 * Why a blood-pressure reading cannot be saved, or null: both halves or neither, systolic above
 * diastolic, and numbers a person can have. Values as typed (mmHg, bpm).
 */
export function bpProblem({ sys = null, dia = null, pulse = null }: Partial<BloodPressure> = {}): 'pair' | 'range' | 'order' | 'pulse' | null {
  if ((sys == null) !== (dia == null)) return 'pair'
  if (sys != null && dia != null && (!inMeasurementRange('bpSys', sys) || !inMeasurementRange('bpDia', dia)))
    return 'range'
  if (sys != null && dia != null && sys <= dia) return 'order'

  if (pulse != null && !inMeasurementRange('pulse', pulse)) return 'pulse'
  return null
}
