import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ---------------------------------------------------------------- misc --- */
  empty: {
    textAlign: 'center',
    color: 'var(--label-2)',
    padding: '44px 20px',
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.45',
  },
  emptyIco: {
    fontSize: '2.125rem',
    color: 'var(--label-2)',
    marginBottom: '12px',
    display: 'flex',
    justifyContent: 'center',
  },
  /* An empty list with its first action in place (components/EmptyState.jsx, P9): the sentence and
     the button together, centred in a quiet frame where the rows will appear. */
  emptyActsBtn: {
    width: 'auto',
    minWidth: 'min(240px,100%)',
    paddingInline: '20px',
  },
})

export const selectors = [
  [1246, ['.empty', selectorStyles.empty]],
  [1247, ['.empty .ico', selectorStyles.emptyIco]],
  [1248, ['.empty-acts>.btn', selectorStyles.emptyActsBtn]],
]
