import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* native time input, restyled to sit in a row like a value label */
  timef: {
    background: 'var(--surface-2)',
    border: 'none',
    borderRadius: '8px',
    padding: '6px 10px',
    fontSize: 'var(--fs-callout)',
    color: 'var(--label)',
    outline: 'none',
    fontVariantNumeric: 'tabular-nums',
    minWidth: '0',
    maxWidth: '100%',
  },
  /* A date or time field is as wide as the browser draws it and will not give way, and neither will
     the title beside it once that is down to its longest word: the Polish "Godzina rozpoczęcia" plus
     the clock leaves a 320px row 17px short, and the field then hangs over the edge of the card with
     its picker icon. Such a row wraps the field onto a line of its own under the title instead, still
     flush right — the same way a row carrying an inline segmented control does. */
  lrowTimef: { flexWrap: 'wrap' },
  lrowTimef2: { marginInlineStart: 'auto' },
  timef2: { filter: 'invert(.5)' },
  timefLight: { filter: 'none' },
  /* --- openGym date field + picker (#809, components/DateField.tsx) ---
     The field is a button dressed as the field or row value it replaces; the picker reuses the
     calendar's cells above. Cells are at least 44px tall: at 320px seven columns cannot also be
     44px wide, so the grid gives up gap before it gives up height. */
  datef: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    textAlign: 'start',
    cursor: 'pointer',
    minWidth: '0',
    maxWidth: '100%',
    color: 'var(--label)',
  },
  datefDatefPhTime: {
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  datefDatefPh: { color: 'var(--label-3)' },
  datefIcn: {
    flex: 'none',
    color: 'var(--label-3)',
    fontSize: '1.125rem',
  },
  fieldDatefFocusVisible: {
    outline: 'none',
    boxShadow: 'inset 0 0 0 2px var(--acc)',
  },
  timefDatef: {
    display: 'inline-flex',
    minHeight: '32px',
    marginInlineStart: 'auto',
  },
  datepLabel: {
    textAlign: 'center',
    marginBottom: '2px',
  },
  datepHead: {
    marginBottom: '2px',
    gap: '6px',
  },
  datepTitleDatepT: {
    fontSize: 'var(--fs-title3)',
    fontWeight: '600',
    letterSpacing: '-.021em',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  datepTitleIcn: {
    flex: 'none',
    fontSize: '.875rem',
    color: 'var(--label-3)',
  },
  datepGrid: { gap: '4px' },
  datepGridCalDDatepM: {
    aspectRatio: 'auto',
    minHeight: '44px',
    fontVariantNumeric: 'tabular-nums',
  },
  datepCalDSel: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    fontWeight: '600',
  },
  datepCalDDisabled: {
    opacity: '.3',
    cursor: 'default',
  },
  datepM: {
    minHeight: '52px',
    fontSize: 'var(--fs-callout)',
  },
})

export const selectors = [
  [402, ['.timef', selectorStyles.timef, true]],
  [403, ['.lrow:has(.timef)', selectorStyles.lrowTimef]],
  [404, ['.lrow>.timef', selectorStyles.lrowTimef2]],
  [405, ['.timef::-webkit-calendar-picker-indicator', selectorStyles.timef2]],
  [406, [':root[data-theme="light"] .timef::-webkit-calendar-picker-indicator', selectorStyles.timefLight]],
  [1306, ['.datef', selectorStyles.datef, true]],
  [1307, ['.datef time,.datef .datef-ph', selectorStyles.datefDatefPhTime]],
  [1308, ['.datef .datef-ph', selectorStyles.datefDatefPh]],
  [1309, ['.datef>.icn', selectorStyles.datefIcn]],
  [1310, ['.field.datef:focus-visible', selectorStyles.fieldDatefFocusVisible]],
  [1311, ['.timef.datef', selectorStyles.timefDatef]],
  [1312, ['.datep-label', selectorStyles.datepLabel]],
  [1313, ['.datep-head', selectorStyles.datepHead]],
  [1314, ['.datep-title .datep-t', selectorStyles.datepTitleDatepT]],
  [1315, ['.datep-title>.icn', selectorStyles.datepTitleIcn]],
  [1316, ['.datep-grid', selectorStyles.datepGrid]],
  [1317, ['.datep-grid .cal-d,.datep-m', selectorStyles.datepGridCalDDatepM]],
  [1318, ['.datep .cal-d.sel', selectorStyles.datepCalDSel]],
  [1319, ['.datep .cal-d:disabled', selectorStyles.datepCalDDisabled]],
  [1320, ['.datep-m', selectorStyles.datepM]],
]
