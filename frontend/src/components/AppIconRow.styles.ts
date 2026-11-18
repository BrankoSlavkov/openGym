import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  row: { flexWrap: 'wrap', rowGap: 12, paddingBottom: 14 },
  grid: {
    flexBasis: '100%',
    paddingInlineStart: 41,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))',
    gap: 12,
  },
  button: {
    position: 'relative',
    aspectRatio: '1',
    maxWidth: 60,
    borderRadius: '23%',
    padding: 0,
    transition: 'transform var(--fast)',
    transform: { default: null, ':active': 'scale(var(--press-scale-sm))' },
    opacity: { default: null, ':disabled': 1 },
  },
  selected: {
    content: { default: null, '::after': '""' },
    position: { default: null, '::after': 'absolute' },
    inset: { default: null, '::after': '-4px' },
    borderRadius: { default: null, '::after': '27%' },
    boxShadow: { default: null, '::after': '0 0 0 2px var(--acc)' },
    pointerEvents: { default: null, '::after': 'none' },
  },
  image: {
    width: '100%',
    height: '100%',
    display: 'block',
    borderRadius: 'inherit',
    boxShadow: '0 0 0 .5px var(--sep)',
  },
})
