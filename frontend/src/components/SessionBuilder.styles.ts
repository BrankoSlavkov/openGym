import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sbActions: {
    display: 'grid',
    gap: '8px',
    marginTop: '16px',
  },
  sbActions2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    alignItems: 'stretch',
  },
})
