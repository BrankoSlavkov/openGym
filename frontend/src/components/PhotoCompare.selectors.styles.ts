import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* The comparison (#950): cells of one shape in centred rows, or the slider; a photo can be dragged. */
  pcmpCellImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
    WebkitUserSelect: 'none',
    userSelect: 'none',
    pointerEvents: 'none',
  },
  pcmpCellPpPill: {
    insetInlineStart: '8px',
    bottom: '8px',
    fontSize: 'var(--fs-caption)',
  },
  pcmpSlider: {
    flex: 'none',
    borderRadius: '16px',
  },
  pcmpSliderPpImg: { objectFit: 'cover' },
  pcmpSliderPpPill: {
    bottom: '12px',
    fontSize: 'var(--fs-caption)',
  },
  pcmpSliderFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '3px',
  },
  pcmpFootSeg: { width: 'min(100%,320px)' },
})

export const selectors = [
  [551, ['.pcmp-cell img', selectorStyles.pcmpCellImg]],
  [552, ['.pcmp-cell .pp-pill', selectorStyles.pcmpCellPpPill]],
  [553, ['.pcmp-slider', selectorStyles.pcmpSlider]],
  [554, ['.pcmp-slider .pp-img', selectorStyles.pcmpSliderPpImg]],
  [555, ['.pcmp-slider .pp-pill', selectorStyles.pcmpSliderPpPill]],
  [556, ['.pcmp-slider:focus-visible', selectorStyles.pcmpSliderFocusVisible]],
  [557, ['.pcmp-foot .seg', selectorStyles.pcmpFootSeg]],
]
