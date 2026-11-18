import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  tempoBig: {
    fontSize: '2.125rem',
    fontWeight: '700',
    letterSpacing: '.04em',
    textAlign: 'center',
    margin: '4px 0 12px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--label)',
  },
  tempoPhase: {
    fontSize: 'var(--fs-title2)',
    fontWeight: '700',
    color: 'var(--label)',
  },
  tempoSub: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
  },
  tempoCount: {
    fontSize: '4rem',
    lineHeight: '1',
    fontWeight: '700',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--label)',
  },
})
