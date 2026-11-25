import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  avEditFace: {
    position: 'relative',
    border: '0',
    padding: '0',
    background: 'none',
    borderRadius: { default: '50%', ':focus-visible': '50%' },
    cursor: 'pointer',
    color: 'inherit',
    transition: 'transform var(--fast)',
    transform: { default: null, ':active': 'scale(var(--press-scale-sm))' },
    outline: { default: null, ':focus-visible': '2.5px solid var(--acc-ink)' },
    outlineOffset: { default: null, ':focus-visible': '3px' },
  },
  avEditBadge: {
    position: 'absolute',
    right: '-2px',
    bottom: '-2px',
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    fontSize: 'var(--fs-callout)',
    boxShadow: '0 0 0 3px var(--surface)',
  },
  avPresets: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,1fr)',
    gap: '10px',
    margin: '6px 0 14px',
  },
  avCropImg: {
    position: 'absolute',
    left: '0',
    top: '0',
    transformOrigin: '0 0',
    willChange: 'transform',
    pointerEvents: 'none',
  },
  avCropRing: {
    position: 'absolute',
    inset: '0',
    borderRadius: '50%',
    pointerEvents: 'none',
    boxShadow: '0 0 0 999px rgba(0,0,0,.52),inset 0 0 0 1.5px rgba(255,255,255,.75)',
  },
})

export const componentStyles = stylex.create({
  avZoom: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    margin: '0 auto 16px',
    maxWidth: '264px',
    color: 'var(--label-2)',
    fontSize: 'var(--fs-subhead)',
  },
})
