// The duration wheels are Solid now (DurationWheel.solid.tsx, migration-plan.md A4; the hours and
// minutes wheel the Coach intake draws is duration-wheel/HourMinuteWheel.solid.tsx, C6). This file
// only re-exports `durationSheet` and the wheel's measures, so the React callers (and their
// `vi.mock`s) keep their import until they move.
export { durationSheet } from './DurationWheel.solid.tsx'
export { WHEEL_ITEM, SETTLE_MS } from './duration-wheel-core.ts'
