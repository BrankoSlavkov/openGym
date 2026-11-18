import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- slider --- */
  sld: {
    position: 'relative',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    cursor: 'pointer',
    touchAction: 'none',
  },
  sldKnob: {
    position: 'absolute',
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    background: '#fff',
    transform: 'translateX(-50%)',
    boxShadow: '0 4px 10px rgba(0,0,0,.22),0 1px 2px rgba(0,0,0,.16)',
    transition: 'transform var(--fast) var(--ease)',
  },
  sldDraggingSldKnob: { transform: 'translateX(-50%) scale(1.14)' },
})

export const selectors = [
  [419, ['.sld', selectorStyles.sld]],
  [420, ['.sld-knob', selectorStyles.sldKnob, true]],
  [421, ['.sld.dragging .sld-knob', selectorStyles.sldDraggingSldKnob]],
]
