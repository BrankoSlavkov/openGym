import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  hmCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
  },
  hmBody: {
    display: 'flex',
  },
  hmGrid: {
    display: 'flex',
    gap: '3px',
  },
})

export const componentStyles = stylex.create({
  hmMonths: {
    display: 'flex',
    marginInlineStart: '28px',
    marginBottom: '5px',
  },
  hmDays: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    flex: 'none',
    width: '28px',
  },
})
