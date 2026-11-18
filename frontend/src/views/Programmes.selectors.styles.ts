import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Programmes (#159, views/Programmes.jsx): the running one on Home, in Plan and on its own screen.
     Every row keeps to one line on a 320px phone: the name gives way, the chip never does. */
  progChip: {
    maxWidth: '100%',
    margin: '0 0 8px',
    color: 'var(--acc-ink)',
  },
  progChipSpan: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  progStripGrow: {
    flex: '1',
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  progStripTag: { flex: 'none' },
  progStripSvg: {
    flex: 'none',
    color: 'var(--acc-ink)',
  },
  progRun: { marginBottom: '16px' },
  progRunProgName: {
    fontWeight: '500',
    fontSize: 'var(--fs-body)',
    lineHeight: '1.25',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  progRunTag: {
    flex: 'none',
    whiteSpace: 'nowrap',
  },
  progBarSpan: {
    display: 'block',
    height: '100%',
    background: 'var(--acc)',
    borderRadius: '2px',
  },
  progActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '10px',
  },
  progActionsCol: {
    flexDirection: 'column',
    marginTop: '16px',
  },
  progLiftLrowT: { fontSize: 'var(--fs-subhead)' },
  progPctNum: {
    width: '4ch',
    minHeight: '40px',
    textAlign: 'end',
    background: 'none',
    border: 'none',
    outline: 'none',
    fontSize: 'var(--fs-body)',
    fontWeight: '500',
  },
  progPctI: {
    fontStyle: 'normal',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
  },
  lrowProgNowLrowT: {
    color: 'var(--acc-ink)',
    fontWeight: '600',
  },
  progWeeksStp: {
    flex: 'none',
    width: '136px',
  },
})

export const selectors = [
  [773, ['.prog-chip', selectorStyles.progChip]],
  [774, ['.prog-chip span', selectorStyles.progChipSpan]],
  [775, ['.prog-strip .grow', selectorStyles.progStripGrow]],
  [776, ['.prog-strip .tag', selectorStyles.progStripTag]],
  [777, ['.prog-strip svg', selectorStyles.progStripSvg]],
  [778, ['.prog-run', selectorStyles.progRun]],
  [779, ['.prog-run .prog-name', selectorStyles.progRunProgName]],
  [780, ['.prog-run .tag', selectorStyles.progRunTag]],
  [781, ['.prog-bar span', selectorStyles.progBarSpan]],
  [782, ['.prog-actions', selectorStyles.progActions]],
  [783, ['.prog-actions.col', selectorStyles.progActionsCol]],
  [784, ['.prog-lift .lrow-t', selectorStyles.progLiftLrowT]],
  [785, ['.prog-pct .num', selectorStyles.progPctNum]],
  [786, ['.prog-pct i', selectorStyles.progPctI]],
  [787, ['.lrow.prog-now .lrow-t', selectorStyles.lrowProgNowLrowT]],
  [788, ['.prog-weeks .stp', selectorStyles.progWeeksStp]],
]
