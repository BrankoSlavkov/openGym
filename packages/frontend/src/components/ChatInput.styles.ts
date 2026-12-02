import * as stylex from '@stylexjs/stylex'

// The Coach's message box (was in coach.css). The height is set below: as tall as the text, up to
// 40% of the screen above the keyboard, or 70% opened into the tall editor.
export const styles = stylex.create({
  box: {
    flex: 1,
    minHeight: 44,
    resize: 'none',
    borderRadius: 22,
    padding: '11px 16px',
    overflowY: 'auto',
    fontSize: 'var(--fs-callout)',
    lineHeight: 1.35,
    backgroundColor: 'var(--surface)',
    color: 'var(--label)',
    border: 'none',
    outline: 'none',
    fontFamily: 'inherit',
    letterSpacing: '-.008em',
    boxShadow: { default: null, ':focus': 'inset 0 0 0 1.5px var(--acc)' },
    '::placeholder': { color: 'var(--label-3)' },
  },
  boxTall: { borderRadius: 18 },
  // The toggle between the growing box and the tall editor, on the box's top corner.
  grow: {
    position: 'absolute',
    top: -30,
    left: 4,
    width: 28,
    height: 28,
    borderRadius: 99,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--fs-subhead)',
    backgroundColor: 'var(--surface)',
    color: 'var(--label-2)',
    boxShadow: '0 1px 3px rgba(0,0,0,.18)',
  },
})
