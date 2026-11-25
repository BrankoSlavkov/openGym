import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* =========================== CONTROLS ==================================== */
  /* --- text field --- */
  fieldInput: {
    width: '100%',
    background: 'var(--surface)',
    border: 'none',
    borderRadius: 'var(--r)',
    padding: '13px 15px',
    fontSize: 'var(--fs-body)',
    letterSpacing: '-.012em',
    outline: 'none',
    transition: 'box-shadow var(--fast)',
  },
  fieldInput2: { color: 'var(--label-3)' },
  /* The two search boxes sit on a grey fill, where --label-3 is 2.6:1 (dark) and 1.7:1 (light); a placeholder is text */
  searchSearchfField: { color: 'var(--label-2)' },
  searchSearchfFieldLight: { color: 'rgba(60,60,67,.8)' },
  fieldInputFocusFocus: { boxShadow: 'inset 0 0 0 2px var(--acc)' },
  fieldAreaInput: {
    minHeight: '92px',
    resize: 'vertical',
    lineHeight: '1.42',
  },
  measureDate: {
    display: 'block',
    marginBottom: '14px',
  },
  measureDateMeasureFieldSpanFirstChild: {
    display: 'block',
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
    margin: '0 2px 6px',
  },
  measureDateField: { background: 'var(--surface-2)' },
})

export const selectors = [
  [307, ['.field,.input', selectorStyles.fieldInput, true]],
  [308, ['.field::placeholder,.input::placeholder', selectorStyles.fieldInput2]],
  [309, ['.search .input::placeholder,.searchf .field::placeholder', selectorStyles.searchSearchfField]],
  [
    310,
    [
      ':root[data-theme="light"] .search .input::placeholder,:root[data-theme="light"] .searchf .field::placeholder',
      selectorStyles.searchSearchfFieldLight,
    ],
  ],
  [311, ['.field:focus,.input:focus', selectorStyles.fieldInputFocusFocus]],
  [312, ['.field.area,textarea.input', selectorStyles.fieldAreaInput]],
  [313, ['.measure-date', selectorStyles.measureDate]],
  [314, ['.measure-date>span,.measure-field>span:first-child', selectorStyles.measureDateMeasureFieldSpanFirstChild]],
  [315, ['.measure-date .field', selectorStyles.measureDateField]],
]
