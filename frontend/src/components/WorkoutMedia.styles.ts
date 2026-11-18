import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  wmedia: {
    margin: '4px 0 12px',
  },
  wmediaGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill,minmax(72px,1fr))',
    gap: '8px',
  },
})
