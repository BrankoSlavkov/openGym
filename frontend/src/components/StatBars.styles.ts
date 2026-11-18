import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sbarT: {
    position: 'relative',
    height: '8px',
    borderRadius: '4px',
    background: 'var(--surface-2)',
    gridArea: { default: null, '@media (max-width:400px)': 't' },
  },
  sbarTick: {
    position: 'absolute',
    insetBlock: '-3px',
    width: '2px',
    borderRadius: '1px',
    background: 'var(--label)',
  },
})

export const componentStyles = stylex.create({
  sstackBar: {
    display: 'flex',
    gap: '2px',
    height: '14px',
    borderRadius: '4px',
    overflow: 'hidden',
    background: 'var(--surface-2)',
  },
  sstackLegend: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
    gap: '6px 16px',
    marginTop: '10px',
  },
})
