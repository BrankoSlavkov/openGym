import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  lrowMBtnSm: {
    marginInlineStart: '8px',
    flex: 'none',
  },
  /* ------------------------------------------------------ inset group list -- */
  sect: { marginBottom: '22px' },
  sectT: {
    fontSize: 'var(--fs-footnote)',
    fontWeight: '400',
    color: 'var(--label-2)',
    letterSpacing: '-.004em',
    padding: '0 4px 7px',
    display: 'block',
  },
  sectB: {
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    overflow: 'hidden',
  },
  sectF: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    padding: '7px 4px 0',
    lineHeight: '1.38',
  },
  /* A full-width button straight above a grouped list (Programmes: "New programme", then "Starter
     programmes") kept 4px from the list's heading, which made the two read as one block. */
  btnSect: { marginTop: '22px' },
  lrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    textAlign: 'start',
    padding: '11px 14px',
    minHeight: '46px',
    position: 'relative',
    color: 'var(--label)',
    background: 'none',
  },
  /* hairline starts after the icon rail so the list reads as one object */
  lrowBefore: {
    content: "''",
    position: 'absolute',
    insetInlineStart: 'var(--lrow-divider-start,14px)',
    insetInlineEnd: '0',
    top: '0',
    height: 'var(--hair)',
    background: 'var(--sep)',
  },
  lrowLrowIBefore: { insetInlineStart: '55px' },
  lrowTapActive: { background: 'var(--press-fill)' },
  lrowI: {
    width: '29px',
    height: '29px',
    borderRadius: '7px',
    flex: 'none',
    fontSize: '1.125rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--tint,var(--acc))',
    color: '#fff',
  },
  lrowI2: { color: 'var(--on-acc)' },
  lrowI3: { color: 'var(--on-green)' },
  /* The title column never shrinks below its own longest word. With a basis of 0 and min-width:0 it
     only got what a capped value left over, and on a 320px phone "Progression" (96px) was painted over
     by "Linear progression" in a 37px box; min-width:auto — the flex default — is exactly the floor
     that case wants. A fixed 104px floor fixed that row and starved the rest: the backfill sheet's Date
     and Start-time rows have nothing but the title to give, so the floor shoved their fixed-width
     .timef off a 320px screen, and a short title like "Routine" (63px) took 104px away from the value
     beside it until "Freies Training" ellipsised. Asking only for the longest word takes nothing a row
     did not already owe the title. .lrow-t does not ellipsise on purpose — long settings titles wrap
     onto a second line — and the value next to it shrinks and ellipsises instead (below). */
  lrowM: {
    flex: '1',
    minWidth: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '1px',
  },
  /* --lrow-t-fs, --lrow-s-fs: a StyleX parent (the Coach's cards) sizes the rows inside it. */
  lrowT: {
    fontSize: 'var(--lrow-t-fs, var(--fs-body))',
    letterSpacing: '-.012em',
    lineHeight: '1.25',
  },
  lrowS: {
    fontSize: 'var(--lrow-s-fs, var(--fs-footnote))',
    color: 'var(--label-2)',
    lineHeight: '1.3',
  },
  /* Settings → Account ID: a machine string, so a machine face, small, and free to break anywhere
     rather than push the row past a phone's edge. */
  /* flex:none would let a long value ("Follow the routine (Linear progression)") run straight
     through the title next to it, since the title's column only holds out for its longest word.
     Letting the value shrink and ellipsise instead keeps the two out of each other's way.
     The cap is max-width, not flex-basis: .lrow-m is flex:1, so its basis is 0 and it absorbs
     none of the shrink — a long value would otherwise take the whole row and squeeze the title
     to 21px. A basis of 45% fixes that but reserves the space even for "3", costing the title
     141px on the rows that need it most. A cap does neither. */
  lrowV: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-body)',
    letterSpacing: '-.012em',
    flex: '0 1 auto',
    maxWidth: '55%',
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'end',
  },
  /* A row with a subtitle as well as a value (Settings → Workout → "Rest between warm-ups") is already
     two lines tall, so the value may take two lines too instead of holding 55% of the row on one: the
     title column was left its longest word and stacked "Rest / between / warm-ups" one word a line
     (design review 1.4.5). */
  lrowLrowSLrowV: {
    maxWidth: '44%',
    whiteSpace: 'normal',
    overflow: 'visible',
    textOverflow: 'clip',
    overflowWrap: 'break-word',
    textWrap: 'balance',
  },
  /* Still too tight on a phone when the value is words, not a number: in German "Wie die
     Arbeitssätze" beside "Pause vor der nächsten Übung" left the title a narrow column (QA 1.4.5).
     There the value moves under the subtitle, the way Settings' root rows show their preview
     (.sp-root-row below); Row adds .lrow-vlong only to rows with an icon, a subtitle and a long
     worded value. Wider screens keep it beside the title. */
  lrowLrowVlongUnder430: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0,1fr) auto',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '3px',
  },
  lrowLrowVlongLrowIUnder430: {
    gridColumn: '1',
    gridRow: '1 / span 2',
  },
  lrowLrowVlongLrowMUnder430: {
    gridColumn: '2',
    gridRow: '1',
  },
  lrowLrowVlongLrowVUnder430: {
    gridColumn: '2',
    gridRow: '2',
    maxWidth: 'none',
    textAlign: 'start',
    fontSize: 'var(--fs-subhead)',
    color: 'var(--label)',
  },
  lrowLrowVlongLrowCUnder430: {
    gridColumn: '3',
    gridRow: '1 / span 2',
  },
  lrowC: {
    color: 'var(--label)',
    fontSize: 'var(--fs-subhead)',
    flex: 'none',
    '--icon-stroke': '2.4',
  },
  lrowK: {
    color: 'var(--acc-ink)',
    fontSize: 'var(--fs-body)',
    flex: 'none',
    '--icon-stroke': '2.4',
  },
  lrowDangerLrowT: { color: 'var(--red)' },
  /* A routine slot's backup (#978): the name and plan open its own settings, the cross beside it
     removes it. Two buttons side by side, since a button may not hold another. */
  backupRow: {
    paddingBlock: '0',
    gap: '4px',
  },
  /* A warning under a settings row reads at subtitle size: a sentence, not a row title. */
  lrowBackupLostLrowT: {
    fontSize: 'var(--fs-footnote)',
    lineHeight: '1.3',
    color: 'var(--label-2)',
    letterSpacing: '0',
  },
  /* The Stats exercise name gets its own line so long names cannot run into the title.
     Two columns only — label/value on the left, chevron on the right — so this is for rows
     WITHOUT an icon. `.lrow-i` is not placed here; on a row that has one it would auto-place
     into the grid and push the layout around. Give it a leading column before using this
     anywhere else. */
  lrowLrowStackValue: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) auto',
    gridTemplateRows: 'auto auto',
  },
  lrowLrowStackValueLrowM: {
    gridColumn: '1',
    gridRow: '1',
  },
  lrowLrowStackValueLrowV: {
    gridColumn: '1',
    gridRow: '2',
    width: '100%',
    maxWidth: 'none',
    textAlign: 'start',
  },
  lrowLrowStackValueLrowC: {
    gridColumn: '2',
    gridRow: '1 / span 2',
    alignSelf: 'center',
  },
  /* an (i) before a row's control: painted small and dim so the control stays the loud thing,
     but with a finger-sized target like everything else — the padding is the hit area and the
     vertical negative margin keeps it from making the row taller. The horizontal ones pull the
     hit area back under the row's own 12px gap instead of adding to it. */
  helpbtn: {
    color: 'var(--label-3)',
    fontSize: 'var(--fs-callout)',
    background: 'none',
    lineHeight: '0',
    flex: 'none',
    marginBlock: '-11px',
    marginInline: '-4px -2px',
    padding: '11px 4px',
  },
  helpbtnActive: { color: 'var(--label)' },
})

