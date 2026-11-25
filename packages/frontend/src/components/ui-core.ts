// The framework-free parts of the control set, shared by the React controls (ui.tsx) and the Solid
// ones (ui/*.solid.tsx) while both exist (migration-plan.md, A1): sizes, the number field's
// reading of what was typed, and the slider's arithmetic. Never copied into either side.
import { canonicalNumber } from '../lib/number-input.ts'

// Width of a numeric string in `ch`, for a field sized to its own digits (NumberField's
// `fit`): with tabular numerals every digit is exactly one ch, a decimal point or comma roughly half.
export const numWidthCh = (s: string) =>
  Math.max(
    1,
    Array.from(s).reduce((n, c) => n + (c === '.' || c === ',' ? 0.5 : 1), 0),
  )

/** How long a value may be and still sit beside a row's title and subtitle on a phone. */
export const VALUE_BESIDE_MAX = 14

/** A worded value on a row that also has a subtitle goes under the text on a phone (index.css .lrow-vlong). */
export const valueGoesUnder = (o: { icon?: unknown; subtitle?: unknown; children?: unknown; value?: unknown }) =>
  !!(o.icon && o.subtitle && !o.children && typeof o.value === 'string' && o.value.length > VALUE_BESIDE_MAX)

/**
 * What a number field makes of its text after an input: the canonical draft to keep on screen and
 * the number to hand on (null: emptied, for a nullable field). `bulk`: the text came in one go (a
 * paste, a drop, autofill, dictation) and is read as a written-out number, grouping signs and all.
 */
export function readNumberInput(raw: string, o: { bulk: boolean; decimal: boolean; nullable: boolean }) {
  const draft = canonicalNumber(raw, { bulk: o.bulk })
  const i = draft.indexOf('.')
  // A whole-number field keeps what was typed after a separator on screen until blur and
  // counts only the part before it: cutting the separator off at each keystroke read 8.5 as 85.
  const whole = !o.decimal && i !== -1 ? draft.slice(0, i) : draft
  const value = whole === '' || whole === '.' ? (o.nullable ? null : 0) : Math.max(0, parseFloat(whole))
  return { draft, value }
}

/** Input types that put a whole number in at once (dictation, autofill), not key by key. */
export const isBulkInput = (e: InputEvent) => {
  const kind = e.inputType || ''
  return (
    /^insertFrom|^insertReplacementText$/.test(kind) ||
    (kind !== 'insertCompositionText' && !e.isComposing && String(e.data ?? '').length > 1)
  )
}

/* ---------------------------- slider ---------------------------- */

// A finger is ~22px wide, so a touch that far off the knob still means "the knob", not "jump".
export const SLIDER_GRAB_PX = 22

const rtl = () => typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
const fit = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v * 1000) / 1000))

/** Where the knob sits along the track, 0 to 100. */
export const sliderPct = (value: number, min: number, max: number) =>
  Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))

/** The value under a pointer at `clientX` on a track whose box is `r`. */
export function sliderValueAt(clientX: number, r: DOMRect, o: { min: number; max: number; step: number }) {
  // The fraction is read from the physical left edge, then mirrored in RTL where the
  // minimum sits at the inline-start (right) end of the track.
  let f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
  if (rtl()) f = 1 - f
  const raw = o.min + f * (o.max - o.min)
  // step can be fractional (0.1): fit() rounds away the binary noise
  return fit(Math.round(raw / o.step) * o.step, o.min, o.max)
}

/** How far from the knob a pointer landed, or 0 when it is too far off to mean the knob. */
export function sliderGrab(clientX: number, r: DOMRect, pct: number) {
  // The knob is measured from inline-start: left in LTR, right in RTL.
  const knobX = rtl() ? r.right - (pct / 100) * r.width : r.left + (pct / 100) * r.width
  const d = clientX - knobX
  return Math.abs(d) <= SLIDER_GRAB_PX ? d : 0
}

/** The value after an arrow key, or null for any other key. */
export function sliderKey(key: string, value: number, o: { min: number; max: number; step: number }) {
  // The arrow pointing at the inline-end (max) end still increases; in RTL that is Left.
  const inc = rtl() ? 'ArrowLeft' : 'ArrowRight'
  const dec = rtl() ? 'ArrowRight' : 'ArrowLeft'
  const d = key === inc || key === 'ArrowUp' ? o.step : key === dec || key === 'ArrowDown' ? -o.step : 0
  return d ? fit(value + d, o.min, o.max) : null
}
