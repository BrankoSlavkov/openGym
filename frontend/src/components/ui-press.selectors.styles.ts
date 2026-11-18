import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  controls: { WebkitUserSelect: 'none', userSelect: 'none' },
  iconbtn: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    flex: 'none',
    background: 'var(--surface)',
    color: 'var(--label)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.125rem',
    transition: 'background var(--fast),transform var(--fast)',
  },
  iconbtnActive: { transform: 'scale(var(--press-scale-sm))' },
  /* invisible hit-area extension: these look right at their size but fall short of a
     finger-sized target, so the pseudo element widens what the tap lands on without
     changing the painted box. Segmented buttons sit flush against each other, so they
     only grow vertically or the neighbour would steal the edge of the tap. */
  iconbtnSegHelpbtnButton: { position: 'relative' },
  iconbtnSegHelpbtnButtonBeforeBeforeBeforeBefore: {
    content: "''",
    position: 'absolute',
    inset: '-6px',
  },
  segButtonBefore: { inset: '-6px 0' },
  /* More of the same (tap-target probe, 1.4.5 UX round): the guest line's × was 26 px, the links
     under About 15 px tall, a small button 35, a switch 31. Each keeps its painted size and gets a
     target of about 44 px. Vertical only where a neighbour sits beside it. */
  btnSlevelAboutSpVersionA: { position: 'relative' },
  btnSlevelAboutSpVersionABeforeBeforeBeforeBeforeBeforeBeforeBefore: {
    content: "''",
    position: 'absolute',
    inset: '-5px 0',
  },
  /* The ×: up and down by 9, and sideways out to the screen edge (the bar's own padding), not
     back over the line beside it: 9 px to the left took the right edge of its "Sign in" pill. */
  swBefore: { inset: '-7px 0' },
  bwRateBefore: { inset: '-6px 0' },
  weeklyVolumeToggleBefore: { inset: '-11px 0' },
  slevelAboutSpVersionABeforeBefore: { inset: '-14px -4px' },
  /* The About links sit on neighbouring lines, so their targets overlap. The words of every link
     lie above every target (views/Settings.jsx wraps them), so a tap on a link's words always
     opens that link, and only the gaps between the lines go to the nearer one. */
  spVersion: {
    position: 'relative',
    zIndex: '0',
  },
  spVersionSpan: {
    position: 'relative',
    zIndex: '1',
  },
  iconbtnOnSs: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
  iconbtnDisabled: { opacity: '.32' },
  secH4: {
    fontSize: 'var(--fs-footnote)',
    fontWeight: '400',
    letterSpacing: '-.004em',
    color: 'var(--label-2)',
    textTransform: 'none',
    margin: '22px 0 8px',
    padding: '0 4px',
  },
  cardH2: {
    fontSize: 'var(--fs-footnote)',
    fontWeight: '400',
    letterSpacing: '-.004em',
    color: 'var(--label-2)',
    textTransform: 'none',
    margin: '0 0 12px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  rowBetween: { justifyContent: 'space-between' },
  /* The body-weight card header (Home and Stats): title on the left, Goal + Log on the right. In
     German the title and the two buttons ("Ziel", "+ Eintragen") outgrow a 320px card by about
     55px, so the button pair may drop to a second line — still flush right, hence the auto margin. */
  /* One card header for Home (components/CardHead.tsx, redesign 1.4.5 P2): icon, a small line, a
     17/600 title, an optional subtitle, at most one trailing control. */
  cardHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minWidth: '0',
  },
  cardHeadMain: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flex: '1',
    minWidth: '0',
    textAlign: 'start',
    color: 'inherit',
  },
  cardHeadToggle: {
    padding: '0',
    border: '0',
    background: 'none',
    font: 'inherit',
    cursor: 'pointer',
  },
  cardHeadIconbtn: {
    flex: 'none',
    width: '30px',
    height: '30px',
    fontSize: '.875rem',
  },
  /* the card × owns its corner (card dismiss pass): 54 x 50 px, from the 8px gap before it to the
     card's padding edge, so a slightly-off tap still puts the card away (UUX touch-target-size) */
  cardHeadIconbtnBefore: {
    insetBlock: '-10px',
    insetInline: '-8px -16px',
  },
  cardHeadChev: { flex: 'none' },
  cardHead2: { marginTop: '10px' },
  cardHeadIndent: { paddingInlineStart: '39px' },
  cardHeadStreakMetaLine: { marginTop: '2px' },
  cardHeadChMiniStreakParty: { marginTop: '8px' },
  bwHead: {
    flexWrap: 'wrap',
    rowGap: '8px',
  },
  bwHeadRow: { marginInlineStart: 'auto' },
  bwRate: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '4px 8px',
    width: '100%',
    marginTop: '6px',
    padding: '6px 2px',
    background: 'none',
    border: '0',
    color: 'var(--label-2)',
    font: 'inherit',
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.3',
    textAlign: 'start',
    cursor: 'pointer',
  },
  /* font:inherit above undid the .small on the button, so the trend line came out at the card's 17px
     and, on a 320px phone, broke into icon / two lines / a lone chevron (design review 1.4.5). */
  /* one line of icon, words and chevron: the words wrap inside their own box, the chevron stays at the end */
  bwRate2: { flexWrap: 'nowrap' },
})

