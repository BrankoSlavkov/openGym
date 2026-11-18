import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  cardHeadG: {
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: '29px',
    height: '29px',
    fontSize: 'var(--fs-title2)',
  },
  cardHeadT: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1px',
    flex: '1',
    minWidth: '0',
  },
  cardHeadTitle: {
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    lineHeight: '1.25',
    letterSpacing: 'var(--ls-body)',
    overflowWrap: 'break-word',
    textWrap: 'balance',
  },
  cardHeadSub: {
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
  },
})
