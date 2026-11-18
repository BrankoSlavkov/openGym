import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* A logged workout's photos and videos (WorkoutMedia.jsx): a grid of posters with an Add tile,
     and the full-screen viewer they open in. Logical properties only, so RTL mirrors by itself. */
  wmediaH: { margin: '0 0 6px' },
  wmediaItemWmediaAdd: {
    position: 'relative',
    aspectRatio: '1',
    border: '0',
    padding: '0',
    borderRadius: '10px',
    overflow: 'hidden',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
    cursor: 'pointer',
    font: 'inherit',
  },
  wmediaItemThumb: {
    width: '100%',
    height: '100%',
    borderRadius: '0',
    display: 'block',
  },
  wmediaItemThumbX: { fontSize: 'var(--fs-title2)' },
  wmediaKind: {
    position: 'absolute',
    insetInlineEnd: '5px',
    bottom: '5px',
    width: '22px',
    height: '22px',
    borderRadius: '99px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,.55)',
    color: '#fff',
    fontSize: 'var(--fs-caption)',
  },
  wmediaAdd: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    color: 'var(--acc-ink)',
    fontSize: 'var(--fs-caption2)',
    lineHeight: '1.2',
    textAlign: 'center',
    padding: '6px',
    border: '1.5px dashed var(--sep)',
  },
  wmediaAddIcn: { fontSize: 'var(--fs-title3)' },
  wmediaAddDisabled: {
    opacity: '.5',
    cursor: 'default',
  },
  wmediaNote: {
    margin: '6px 2px 0',
    lineHeight: '1.35',
  },
})

export const selectors = [
  [497, ['.wmedia-h', selectorStyles.wmediaH]],
  [498, ['.wmedia-item,.wmedia-add', selectorStyles.wmediaItemWmediaAdd, true]],
  [499, ['.wmedia-item .thumb', selectorStyles.wmediaItemThumb]],
  [500, ['.wmedia-item .thumb-x', selectorStyles.wmediaItemThumbX]],
  [501, ['.wmedia-kind', selectorStyles.wmediaKind, true]],
  [502, ['.wmedia-add', selectorStyles.wmediaAdd, true]],
  [503, ['.wmedia-add .icn', selectorStyles.wmediaAddIcn]],
  [504, ['.wmedia-add:disabled', selectorStyles.wmediaAddDisabled]],
  [505, ['.wmedia-note', selectorStyles.wmediaNote]],
]