export const selectors = [
  [
    41,
    ['button,.chip,.tile,.item,.wday,.cal-d,.swatch,.hm-c,.lrow,.seg button,.stp button,.sld', selectorStyles.controls],
  ],
  [79, ['.iconbtn', selectorStyles.iconbtn, true]],
  [80, ['.iconbtn:active', selectorStyles.iconbtnActive]],
  [81, ['.iconbtn,.chip,.seg button,.helpbtn', selectorStyles.iconbtnSegHelpbtnButton]],
  [
    82,
    [
      '.iconbtn::before,.chip::before,.seg button::before,.helpbtn::before',
      selectorStyles.iconbtnSegHelpbtnButtonBeforeBeforeBeforeBefore,
    ],
  ],
  [83, ['.seg button::before', selectorStyles.segButtonBefore]],
  [
    84,
    [
      '.btn.sm,.sp-back,.sw,.bw-rate,.weekly-volume-toggle,.slevel-about,.sp-version a',
      selectorStyles.btnSlevelAboutSpVersionA,
    ],
  ],
  [
    85,
    [
      '.btn.sm::before,.sp-back::before,.sw::before,.bw-rate::before,.weekly-volume-toggle::before,.slevel-about::before,.sp-version a::before',
      selectorStyles.btnSlevelAboutSpVersionABeforeBeforeBeforeBeforeBeforeBeforeBefore,
    ],
  ],
  [86, ['.sw::before', selectorStyles.swBefore]],
  [87, ['.bw-rate::before', selectorStyles.bwRateBefore]],
  [88, ['.weekly-volume-toggle::before', selectorStyles.weeklyVolumeToggleBefore]],
  [89, ['.slevel-about::before,.sp-version a::before', selectorStyles.slevelAboutSpVersionABeforeBefore]],
  [90, ['.sp-version', selectorStyles.spVersion]],
  [91, ['.sp-version a>span', selectorStyles.spVersionSpan]],
  [92, ['.iconbtn.on-ss', selectorStyles.iconbtnOnSs]],
  [93, ['.iconbtn:disabled', selectorStyles.iconbtnDisabled]],
  [94, ['h4.sec', selectorStyles.secH4, true]],
  [95, ['.card h2', selectorStyles.cardH2, true]],
  [96, ['.row', selectorStyles.row]],
  [97, ['.row.between', selectorStyles.rowBetween]],
  [98, ['.card-head', selectorStyles.cardHead]],
  [99, ['.card-head-main', selectorStyles.cardHeadMain]],
  [100, ['.card-head-toggle', selectorStyles.cardHeadToggle]],
  [101, ['.card-head>.iconbtn', selectorStyles.cardHeadIconbtn]],
  [102, ['.card-head>.iconbtn::before', selectorStyles.cardHeadIconbtnBefore]],
  [103, ['.card-head>.chev', selectorStyles.cardHeadChev]],
  [104, ['.card-head+*', selectorStyles.cardHead2]],
  [105, ['.card-head-indent', selectorStyles.cardHeadIndent]],
  [106, ['.card-head+.streak-meta-line', selectorStyles.cardHeadStreakMetaLine]],
  [107, ['.card-head+.ch-mini,.card-head+.streak-party', selectorStyles.cardHeadChMiniStreakParty]],
  [108, ['.bw-head', selectorStyles.bwHead]],
  [109, ['.bw-head>.row', selectorStyles.bwHeadRow]],
  [110, ['.bw-rate', selectorStyles.bwRate]],
  [111, ['.bw-rate', selectorStyles.bwRate2]],
]
