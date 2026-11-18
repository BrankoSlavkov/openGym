import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trBars: {
    display: 'grid',
    gridAutoFlow: 'column',
    gridAutoColumns: '1fr',
    gap: '6px',
    height: '118px',
    alignItems: 'end',
  },
  trBarN: {
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-2)',
    fontVariantNumeric: 'tabular-nums',
    alignSelf: 'end',
  },
  trBarL: {
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-3)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    alignSelf: 'end',
  },
  trTile: {
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '12px 14px',
    minWidth: '0',
  },
  trTileL: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
  },
  trTileV: {
    fontSize: 'var(--fs-title3)',
    fontWeight: '650',
    letterSpacing: 'var(--ls-title)',
    marginTop: '2px',
    fontVariantNumeric: 'tabular-nums',
    overflowWrap: 'anywhere',
  },
  trTiles: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(2,minmax(0,1fr))', '@media (min-width:640px)': 'repeat(4,minmax(0,1fr))' },
    gap: '10px',
  },
  trLineT: {
    flex: '1 1 55%',
    minWidth: '0',
    fontSize: 'var(--fs-callout)',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
  },
  trWeightV: {
    fontSize: 'var(--fs-title2)',
    fontWeight: '650',
    fontVariantNumeric: 'tabular-nums',
  },
  trWoD: {
    gridArea: 'd',
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
  },
  trWoN: {
    gridArea: 'n',
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    letterSpacing: 'var(--ls-body)',
  },
  trWoM: {
    gridArea: 'm',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    fontVariantNumeric: 'tabular-nums',
  },
  trWoC: {
    gridArea: 'c',
    color: 'var(--label-3)',
    fontSize: 'var(--fs-footnote)',
  },
  trWoB: {
    padding: '0 14px 6px',
  },
  trPr: {
    color: 'var(--yellow)',
    fontSize: 'var(--fs-footnote)',
  },
  trNote: {
    flexBasis: '100%',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    fontStyle: 'italic',
  },
  trBy: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    marginTop: '6px',
  },
  trWeekGrid: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(7,minmax(0,1fr))', '@media (max-width:520px)': '1fr' },
    gap: '4px',
  },
  trDayN: {
    display: 'block',
    fontSize: 'var(--fs-caption)',
    fontWeight: '600',
    color: 'var(--label-2)',
    minWidth: '34px',
  },
  trBadge: {
    fontSize: 'var(--fs-caption2)',
    fontWeight: '600',
    padding: '1px 7px',
    borderRadius: '99px',
    color: 'var(--acc-ink)',
    background: 'var(--acc-soft)',
  },
  trLineI: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
  },
  trDhT: {
    minWidth: '0',
  },
  trFoot: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
    margin: '16px 4px 0',
    lineHeight: 'var(--lh-small)',
  },
  trFootA: {
    marginTop: '16px',
    display: 'flex',
    justifyContent: 'flex-start',
  },
})

export const componentStyles = stylex.create({
  trWeight: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '16px',
    justifyContent: 'space-between',
  },
  trWoH: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    gridTemplateAreas: "'d c' 'n c' 'm c' 'p c'",
    alignItems: 'center',
    width: '100%',
    padding: '12px 14px',
    background: 'none',
    border: '0',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    rowGap: '1px',
  },
  trDh: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    margin: '8px 0 16px',
  },
  trTabs: {
    marginBottom: '16px',
  },
  trPane: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
})