export const selectors = [
  [42, ['.lrow-m+.btn.sm', selectorStyles.lrowMBtnSm]],
  [130, ['.sect', selectorStyles.sect]],
  [131, ['.sect-t', selectorStyles.sectT, true]],
  [132, ['.sect-b', selectorStyles.sectB]],
  [133, ['.sect-f', selectorStyles.sectF]],
  [134, ['.btn+.sect', selectorStyles.btnSect]],
  [135, ['.lrow', selectorStyles.lrow, true]],
  [136, ['.lrow+.lrow::before', selectorStyles.lrowBefore, true]],
  [137, ['.lrow:has(.lrow-i)+.lrow:has(.lrow-i)::before', selectorStyles.lrowLrowIBefore]],
  [138, ['.lrow.tap:active', selectorStyles.lrowTapActive]],
  [139, ['.lrow-i', selectorStyles.lrowI, true]],
  [141, ['.lrow-i:where(:not([style]),[style*="var(--acc)"])', selectorStyles.lrowI2]],
  [142, ['.lrow-i:where([style*="var(--green)"])', selectorStyles.lrowI3]],
  [143, ['.lrow-m', selectorStyles.lrowM]],
  [144, ['.lrow-t', selectorStyles.lrowT]],
  [145, ['.lrow-s', selectorStyles.lrowS]],
  [146, ['.lrow-v', selectorStyles.lrowV, true]],
  [147, ['.lrow:has(.lrow-s)>.lrow-v', selectorStyles.lrowLrowSLrowV]],
  [
    148,
    [
      '@media (max-width:430px)',
      [
        ['.lrow.lrow-vlong', selectorStyles.lrowLrowVlongUnder430],
        ['.lrow.lrow-vlong>.lrow-i', selectorStyles.lrowLrowVlongLrowIUnder430],
        ['.lrow.lrow-vlong>.lrow-m', selectorStyles.lrowLrowVlongLrowMUnder430],
        ['.lrow.lrow-vlong>.lrow-v', selectorStyles.lrowLrowVlongLrowVUnder430],
        ['.lrow.lrow-vlong>.lrow-c', selectorStyles.lrowLrowVlongLrowCUnder430],
      ],
      true,
    ],
  ],
  [149, ['.lrow-c', selectorStyles.lrowC]],
  [150, ['.lrow-k', selectorStyles.lrowK]],
  [151, ['.lrow.danger,.lrow.danger .lrow-t', selectorStyles.lrowDangerLrowT]],
  [152, ['.backup-row', selectorStyles.backupRow]],
  [153, ['.lrow.backup-lost .lrow-t', selectorStyles.lrowBackupLostLrowT]],
  [154, ['.lrow.lrow-stack-value', selectorStyles.lrowLrowStackValue, true]],
  [155, ['.lrow.lrow-stack-value .lrow-m', selectorStyles.lrowLrowStackValueLrowM]],
  [156, ['.lrow.lrow-stack-value .lrow-v', selectorStyles.lrowLrowStackValueLrowV]],
  [157, ['.lrow.lrow-stack-value .lrow-c', selectorStyles.lrowLrowStackValueLrowC]],
  [158, ['.helpbtn', selectorStyles.helpbtn, true]],
  [159, ['.helpbtn:active', selectorStyles.helpbtnActive]],
]
