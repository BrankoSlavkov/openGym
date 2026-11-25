import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  progBar: {
    height: '4px',
    borderRadius: '2px',
    background: 'var(--surface-3)',
    marginTop: '10px',
    overflow: 'hidden',
  },
  progPct: {
    flex: 'none',
    display: 'flex',
    alignItems: 'baseline',
    gap: '3px',
    background: 'var(--surface-2)',
    borderRadius: '10px',
    padding: '0 10px',
  },
})
