import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ------------------------------------------------------------ week strip -- */
  week: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '4px',
  },
  wday: {
    flex: '1',
    textAlign: 'center',
    padding: '8px 2px 9px',
    borderRadius: '10px',
    background: 'none',
    border: 'none',
    transition: 'background var(--fast)',
  },
  /* The weekday initials in the readable grey and in their own case (Mo, Tu), as the Plan list writes
     them: the tiny tracked capitals in the faint grey were 2.6:1 (design review 1.4.5). */
  wdayLbl: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    fontWeight: '500',
    letterSpacing: '0',
  },
  wdayNum: {
    fontSize: 'var(--fs-body)',
    fontWeight: '400',
    letterSpacing: '-.012em',
    display: 'grid',
    placeItems: 'center',
    inlineSize: 'max(31px, 1.65em)',
    blockSize: 'max(31px, 1.65em)',
    borderRadius: '50%',
    margin: '2px auto',
  },
  wdayDot: {
    width: '5px',
    height: '5px',
    borderRadius: '50%',
    background: 'transparent',
    margin: '0 auto',
  },
  wdayDotPlan: { background: 'var(--label-3)' },
  wdayDotOvr: { background: 'var(--orange)' },
  wdayDotDone: { background: 'var(--acc)' },
  /* a day off with a note on it (#261, lib/day-notes.js): the same colour on every calendar */
  wdayDotNoted: { background: 'var(--indigo)' },
  wdayActive: { background: 'var(--press-fill)' },
  wdayTodayNum: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    fontWeight: '600',
  },
})

export const selectors = [
  [199, ['.week', selectorStyles.week]],
  [200, ['.wday', selectorStyles.wday, true]],
  [201, ['.wday .lbl', selectorStyles.wdayLbl]],
  [202, ['.wday .num', selectorStyles.wdayNum, true]],
  [203, ['.wday .dot', selectorStyles.wdayDot]],
  [204, ['.wday .dot.plan', selectorStyles.wdayDotPlan]],
  [205, ['.wday .dot.ovr', selectorStyles.wdayDotOvr]],
  [206, ['.wday .dot.done', selectorStyles.wdayDotDone]],
  [207, ['.wday .dot.noted', selectorStyles.wdayDotNoted]],
  [208, ['.wday:active', selectorStyles.wdayActive]],
  [209, ['.wday.today .num', selectorStyles.wdayTodayNum, true]],
]
