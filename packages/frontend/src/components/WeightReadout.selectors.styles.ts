import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- big weight readout --- */
  bwReadU: {
    fontSize: '1.1875rem',
    color: 'var(--label-2)',
    fontWeight: '400',
    letterSpacing: '-.01em',
  },
  bwReadNum: {
    display: 'inline-block',
    verticalAlign: 'baseline',
    background: 'none',
    border: 'none',
    outline: 'none',
    padding: '0',
    margin: '0',
    color: 'inherit',
    font: 'inherit',
    letterSpacing: 'inherit',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
    cursor: 'text',
    MozAppearance: 'textfield',
    appearance: 'textfield',
  },
})

export const selectors = [
  [926, ['.bw-read .u', selectorStyles.bwReadU]],
  [927, ['.bw-read .num', selectorStyles.bwReadNum, true]],
]
