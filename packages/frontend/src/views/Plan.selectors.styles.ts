import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ---------------------------------------------------------------- Plan -- */
  /* Schedule | Routines (views/Plan.jsx). A settings-like page, one column at every width. */
  planViews: { marginBottom: '18px' },
  planViewsButton: {
    minHeight: '34px',
    fontSize: 'var(--fs-subhead)',
  },
  planPlanModeLrowT: { whiteSpace: 'nowrap' },
  /* The control takes the rest of the row when it fits, and a full line of its own when it does
     not, rather than squeezing "Fixed Week" onto two lines. */
  planModeSegInline: {
    flex: '1 1 200px',
    minWidth: '0',
  },
  planModeSegInlineButton: { whiteSpace: 'nowrap' },
  planModeLocked: {
    marginInlineStart: 'auto',
    textAlign: 'end',
  },
  planSecH: {
    margin: '22px 0 8px',
    gap: '8px',
    flexWrap: 'wrap',
  },
  /* Long words (German "Hinzufügen") push the loop's buttons off a 320 px screen; they drop
     to their own line instead and stay on the trailing edge. */
  planSecHPlanSecActs: { marginInlineStart: 'auto' },
  planSecHSecH4: { margin: '0' },
  planRoutinesBar: { marginTop: '0' },
  planTextbtn: {
    color: 'var(--acc-ink)',
    fontSize: 'var(--fs-callout)',
    padding: '6px 4px',
    position: 'relative',
  },
  planTextbtnBefore: {
    content: "''",
    position: 'absolute',
    inset: '-6px',
  },
  planSectF: { margin: '0 0 4px' },
  planListSectF: { paddingTop: '8px' },
  /* a weekday: short day name, the routine's glyph (a moon on a rest day), what is on it */
  planDayN: {
    minWidth: '30px',
    flex: 'none',
    whiteSpace: 'nowrap',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '600',
    color: 'var(--label-2)',
  },
  planDayNToday: { color: 'var(--acc-ink)' },
  /* Arabic names the whole day: one column wide enough for the longest keeps the glyphs aligned */
  planDayNRtl: { minWidth: '88px' },
  itemLrowIRest: {
    background: 'var(--surface-3)',
    color: 'var(--label-2)',
  },
  /* the loop: a numbered position, lit when up next, a tick once done this round */
  planOrder: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '600',
    color: 'var(--label-2)',
    background: 'var(--surface-3)',
    '--icon-stroke': '2.6',
  },
  planOrderNext: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  rotationRowIsDoneTt: { color: 'var(--label-2)' },
  /* Edit mode, as on an iPhone: a red minus at the start, a handle at the end */
  plan: { transition: 'transform var(--fast) var(--ease)' },
})

export const selectors = [
  [1392, ['.plan-views', selectorStyles.planViews]],
  [1393, ['.plan-views button', selectorStyles.planViewsButton]],
  [1394, ['.plan .plan-mode .lrow-t', selectorStyles.planPlanModeLrowT]],
  [1395, ['.plan-mode .seg-inline', selectorStyles.planModeSegInline]],
  [1396, ['.plan-mode .seg-inline button', selectorStyles.planModeSegInlineButton]],
  [1397, ['.plan-mode-locked', selectorStyles.planModeLocked]],
  [1398, ['.plan-sec-h', selectorStyles.planSecH]],
  [1399, ['.plan-sec-h>.plan-sec-acts', selectorStyles.planSecHPlanSecActs]],
  [1400, ['.plan-sec-h h4.sec', selectorStyles.planSecHSecH4]],
  [1401, ['.plan-routines-bar', selectorStyles.planRoutinesBar]],
  [1402, ['.plan-textbtn', selectorStyles.planTextbtn]],
  [1403, ['.plan-textbtn::before', selectorStyles.planTextbtnBefore]],
  [1404, ['.plan .sect-f', selectorStyles.planSectF]],
  [1405, ['.plan .list+.sect-f', selectorStyles.planListSectF]],
  [1406, ['.plan-day-n', selectorStyles.planDayN]],
  [1407, ['.plan-day-n.today', selectorStyles.planDayNToday]],
  [1408, ['[dir="rtl"] .plan-day-n', selectorStyles.planDayNRtl]],
  [1409, ['.item .lrow-i.rest', selectorStyles.itemLrowIRest]],
  [1410, ['.plan-order', selectorStyles.planOrder, true]],
  [1411, ['.plan-order.next', selectorStyles.planOrderNext]],
  [1412, ['.rotation-row.is-done .tt', selectorStyles.rotationRowIsDoneTt]],
  [1413, ['.plan [data-reorder-row]', selectorStyles.plan]],
]
