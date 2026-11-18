import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* The weigh-in sheet's date and time side by side (#859); the list's rows open a weigh-in to edit. */
  bwWhen: {
    gap: '10px',
    alignItems: 'stretch',
    marginBottom: '14px',
  },
  bwWhenMeasureDate: {
    flex: '1',
    minWidth: '0',
    marginBottom: '0',
  },
  bwWhenBwTime: {
    flex: '0 0 auto',
    display: 'flex',
    flexDirection: 'column',
  },
  bwTimeTimef: {
    display: 'flex',
    flex: '1',
    minHeight: '44px',
    width: '100%',
    boxSizing: 'border-box',
    background: 'var(--surface-2)',
  },
  bwRow: {
    padding: '9px 2px',
    borderBottom: '1px solid var(--sep)',
  },
  bwRowBwSub: { paddingInlineStart: '14px' },
  bwWhenBtn: {
    background: 'none',
    border: '0',
    padding: '4px 0',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: '0',
  },
  bwDay: { padding: '10px 2px 2px' },
  measureField: { minWidth: '0' },
  measureInput: {
    height: '47px',
    background: 'var(--surface-2)',
    borderRadius: 'var(--r)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 12px',
    gap: '6px',
  },
  measureInputNum: {
    width: '100%',
    minWidth: '0',
    background: 'transparent',
    border: '0',
    outline: 'none',
    fontSize: '1.125rem',
    fontWeight: '500',
    color: 'var(--label)',
    padding: '0',
  },
  measureInputI: {
    fontStyle: 'normal',
    color: 'var(--label-3)',
    fontSize: 'var(--fs-footnote)',
  },
  measureSelect: {
    marginBottom: '10px',
    background: 'var(--surface-2)',
  },
  measurePreviewB: {
    color: 'var(--label)',
    fontWeight: '500',
  },
})

export const selectors = [
  [316, ['.bw-when', selectorStyles.bwWhen]],
  [317, ['.bw-when>.measure-date', selectorStyles.bwWhenMeasureDate]],
  [318, ['.bw-when>.bw-time', selectorStyles.bwWhenBwTime]],
  [319, ['.bw-time .timef', selectorStyles.bwTimeTimef]],
  [320, ['.bw-row', selectorStyles.bwRow]],
  [321, ['.bw-row.bw-sub', selectorStyles.bwRowBwSub]],
  [322, ['.bw-when-btn', selectorStyles.bwWhenBtn]],
  [323, ['.bw-day', selectorStyles.bwDay]],
  [324, ['.measure-field', selectorStyles.measureField]],
  [325, ['.measure-input', selectorStyles.measureInput]],
  [326, ['.measure-input .num', selectorStyles.measureInputNum]],
  [327, ['.measure-input i', selectorStyles.measureInputI]],
  [328, ['.measure-select', selectorStyles.measureSelect]],
  [329, ['.measure-preview b', selectorStyles.measurePreviewB]],
]
