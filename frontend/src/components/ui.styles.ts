import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sldTrack: {
    position: 'absolute',
    insetInlineStart: '0',
    insetInlineEnd: '0',
    height: '6px',
    borderRadius: '99px',
    background: 'var(--surface-3)',
    overflow: 'hidden',
  },
  sldFill: {
    display: 'block',
    height: '100%',
    background: 'var(--acc)',
    borderRadius: '99px',
  },
})
