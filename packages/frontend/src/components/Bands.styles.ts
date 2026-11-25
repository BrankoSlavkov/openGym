import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  bandrow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px',
    padding: '4px 8px',
    borderBottom: { default: '1px solid var(--sep)', ':last-child': '0' },
  },
  bandrowMain: {
    flex: '1',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '44px',
    textAlign: 'left',
    minWidth: '0',
  },
  bandrowName: {
    flex: '1',
    minWidth: '0',
    overflowWrap: 'anywhere',
  },
  bandedit: {
    flexBasis: '100%',
    display: 'grid',
    gap: '10px',
    padding: '4px 0 12px',
  },
  bandswatches: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
  },
  banddots: {
    display: 'inline-flex',
    gap: '3px',
    verticalAlign: 'middle',
    marginLeft: '4px',
  },
})
