import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  card: {
    textAlign: 'center',
    color: 'var(--label-2)',
    fontSize: 'var(--fs-subhead)',
    lineHeight: 1.45,
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '28px 20px 22px',
    marginBlock: '4px 16px',
  },
  inSection: {
    background: 'none',
    marginBlock: 0,
    padding: '22px 16px 18px',
  },
  icon: {
    fontSize: '1.875rem',
    color: 'var(--label-2)',
    marginBottom: 10,
    display: 'flex',
    justifyContent: 'center',
  },
  title: {
    fontSize: 'var(--fs-body)',
    fontWeight: 600,
    color: 'var(--label)',
    marginBottom: 4,
  },
  text: {
    textWrap: 'pretty',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
})
