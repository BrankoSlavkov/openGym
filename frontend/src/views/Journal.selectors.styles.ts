import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ---------------------------------------------------------- journal -- */
  /* Stats → More → Journal (views/Journal.jsx): a feed of notes. The note is the content, so it gets
     the body size and three lines; the heading and the "where and when" line stay small. */
  journalSearchf: { marginBottom: '8px' },
  journalChips: { margin: '0 -4px 2px' },
  jnFoldersOnIcnLastChild: {
    fontSize: 'var(--fs-caption)',
    marginInlineStart: '-2px',
  },
  jnFiltersChipIcnLastChild: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-3)',
  },
  jnFiltersOnIcnLastChild: { color: 'inherit' },
  jnKindsChipDim: {
    fontVariantNumeric: 'tabular-nums',
    marginInlineStart: '2px',
  },
  jnSave: {
    background: 'transparent',
    boxShadow: 'inset 0 0 0 1px var(--sep)',
    color: 'var(--acc-ink)',
  },
  jnGroupSec: { marginTop: '18px' },
  jnRow: { alignItems: 'flex-start' },
  jnRowLrowI: { marginTop: '2px' },
  jnGymJnIJnRecovery: {
    background: 'color-mix(in srgb,var(--teal) 16%,transparent)',
    color: 'var(--teal-ink)',
  },
  jnStandingJnIJnTip: {
    background: 'color-mix(in srgb,var(--yellow) 18%,transparent)',
    color: 'var(--gold-ink)',
  },
  jnGymJnStandingJnTip: { background: 'var(--surface-3)' },
  jnNone: {
    textAlign: 'center',
    padding: '28px 12px',
  },
  jnViewKind: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '6px',
    textTransform: 'none',
  },
  /* Settings → Data → Delete workouts only: the count, said before anything happens. */
  delWkCountB: {
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
  },
  /* A check-in's blood pressure: two numbers and a slash in one row (views/Measurements.jsx). */
  measureBpMeasureInput: { gap: '6px' },
  measureBpBpSlash: {
    color: 'var(--label-3)',
    fontSize: 'var(--fs-title3)',
  },
  measureNote: { marginTop: '10px' },
  measureHistoryMeasureNoteLine: {
    marginTop: '6px',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  /* A day's recovery sessions in the day sheet (sheets.jsx DayOverride), stacked like a list. */
  dayRecov: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
})

export const selectors = [
  [1781, ['.journal .searchf', selectorStyles.journalSearchf]],
  [1782, ['.journal .chips', selectorStyles.journalChips]],
  [1783, ['.jn-folders .chip.on .icn:last-child', selectorStyles.jnFoldersOnIcnLastChild]],
  [1784, ['.jn-filters .chip .icn:last-child', selectorStyles.jnFiltersChipIcnLastChild]],
  [1785, ['.jn-filters .chip.on .icn:last-child', selectorStyles.jnFiltersOnIcnLastChild]],
  [1786, ['.jn-kinds .chip .dim', selectorStyles.jnKindsChipDim]],
  [1787, ['.jn-save', selectorStyles.jnSave]],
  [1788, ['.jn-group .sec', selectorStyles.jnGroupSec]],
  [1789, ['.jn-row', selectorStyles.jnRow]],
  [1790, ['.jn-row .lrow-i', selectorStyles.jnRowLrowI]],
  [1791, ['.jn-gym .jn-i,.jn-recovery .jn-i', selectorStyles.jnGymJnIJnRecovery]],
  [1792, ['.jn-standing .jn-i,.jn-tip .jn-i', selectorStyles.jnStandingJnIJnTip]],
  [
    1793,
    [
      '@supports not (color: color-mix(in srgb, red 50%, blue))',
      [['.jn-gym .jn-i,.jn-recovery .jn-i,.jn-standing .jn-i,.jn-tip .jn-i', selectorStyles.jnGymJnStandingJnTip]],
    ],
  ],
  [1794, ['.jn-none', selectorStyles.jnNone]],
  [1795, ['.jn-view-kind', selectorStyles.jnViewKind]],
  [1796, ['.del-wk-count b', selectorStyles.delWkCountB]],
  [1797, ['.measure-bp .measure-input', selectorStyles.measureBpMeasureInput]],
  [1798, ['.measure-bp .bp-slash', selectorStyles.measureBpBpSlash]],
  [1799, ['.measure-note', selectorStyles.measureNote]],
  [1800, ['.measure-history .measure-note-line', selectorStyles.measureHistoryMeasureNoteLine]],
  [1801, ['.day-recov', selectorStyles.dayRecov]],
]
