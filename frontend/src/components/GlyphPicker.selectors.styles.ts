import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- glyph picker (replaces the emoji grid) --- */
  glyphGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5,1fr)',
    gap: '9px',
  },
  glyphCell: {
    aspectRatio: '1',
    borderRadius: '13px',
    background: 'var(--surface)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.5rem',
    color: 'var(--label)',
    transition: 'background var(--fast),color var(--fast),transform var(--fast)',
  },
  glyphCellActive: { transform: 'scale(var(--press-scale-sm))' },
  glyphCellOn: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
})

export const selectors = [
  [892, ['.glyph-grid', selectorStyles.glyphGrid]],
  [893, ['.glyph-cell', selectorStyles.glyphCell, true]],
  [894, ['.glyph-cell:active', selectorStyles.glyphCellActive]],
  [895, ['.glyph-cell.on', selectorStyles.glyphCellOn]],
]
