import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  chList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    marginTop: '14px',
  },
  chBody: {
    flex: '1',
    minWidth: '0',
  },
  chT: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: '10px',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '500',
    letterSpacing: '-.01em',
    lineHeight: '1.3',
  },
  chName: {
    minWidth: '0',
    textWrap: 'pretty',
  },
  chOk: {
    fontSize: 'var(--fs-caption)',
    '--icon-stroke': '2.6',
  },
  chChev: {
    fontSize: 'var(--fs-caption)',
    marginInlineStart: '4px',
    color: 'var(--label-3)',
  },
  chItemN: {
    minWidth: '0',
    overflowWrap: 'anywhere',
  },
  chItemD: {
    flex: 'none',
    color: 'var(--label-2)',
    fontVariantNumeric: 'tabular-nums',
  },
  cardFoldT: {
    flex: '1',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: '0',
  },
  cardFoldK: {
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
  },
  cardFoldS: {
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    lineHeight: '1.25',
    overflowWrap: 'break-word',
  },
  cardFoldB: {
    marginTop: '14px',
  },
  chShelfH: {
    margin: '20px 0 8px',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '600',
    letterSpacing: '-.004em',
    color: 'var(--label)',
  },
  chShelf: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill,minmax(84px,1fr))',
    gap: '8px',
    paddingTop: '6px',
  },
  chSlot: {
    width: '11px',
    height: '11px',
    margin: '0 4px',
    borderRadius: '50%',
    boxShadow: 'inset 0 0 0 1.5px var(--label-3)',
  },
})

export const componentStyles = stylex.create({
  chItems: {
    listStyle: 'none',
    margin: '10px 0 0',
    padding: '0',
    paddingInlineStart: '44px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  chShelfEmpty: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 14px',
    borderRadius: '12px',
    background: 'var(--surface-2)',
  },
})
