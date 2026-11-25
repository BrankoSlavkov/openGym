import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* the editor's field (components/CustomMediaField.jsx): the row, a 36px thumb of the draft, the
     buttons beside it, the notes under it and the link input */
  cmfLrow: { paddingInline: '4px' },
  cmfAct: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flex: 'none',
  },
  cmfThumbThumb: {
    width: '36px',
    height: '36px',
    borderRadius: '8px',
  },
  cmfThumbThumbX: { fontSize: 'var(--fs-callout)' },
  cmfSubIcn: { fontSize: 'var(--fs-footnote)' },
  cmfNote: {
    margin: '0 4px 6px',
    lineHeight: '1.35',
  },
  cmfLink: { marginTop: '4px' },
})

export const selectors = [
  [490, ['.cmf .lrow', selectorStyles.cmfLrow]],
  [491, ['.cmf-act', selectorStyles.cmfAct]],
  [492, ['.cmf-thumb .thumb', selectorStyles.cmfThumbThumb]],
  [493, ['.cmf-thumb .thumb-x', selectorStyles.cmfThumbThumbX]],
  [494, ['.cmf-sub .icn', selectorStyles.cmfSubIcn]],
  [495, ['.cmf-note', selectorStyles.cmfNote]],
  [496, ['.cmf-link', selectorStyles.cmfLink]],
]
