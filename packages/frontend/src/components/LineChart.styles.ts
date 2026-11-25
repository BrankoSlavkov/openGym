import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ctip: {
    position: 'absolute',
    left: '0',
    top: '0',
    background: 'var(--surface-raised)',
    borderRadius: '8px',
    padding: '4px 10px',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
    whiteSpace: 'nowrap',
    maxWidth: 'calc(100% - 8px)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    pointerEvents: 'none',
    boxShadow: 'inset 0 0 0 var(--hair) var(--raised-line),0 6px 18px -4px rgba(0,0,0,.4)',
  },
})
