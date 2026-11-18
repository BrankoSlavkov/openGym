import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- toast --- */
  toast: {
    position: 'fixed',
    left: '50%',
    transform: 'translateX(-50%) translateY(6px)',
    bottom: 'calc(96px + var(--sab))',
    zIndex: '200',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--surface-2) 88%,transparent)', 'var(--surface-2)'),
    WebkitBackdropFilter: 'saturate(180%) blur(20px)',
    backdropFilter: 'saturate(180%) blur(20px)',
    borderRadius: 'var(--r-xl)',
    padding: '11px 20px',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '500',
    boxShadow: '0 10px 30px -6px rgba(0,0,0,.5)',
    opacity: '0',
    pointerEvents: 'none',
    transition: 'opacity var(--med),transform var(--med) var(--ease)',
    width: 'max-content',
    maxWidth: '88vw',
    textAlign: 'center',
  },
  toastShow: {
    opacity: '1',
    transform: 'translateX(-50%) translateY(0)',
  },
  /* With an action (Undo): the message, then the button at the end, and the toast takes taps. */
  toastHasAction: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 6px 4px 6px',
    textAlign: 'start',
  },
  toastHasActionToastMsg: {
    flex: '1',
    minWidth: '0',
    padding: '7px 0',
  },
  toastToastAct: {
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    color: 'var(--acc-ink)',
    fontWeight: '700',
    padding: '8px 12px',
    borderRadius: '14px',
    minHeight: '36px',
  },
  toastToastActActive: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--label) 10%,transparent)', 'var(--label-4)'),
  },
  toastToastActIcn: { fontSize: 'var(--fs-callout)' },
  toastToastX: {
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    color: 'var(--label-2)',
  },
  toastToastXActive: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--label) 10%,transparent)', 'var(--label-4)'),
  },
  toastToastXIcn: { fontSize: 'var(--fs-subhead)' },
  noTabbarToastBody: { bottom: 'calc(24px + var(--sab))' },
  noTabbarRestingToastBody: { bottom: 'calc(100px + var(--sab))' },
})

export const selectors = [
  [1225, ['#toast', selectorStyles.toast, true]],
  [1226, ['#toast.show', selectorStyles.toastShow]],
  [1227, ['#toast.has-action', selectorStyles.toastHasAction]],
  [1228, ['#toast.has-action .toast-msg', selectorStyles.toastHasActionToastMsg]],
  [1229, ['#toast .toast-act', selectorStyles.toastToastAct]],
  [1230, ['#toast .toast-act:active', selectorStyles.toastToastActActive]],
  [1231, ['#toast .toast-act .icn', selectorStyles.toastToastActIcn]],
  [1232, ['#toast .toast-x', selectorStyles.toastToastX]],
  [1233, ['#toast .toast-x:active', selectorStyles.toastToastXActive]],
  [1234, ['#toast .toast-x .icn', selectorStyles.toastToastXIcn]],
  [1235, ['body.no-tabbar #toast', selectorStyles.noTabbarToastBody]],
  [1236, ['body.no-tabbar.resting #toast', selectorStyles.noTabbarRestingToastBody]],
]
