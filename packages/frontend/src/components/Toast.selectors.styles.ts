import * as stylex from '@stylexjs/stylex'

// Where the toast sits (components/Toast.solid.tsx, Sonner): above the tab bar, and lower where
// there is none (a running workout), unless the rest bar is docked there. Sonner reads the offset
// from --toast-bottom; its own styles draw the toast.
export const selectorStyles = stylex.create({
  toastHost: { '--toast-bottom': 'calc(96px + var(--sab))' },
  noTabbarToastHost: { '--toast-bottom': 'calc(24px + var(--sab))' },
  noTabbarRestingToastHost: { '--toast-bottom': 'calc(100px + var(--sab))' },
})

export const selectors = [
  [1225, ['#toast-host', selectorStyles.toastHost, true]],
  [1235, ['body.no-tabbar #toast-host', selectorStyles.noTabbarToastHost]],
  [1236, ['body.no-tabbar.resting #toast-host', selectorStyles.noTabbarRestingToastHost]],
]
