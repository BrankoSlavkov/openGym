import * as stylex from '@stylexjs/stylex'

export const iconStyles = stylex.create({
  svg: {
    width: '1em',
    height: '1em',
    flex: 'none',
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 'var(--icon-stroke)',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  glyph: {
    display: 'inline-flex',
    alignItems: 'center',
    verticalAlign: '-.125em',
    lineHeight: 1,
  },
})
