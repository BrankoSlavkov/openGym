import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  voiceSldEnds: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 'var(--fs-caption, 12px)',
    color: 'var(--label-2)',
  },
})

export const componentStyles = stylex.create({
  voiceSldH: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: '12px',
  },
})
