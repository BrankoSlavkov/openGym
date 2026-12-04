import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ---------------------------------------------------------------- modal -- */
  modalRoot: {
    position: 'fixed',
    inset: '0',
    zIndex: '100',
    display: 'none',
  },
  modalRootOpen: { display: 'block' },
  /* The sheet takes the focus when it opens (Modals.jsx); it is not a control, so no ring around it. */
  sheetCenterFocusVisibleFocusVisible: { outline: 'none' },
  mback: {
    position: 'absolute',
    inset: '0',
    background: 'rgba(0,0,0,.4)',
    WebkitBackdropFilter: 'blur(2px)',
    backdropFilter: 'blur(2px)',
    touchAction: 'none',
    overscrollBehavior: 'none',
  },
  // The searchable catalogue redraws on every keystroke. A full-screen backdrop filter makes
  // Chromium composite the page behind it again for each of those frames.
  mbackPicker: { WebkitBackdropFilter: 'none', backdropFilter: 'none' },
  sheet: {
    position: 'absolute',
    insetInlineStart: '0',
    insetInlineEnd: '0',
    bottom: '0',
    background: 'var(--bg-el)',
    borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
    padding: '8px 18px calc(20px + var(--sab))',
    maxHeight: stylex.firstThatWorks('min(90vh,calc(100dvh - var(--sat) - 8px))', '90vh'),
    overflowY: 'auto',
    overflowX: 'hidden',
    scrollPaddingBottom: 'calc(20px + var(--sab))',
    animation: 'sheetup .34s var(--ease)',
    overscrollBehavior: 'contain',
    touchAction: 'pan-y',
    willChange: 'transform',
  },
  /* A sheet with a field (.picker-search) or marked .kb-lift (the connect sheet) stands on the
     keyboard instead of letting the system scroll the pinned page to reach the field: see
     lib/use-sheet-keyboard.js for the two variables. */
  sheetPickerSearchKbLift: {
    bottom: 'var(--picker-keyboard-bottom,0px)',
    maxHeight: 'min(90vh,calc(100dvh - var(--sat) - 8px),calc(var(--picker-visual-height,100vh) - var(--sat) - 8px))',
  },
  sheetLight: { background: 'var(--bg)' },
  sheetupFrom: { transform: 'translateY(100%)' },
  sheetupTo: { transform: 'none' },
  sheetGrab: {
    width: '36px',
    height: '5px',
    borderRadius: '99px',
    background: 'var(--label-4)',
    margin: '6px auto 14px',
  },
  sheetH3: {
    fontSize: 'var(--fs-title3)',
    fontWeight: '600',
    letterSpacing: '-.021em',
    marginBottom: '14px',
  },
  pickerSearch: {
    position: 'sticky',
    top: '0',
    zIndex: '2',
    marginBottom: '0',
    paddingBottom: '10px',
    background: 'var(--bg-el)',
  },
  pickerSearchLight: { background: 'var(--bg)' },
  /* The swap picker's way to the Coach (#1003): full width above the lists, the accent on its icon. */
  pickerCoachIcn: { color: 'var(--acc-ink)' },
  /* Per gym (#988): the brand field under its label, full width inside the grouped row. */
  gymBrandRowLrowM: { gap: '6px' },
  gymBrandRowField: {
    width: '100%',
    background: 'var(--surface-3)',
  },
  gymBrandRow: { paddingBlock: '12px' },
  /* The Backups sheet's one-tap suggestions (#1003): a row's breathing room, the kit line capitalised. */
  backupSuggest: { paddingBlock: '10px' },
  backupSuggestLrowS: { textTransform: 'uppercase' },
  center: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%,-50%)',
    width: 'min(84vw,300px)',
    background: 'var(--surface-raised)',
    borderRadius: 'var(--r-lg)',
    padding: '20px',
    maxHeight: 'calc(100dvh - 2*var(--sat) - 24px)',
    overflowY: 'auto',
    boxShadow: 'inset 0 0 0 var(--hair) var(--raised-line),0 20px 60px -12px rgba(0,0,0,.5)',
    animation: 'pop .28s var(--ease)',
  },
  centerLight: { background: '#fff' },
  /* a dialog with real content in it (the workout summary) takes the width of the phone */
  centerWide: {
    width: 'min(94vw,440px)',
    padding: '18px',
  },
  finXIconbtn: { margin: '-6px -6px 0 0' },
  popFrom: {
    transform: 'translate(-50%,-50%) scale(.94)',
    opacity: '0',
  },
  popTo: {
    transform: 'translate(-50%,-50%) scale(1)',
    opacity: '1',
  },
})

export const selectors = [
  [858, ['#modal-root', selectorStyles.modalRoot]],
  [859, ['#modal-root.open', selectorStyles.modalRootOpen]],
  [860, ['.sheet:focus-visible,.center:focus-visible', selectorStyles.sheetCenterFocusVisibleFocusVisible]],
  [861, ['.mback', selectorStyles.mback, true]],
  [862, ['.sheet', selectorStyles.sheet, true]],
  [863, ['.sheet:has(.picker-search),.sheet:has(.kb-lift)', selectorStyles.sheetPickerSearchKbLift, true]],
  [864, ['.mback:has(+ .sheet [data-exercise-picker])', selectorStyles.mbackPicker]],
  [865, [':root[data-theme="light"] .sheet', selectorStyles.sheetLight]],
  [
    866,
    [
      '@keyframes sheetup',
      [
        ['from', selectorStyles.sheetupFrom],
        ['to', selectorStyles.sheetupTo],
      ],
    ],
  ],
  [867, ['.sheet .grab', selectorStyles.sheetGrab]],
  [868, ['.sheet h3', selectorStyles.sheetH3]],
  [869, ['.picker-search', selectorStyles.pickerSearch, true]],
  [870, [':root[data-theme="light"] .picker-search', selectorStyles.pickerSearchLight]],
  [871, ['.picker-coach .icn', selectorStyles.pickerCoachIcn]],
  [872, ['.gym-brand-row .lrow-m', selectorStyles.gymBrandRowLrowM]],
  [873, ['.gym-brand-row .field', selectorStyles.gymBrandRowField]],
  [874, ['.gym-brand-row', selectorStyles.gymBrandRow]],
  [875, ['.backup-suggest', selectorStyles.backupSuggest]],
  [876, ['.backup-suggest .lrow-s::first-letter', selectorStyles.backupSuggestLrowS]],
  [877, ['.center', selectorStyles.center, true]],
  [878, [':root[data-theme="light"] .center', selectorStyles.centerLight]],
  [879, ['.center.wide', selectorStyles.centerWide]],
  [880, ['.fin-x .iconbtn', selectorStyles.finXIconbtn]],
  [
    882,
    [
      '@keyframes pop',
      [
        ['from', selectorStyles.popFrom],
        ['to', selectorStyles.popTo],
      ],
    ],
  ],
]
