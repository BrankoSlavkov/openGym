import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  slevelName: {
    fontSize: 'var(--fs-title3)',
    fontWeight: '600',
    lineHeight: 'var(--lh-title)',
    letterSpacing: 'var(--ls-title)',
  },
  slevelEx: {
    flex: '1 1 9em',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '500',
    minWidth: '0',
    overflowWrap: 'break-word',
  },
  aboutLbl: {
    margin: '0 0 6px',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
  },
})

export const componentStyles = stylex.create({
  slevelBar: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5,1fr)',
    gap: '3px',
    margin: '6px 0',
  },
  slevelMeta: {
    flex: 'none',
    marginInlineStart: 'auto',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
    fontVariantNumeric: 'tabular-nums',
  },
})
