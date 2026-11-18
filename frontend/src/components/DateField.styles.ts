import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  datepMonths: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3,1fr)',
    gap: '8px',
    marginTop: '10px',
  },
  datepToday: {
    marginTop: '12px',
    width: '100%',
  },
})

export const componentStyles = stylex.create({
  datepTitle: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '44px',
    padding: '0 8px',
    borderRadius: '10px',
    minWidth: '0',
    background: { default: null, ':active': 'var(--surface)' },
  },
})
