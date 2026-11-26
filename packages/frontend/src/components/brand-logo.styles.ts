// The logo's drawing and styles, for BrandLogo.solid.tsx (the React BrandLogo.tsx went with Login, A5).
import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  mark: { flex: 'none' },
  lockup: {
    display: 'inline-block',
    fontWeight: 700,
    letterSpacing: '-.036em',
    lineHeight: 1.1,
    whiteSpace: 'nowrap',
    unicodeBidi: 'isolate',
    direction: 'ltr',
  },
  lockupMark: {
    display: 'inline-block',
    height: '1.07em',
    width: 'calc(1.07em * 352 / 174)',
    verticalAlign: '-.175em',
    marginInlineEnd: '.2em',
    fill: '#a3e635',
  },
  open: { color: 'var(--brand-lockup-open, #eef1f6)' },
  gym: { color: '#a3e635' },
})

export const RECTS = [
  [80, 242, 352, 28],
  [80, 199, 36, 114],
  [131, 169, 47, 174],
  [334, 169, 47, 174],
  [396, 199, 36, 114],
]
