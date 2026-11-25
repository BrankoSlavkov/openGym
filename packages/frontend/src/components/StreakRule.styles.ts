import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ruleOpts: {
    display: 'grid',
    gap: '8px',
  },
  ruleTxt: {
    display: 'grid',
    gap: '2px',
    minWidth: '0',
  },
  ruleT: {
    fontWeight: '600',
    fontSize: 'var(--fs-callout)',
  },
  ruleD: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    lineHeight: 'var(--lh-small)',
    textWrap: 'pretty',
  },
  ruleWelcomeT: {
    fontWeight: '600',
    fontSize: 'var(--fs-title3)',
    letterSpacing: 'var(--ls-title)',
  },
})
