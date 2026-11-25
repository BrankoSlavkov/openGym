import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trPhWait: {
    aspectRatio: '3/4',
    maxHeight: '70vh',
  },
  trPhN: {
    color: 'var(--label-2)',
    fontWeight: '500',
    fontVariantNumeric: 'tabular-nums',
  },
  trPhGrid: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(3,minmax(0,1fr))', '@media (min-width:640px)': 'repeat(4,minmax(0,1fr))' },
    gap: '6px',
  },
})

export const componentStyles = stylex.create({
  trPhBig: {
    margin: '0 0 10px',
    borderRadius: '12px',
    overflow: 'hidden',
    background: 'var(--surface-2)',
  },
})
