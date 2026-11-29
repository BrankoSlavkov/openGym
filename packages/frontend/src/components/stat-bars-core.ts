// The Stats bar system's shared rules (migration-plan.md, D5a): the scale as a CSS percentage, the
// row's classes and the legend swatch's style, for StatBars.tsx (React) and StatBars.solid.tsx (Solid).

/** A 0..1 fraction as a CSS percentage, clamped, without trailing zeros: 0.4 → "40%". */
export const pct = (f: number) =>
  (Math.max(0, Math.min(1, Number(f) || 0)) * 100).toFixed(2).replace(/\.?0+$/, '') + '%'

/** The row's classes: the tone, `tap` when it opens something, and the caller's own. */
export const barRowClass = (tone: string, tap: boolean, extra = '') =>
  'sbar-row ' + tone + (tap ? ' tap' : '') + (extra ? ' ' + extra : '')

/** Where the target band starts and how wide it is. */
export const bandBox = (band: readonly [number, number]) => ({
  start: pct(band[0]),
  width: pct(Math.max(0, band[1] - band[0])),
})

/** The plan tick's inline start: 2px wide, centred on its place. */
export const tickStart = (tick: number) => `calc(${pct(tick)} - 1px)`

/** A legend swatch's colour (as `--m`) and opacity, or nothing when it has neither. */
export const swatchStyle = (color?: string, opacity?: number) =>
  color || opacity != null ? { m: color, opacity } : null

/** A StackBar's accessible name: the caller's words, then every part with its value. */
export const stackLabel = <P extends { label: string }>(ariaLabel: string, parts: P[], fmt: (p: P) => unknown) =>
  ariaLabel + ': ' + parts.map((p) => p.label + ' ' + (fmt(p) as string)).join(', ')
