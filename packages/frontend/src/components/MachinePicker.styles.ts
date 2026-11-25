import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  mkGb: {
    padding: '6px 10px',
    borderRadius: 'var(--r-sm)',
    fontSize: 'var(--fs-footnote)',
    color: { default: 'var(--acc-ink)', ':disabled': 'var(--label-3)' },
    position: { default: 'relative', '::before': 'absolute' },
    content: { default: null, '::before': "''" },
    inset: { default: null, '::before': '-6px -2px' },
  },
  mkGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))',
    gap: '8px',
  },
  mkTx: {
    flex: '1',
    minWidth: '0',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  mkN: {
    fontSize: 'var(--fs-subhead)',
    fontWeight: '500',
    lineHeight: '1.25',
    overflowWrap: 'anywhere',
  },
  mkC: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
  },
})

export const componentStyles = stylex.create({
  mkGh: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    margin: '18px 0 8px',
  },
})
