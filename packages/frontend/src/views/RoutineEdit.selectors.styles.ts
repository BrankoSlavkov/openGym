import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ----------------------------------------------------------------- list -- */
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '10px 12px',
    minHeight: '60px',
    transition: 'background var(--fast)',
    textAlign: 'start',
    width: '100%',
  },
  itemTapHostActive: { background: 'var(--press-fill)' },
  routineList: { position: 'relative' },
  /* The routine editor's rail (P4): the superset link beside Move up over Move down. Each button is
     40px wide; up and down reach into the row's padding, so each is a 40x40 target and the link a
     40px square, where they were 28x24 and 32x28 in three separate places. */
  reRail: {
    flex: 'none',
    display: 'grid',
    gridTemplateColumns: '40px 40px',
    gridTemplateRows: '30px 30px',
    columnGap: '4px',
    alignItems: 'stretch',
    marginBlock: '-4px',
  },
  reRailIconbtn: {
    width: 'auto',
    height: 'auto',
    borderRadius: '9px',
    fontSize: 'var(--fs-subhead)',
    position: 'relative',
    background: 'var(--surface-2)',
  },
  reRailReLink: {
    gridColumn: '1',
    gridRow: '1 / span 2',
    alignSelf: 'center',
    height: '40px',
  },
  reRailReUp: {
    gridColumn: '2',
    gridRow: '1',
    borderEndStartRadius: '4px',
    borderEndEndRadius: '4px',
  },
  reRailReDown: {
    gridColumn: '2',
    gridRow: '2',
    marginTop: '2px',
    borderStartStartRadius: '4px',
    borderStartEndRadius: '4px',
  },
  reRailReUpBefore: { inset: '-10px -2px 0' },
  reRailReDownBefore: { inset: '0 -2px -10px' },
  reRailReLinkBefore: { inset: '-2px' },
  reRailReLinkSpan: { display: 'block' },
  reRailIconbtnOnSs: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
  /* the routine's actions (P4): a grouped list, then Delete apart, red, saying what it removes */
  reActs: { marginTop: '14px' },
  reActs2: { marginTop: '22px' },
  reActI: {
    flex: 'none',
    fontSize: 'var(--fs-title3)',
    color: 'var(--acc-ink)',
  },
  reDangerReActI: { color: 'var(--red)' },
  reActsLrowBefore: { insetInlineStart: '46px' },
  lrowDisabled: {
    opacity: '.45',
    cursor: 'default',
  },
  /* the exercise sheet's Delete (P6): its own group at the end of the sheet */
  exDel: { marginTop: '24px' },
  exDel2: { marginTop: '16px' },
  exDelI: {
    flex: 'none',
    fontSize: 'var(--fs-title3)',
  },
  exMergeI: { color: 'var(--acc-ink)' },
  lrowDisabledActive: { background: 'none' },
})

export const selectors = [
  [210, ['.list', selectorStyles.list]],
  [211, ['.item', selectorStyles.item, true]],
  [212, ['.item:not(.tap-host):active', selectorStyles.itemTapHostActive]],
  [213, ['.routine-list', selectorStyles.routineList]],
  [214, ['.re-rail', selectorStyles.reRail]],
  [215, ['.re-rail .iconbtn', selectorStyles.reRailIconbtn]],
  [216, ['.re-rail .re-link', selectorStyles.reRailReLink]],
  [217, ['.re-rail .re-up', selectorStyles.reRailReUp]],
  [218, ['.re-rail .re-down', selectorStyles.reRailReDown]],
  [219, ['.re-rail .re-up::before', selectorStyles.reRailReUpBefore]],
  [220, ['.re-rail .re-down::before', selectorStyles.reRailReDownBefore]],
  [221, ['.re-rail .re-link::before', selectorStyles.reRailReLinkBefore]],
  [222, ['.re-rail span.re-link', selectorStyles.reRailReLinkSpan]],
  [223, ['.re-rail .iconbtn.on-ss', selectorStyles.reRailIconbtnOnSs]],
  [224, ['.re-acts', selectorStyles.reActs]],
  [225, ['.re-acts+.re-acts', selectorStyles.reActs2]],
  [226, ['.re-act-i', selectorStyles.reActI]],
  [227, ['.re-danger .re-act-i', selectorStyles.reDangerReActI]],
  [228, ['.re-acts .lrow+.lrow::before', selectorStyles.reActsLrowBefore]],
  [229, ['.lrow:disabled', selectorStyles.lrowDisabled]],
  [230, ['.ex-del', selectorStyles.exDel]],
  [231, ['.ex-del+.ex-del', selectorStyles.exDel2]],
  [232, ['.ex-del-i', selectorStyles.exDelI]],
  [233, ['.ex-merge-i', selectorStyles.exMergeI]],
  [234, ['.lrow:disabled:active', selectorStyles.lrowDisabledActive]],
]
