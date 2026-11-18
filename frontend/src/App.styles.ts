import * as stylex from '@stylexjs/stylex'

const fade = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(4px)' },
  to: { opacity: 1, transform: 'none' },
})
const push = stylex.keyframes({
  from: { transform: 'translateX(100%)' },
  to: { transform: 'none' },
})
const pop = stylex.keyframes({
  from: { transform: 'translateX(-28%)', opacity: 0.7 },
  to: { transform: 'none', opacity: 1 },
})
const pushRtl = stylex.keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'none' },
})
const popRtl = stylex.keyframes({
  from: { transform: 'translateX(28%)', opacity: 0.7 },
  to: { transform: 'none', opacity: 1 },
})

export const pages = stylex.create({
  fade: {
    animationName: fade,
    animationDuration: 'var(--med)',
    animationTimingFunction: 'var(--ease)',
  },
  push: {
    animationName: { default: push, [stylex.when.ancestor('[dir="rtl"]')]: pushRtl },
    animationDuration: '.38s',
    animationTimingFunction: 'var(--ease)',
  },
  pop: {
    animationName: { default: pop, [stylex.when.ancestor('[dir="rtl"]')]: popRtl },
    animationDuration: '.34s',
    animationTimingFunction: 'var(--ease)',
  },
  // The swipe preview uses the same bounds and padding as the active app page.
  under: {
    position: 'fixed',
    inset: 0,
    zIndex: 0,
    overflow: 'hidden',
    padding: 'inherit',
    maxWidth: 'inherit',
    margin: '0 auto',
    visibility: 'hidden',
    pointerEvents: 'none',
    willChange: 'transform',
  },
})
