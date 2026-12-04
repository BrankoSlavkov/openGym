import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* The workout's own header (v1.3.11): ⌄ (or the editor's ✕), the name with the clock and set
     count, ⋯, and a labelled Finish pill. The name block takes what is left and truncates; the pill
     never shrinks. */
  hdrWhdrBar: {
    alignItems: 'center',
    gap: '8px',
    margin: '4px 0 12px',
  },
  /* The clock and set count may take a second line: in ru/uk the count is the long half and a
     one-line ellipsis cut exactly the 0/19 the line is there for. */
  whdrMidSub: {
    fontSize: 'var(--fs-footnote)',
    marginTop: '1px',
    fontVariantNumeric: 'tabular-nums',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '2',
    lineClamp: '2',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    textWrap: 'balance',
  },
  /* The gym the session is at (#808): small, in the clock line, a tap switches it. */
  whdrGym: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    fontSize: 'var(--fs-caption)',
    lineHeight: '1.3',
    color: 'var(--label-2)',
    background: 'none',
    border: '0',
    padding: '0',
    marginTop: '1px',
    maxWidth: '100%',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  whdrGymButton: {
    color: 'var(--acc-ink)',
    cursor: 'pointer',
  },
  whdrGymIconSvg: {
    width: '13px',
    height: '13px',
    flex: 'none',
  },
  gymOfListIconSvg: {
    width: '13px',
    height: '13px',
    verticalAlign: '-2px',
  },
  btnPillWhdrFinish: {
    width: 'auto',
    flex: 'none',
    padding: '8px 16px',
    borderRadius: '99px',
    fontSize: 'var(--fs-subhead)',
    maxWidth: '40%',
    position: 'relative',
  },
  btnPillWhdrFinishBefore: {
    content: "''",
    position: 'absolute',
    inset: '-4px 0',
  },
  /* 38px pill, 46px target; vertical only so the ⋯ button keeps its edge */
  /* Animations set to Small: the picture beside the exercise name, with an expand badge. */
  wthumb: {
    position: 'relative',
    flex: 'none',
    width: '48px',
    height: '48px',
    borderRadius: '10px',
    overflow: 'hidden',
    padding: '0',
  },
  wthumbThumb: {
    width: '48px',
    height: '48px',
    borderRadius: '10px',
  },
  wthumbThumbX: { background: 'var(--surface-3)' },
  /* The compact layout's still (1.4.5): smaller, a quiet glance at which machine it is. */
  wthumbDenseThumb: {
    width: '40px',
    height: '40px',
    borderRadius: '9px',
  },
  wthumbActive: { transform: 'scale(var(--press-scale-sm))' },
  exhd: { alignItems: 'center' },
  wprog: {
    height: '4px',
    background: 'var(--surface-2)',
    borderRadius: '99px',
    overflow: 'hidden',
    marginBottom: '16px',
  },
  wprogI: {
    display: 'block',
    height: '100%',
    background: 'var(--acc)',
    borderRadius: '99px',
    transformOrigin: 'left center',
    transition: 'transform var(--med) var(--ease)',
  },
  /* The bar with the session's volume at its end (#774): 12 px tall where the bar is 4, so it takes
     8 px less margin and the header keeps the exact height it has without it. */
  wprogRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '12px',
    marginBottom: '8px',
  },
  /* The explorer's muscle groups (#900): the chevron says the chip opens into its muscles below. */
  mxGroupsChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  },
  mxGroupsChipMxChev: {
    display: 'inline-block',
    fontSize: '.78em',
    opacity: '.7',
  },
  /* A paused workout (#976): one calm line under the header, the clock's own colour, and Resume. */
  wprogRowWhdrStick: {
    flex: '1',
    minWidth: '0',
    marginBottom: '0',
  },
  whdrStickWprogRow: { marginBottom: '2px' },
  exmedia: {
    position: 'relative',
    borderRadius: 'var(--r-lg)',
    overflow: 'hidden',
    background: '#fff',
    marginBottom: '12px',
  },
  exmediaImg: {
    width: '100%',
    height: '320px',
    objectFit: 'contain',
    display: 'block',
  },
  exmediaGifhintGiftoggle: {
    position: 'absolute',
    bottom: '9px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    background: 'rgba(0,0,0,.45)',
    color: '#fff',
    borderRadius: '99px',
    padding: '5px 11px',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
    WebkitBackdropFilter: 'blur(12px)',
    backdropFilter: 'blur(12px)',
  },
  exmediaGifhint: { insetInlineEnd: '9px' },
  exmediaGiftoggle: { insetInlineStart: '9px' },
  exmediaIcnGiftoggle: { fontSize: 'var(--fs-footnote)' },
  mviewerAskB: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'flex-end',
  },
  sethead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '0 0 6px',
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    fontWeight: '500',
    letterSpacing: '0',
  },
  setheadNSp: {
    width: '24px',
    flex: 'none',
  },
  setheadWSp: {
    flex: '1.4',
    textAlign: 'center',
  },
  setheadRSp: {
    flex: '1',
    textAlign: 'center',
  },
  /* Cardio's second heading switches Speed and Distance (#887): it reads as the heading it is,
     with a small swap glyph, and a hit area as tall as the row of headings. */
  setheadHdSwap: {
    all: 'unset',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    minHeight: '24px',
    padding: '0 4px',
    borderRadius: '6px',
    color: 'inherit',
    font: 'inherit',
    textDecoration: 'underline dotted',
    textUnderlineOffset: '3px',
  },
  setheadHdSwapSvg: {
    fontSize: '.85em',
    opacity: '.7',
  },
  setheadHdSwapFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '1px',
  },
  setheadEffSp: { textAlign: 'center' },
  setheadCkSp: {
    width: '30px',
    flex: 'none',
  },
  setrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 0',
    position: 'relative',
  },
  setrowBefore: {
    content: "''",
    position: 'absolute',
    insetInlineStart: '32px',
    insetInlineEnd: '0',
    top: '0',
    height: 'var(--hair)',
    background: 'var(--sep)',
  },
  /* the per-side wrapper carries its own .n (the set number in front of the L/R rows) */
  setrowNSetrowSide: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
    flex: 'none',
    position: 'relative',
    padding: '0',
    border: '0',
    fontFamily: 'inherit',
    cursor: 'pointer',
    transition: 'background var(--fast),color var(--fast)',
  },
  setrowStpW: {
    flex: '1.4',
    minWidth: '0',
  },
  setrowStpR: {
    flex: '1',
    minWidth: '0',
  },
  /* The number outranks the buttons in every set row, not only the ones with an effort column
     that #235 covered: a 320 px phone left 0–6 px for the reps number and showed 102.5 as "102",
     and the cardio row's 10.5 km/h read "10" at 368 px (QA C2, C21, C24). The field reserves the
     widest value it shows at its font — "227.5" kg, "100" reps or "10.5" km/h (`--num`, incl.
     the field's 4 px padding and 2 px against font rounding) — and the two buttons give up width
     first, down to an 18 px floor, before anything is clipped. The cell itself is never narrower
     than number + two floors, so the row's flex hands a starving cell width from the others
     instead of clipping its buttons. */
  setrowStpButton: {
    width: '32px',
    height: '44px',
  },
  /* Only the weight/reps buttons: `.effcell-stp` is a `.stp` too, and its value is a `<button>`,
     so a rule on `.setrow .stp button` would outrank `.effcell-stp .val` and stop the value from
     filling the cell (it bunched left with dead space next to it at desktop widths). */
  setrowWRButton: {
    flex: '0 1 auto',
    minWidth: 'var(--btn-floor)',
  },
  /* Settings → Text size (1.4.5): a set row's numbers grow with the text up to Large (×1.12) and no
     further, and their columns (`--num`) with them: at Larger and Largest the labels around them keep
     growing, but "227.5" and "10.5" still fit between the − and + of a 390 px row instead of
     clipping to "10.!". Smallest shrinks them as it shrinks everything. --text-k: lib/display-prefs.ts. */
  setrowSethead: { '--num-k': 'min(var(--text-k, 1), 1.12)' },
  setrowStpNum: { fontSize: 'min(var(--fs-body), calc(17px * 1.12))' },
  setrowSetheadWSp: { '--num': 'calc(48px * var(--num-k))' },
  setrowSetheadRSp: { '--num': 'calc(39px * var(--num-k))' },
  setrowWSpRSp: {
    '--btn-floor': '18px',
    minWidth: 'calc(var(--num) + 2*var(--btn-floor))',
  },
  /* no buttons (Workout controls → steppers off): the number alone is the floor. The header
     carries the same `plain` so its columns freeze where the cells do. */
  setrowWSpRSp2: { '--btn-floor': '0px' },
  setrowValR: { minWidth: 'var(--num)' },
  /* A timed hold logs the seconds in the first column and the load in the second, so the two
     columns swap roles: the load carries "227.5" and needs the wider reserve and the bigger share,
     the seconds column "120". Without the swap the load input was 35 px for a 41.7 px "102.5" at
     368 and 412 px — "102.5 kg" read "102.!" — while the seconds column sat on 67 px for "120". */
  setrowSetheadWSp2: {
    flex: '1',
    '--num': 'calc(39px * var(--num-k))',
  },
  setrowSetheadRSp2: {
    flex: '1.4',
    '--num': 'calc(48px * var(--num-k))',
  },
  /* The effort column is a single tap-to-pick button, not a stepper. It is a direct flex child
     of the row (like the .stp cells), carrying its own column width via flex. `align-self` and
     a fixed height stop the row from stretching it taller than the weight/reps cells; it is NOT
     inside `.stp`, so the stepper's 32px fixed button width (which wrapped "RIR") never applies. */
  /* flex-basis:0 so the button's width comes from its flex share, not its text, and the column
     never jumps between an empty "RIR" and a logged "2". The unrated state uses `.is-empty`, not
     the generic `.empty` (which is a full-page empty-state with 44px padding — sharing that name
     inflated the cell to ~90px). */
  setrowSetheadEffSp: {
    flex: '.8 1 0',
    minWidth: '0',
  },
  /* The whole effort column — empty cell, logged cell and header label alike, so the row does not
     jump when a rating is added and the label does not drift — never goes below what the logged
     stepper needs at its floor: 28 px value + two 16 px buttons + the 1.5 px borders. The row's
     flex hands the difference back to weight and reps, whose own buttons shrink for it. */
  setrowSetheadEffSp2: { minWidth: '64px' },
  effcell: {
    boxSizing: 'border-box',
    height: '44px',
    borderRadius: '10px',
    background: 'var(--surface-2)',
    border: '1.5px solid transparent',
    color: 'var(--label)',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '600',
    letterSpacing: '-.01em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    lineHeight: '1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background var(--fast),transform var(--fast),border-color var(--fast)',
  },
  effcellActive: { transform: 'scale(var(--press-scale-sm))' },
  effcellIsEmpty: {
    color: 'var(--label-2)',
    fontWeight: '500',
    fontSize: 'var(--fs-caption)',
    letterSpacing: '.02em',
  },
  /* a logged rating becomes a −/value/+ stepper, tinted by its effort band: the band colour
     fills the cell at low opacity (set inline via color-mix), borders it, and colours the value.
     the +/− buttons step 0.5 on the profile's scale; the value opens the picker. it carries the
     same column flex as the plain .effcell so the row does not jump when a rating is added. */
  setrowEffcellStpEff3: {
    height: '44px',
    borderRadius: '10px',
    border: '1.5px solid transparent',
    transition: 'background var(--fast),border-color var(--fast)',
  },
  effcellStpButton: { color: 'inherit' },
  effcellStpButton2: {
    width: '26px',
    height: '44px',
    fontSize: 'var(--fs-subhead)',
    opacity: '.85',
    flex: '0 1 auto',
    minWidth: '16px',
  },
  /* the value is the tap target for the picker, so it keeps a 28 px finger's width for "8.5" and
     the −/+ shrink first — on a 368 px phone it had collapsed to 4 px under its own digits, and a
     tap on the number stepped the rating instead of opening the picker (QA C22) */
  effcellStpVal: {
    flex: '1',
    minWidth: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--fs-subhead)',
    fontWeight: '600',
    letterSpacing: '-.01em',
    fontVariantNumeric: 'tabular-nums',
    lineHeight: '1',
    alignSelf: 'stretch',
    color: 'inherit',
  },
  effcellStpValActive: { background: 'var(--surface-3)' },
  /* the effort cell needs less room now (one short value, no +/- buttons), so weight/reps keep
     more of the row on narrow phones than they did when three steppers had to share it */
  setrowEffcellStpEff32: { flex: '.8 1 0' },
  setrowEff3EffcellStp: { flex: '.7 1 0' },
  setrowEff3Sethead: { gap: '6px' },
  setrowSetheadWSp3: { flex: '1.4' },
  setrowSetheadRSp3: { flex: '1.1' },
  setrowSetheadEffSp3: { flex: '.7 1 0' },
  setrowWRButton2: { width: '26px' },
  setrowStpNum2: { fontSize: 'min(.875rem, calc(14px * 1.12))' },
  /* the same reserved widths as a plain row's, at the smaller font */
  setrowSetheadWSp4: { '--num': 'calc(41px * var(--num-k))' },
  setrowSetheadRSp4: { '--num': 'calc(30px * var(--num-k))' },
  /* A cardio row with the incline is eff3 too, and its middle column is the speed or distance:
     "10.5" needs more than a reps count, at 360 px it read "10.!" (full QA 146). The incline beside
     it gives the width back. */
  setrowSetheadRSp5: { '--num': 'calc(36px * var(--num-k))' },
  setrowEff3EffcellStpButton: { width: '22px' },
  setrowEffcellStpVal: { fontSize: '.875rem' },
  /* effort quick picker sheet: colour-coded preset buttons, hardest (purple) first */
  /* effort picker: the ⋯-menu list with the value in the icon square, tinted per band; the
     exact-value row carries the same stepper as the logged cell in the set row. */
  effpickMenuItemEffpickN: {
    background: 'var(--bc)',
    color: '#fff',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '700',
    letterSpacing: '-.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  effpickMenuItemOn: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--bc) 14%,var(--surface))', 'var(--surface)'),
  },
  effpickMenuOnIsOn: { color: 'var(--bc)' },
  effpickEffpickFree: { paddingInlineEnd: '8px' },
  effpickEffpickFreeStp: {
    flex: 'none',
    width: '148px',
  },
  effpickStpNum: {
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
  },
  effpickStpNum2: {
    color: 'var(--label-3)',
    fontWeight: '500',
  },
  /* A ticked set fades back. Its parts fade, not the row: the number keeps full opacity and is drawn
     in the faded colours instead, so the set-vs-last arrow and the failure mark on it stay readable
     (at .45 the light theme's arrow was 2:1). The look is the same as the old row opacity. */
  setrowDoneN: { opacity: '.6' },
  /* .45 left the text at 1.8 to 3.1:1. At .6 the --label text holds 5.7:1 (light) and the units and
     empty cells, which are --label-2 and would fade to ~2.5:1, take --label so they land the same. */
  setrowEffcellIsEmptyI: { color: 'var(--label)' },
  setrowDoneN2: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  /* one-sided (unilateral) sets (issue #60): the set number sits beside a two-row L/R stack, each
     side its own weight/reps/effort + done tick. The two inner rows reuse .setrow so their columns
     line up with the header exactly like a straight set — only the leading .n circle is replaced by
     a small L/R badge of the same width. */
  setrowSide: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '4px 0',
    position: 'relative',
  },
  setrowSideBefore: {
    content: "''",
    position: 'absolute',
    insetInlineStart: '32px',
    insetInlineEnd: '0',
    top: '0',
    height: 'var(--hair)',
    background: 'var(--sep)',
  },
  setrowSideN: { alignSelf: 'center' },
  setrowSideSideRows: {
    flex: '1',
    minWidth: '0',
    display: 'flex',
    flexDirection: 'column',
  },
  /* inner side rows: no leading number circle (the badge takes its place), no top hairline between
     the two sides of the same set — they read as one unit. */
  setrowSideSetrowSide: { padding: '4px 0' },
  setrowSideSetrowSideBefore: { display: 'none' },
  sidetag: {
    width: '24px',
    height: '24px',
    borderRadius: '8px',
    background: 'var(--surface-2)',
    color: 'var(--label-3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--fs-caption2)',
    fontWeight: '600',
    flex: 'none',
  },
  /* A one-sided row with an effort column is the tightest line in the app: set number, L/R badge,
     two steppers, effort, tick. On a narrow phone the reps stepper's two buttons took all of its
     width and the number between them was gone (issue #235, 368 px). The number outranks the
     buttons here: slimmer buttons, tighter gaps, and reps gets the same share as the weight. */
  setrowSideSideEff3: { gap: '4px' },
  setrowSideStpR: { flex: '1.4' },
  setrowSideEffcellEffcellStp: { flex: '.6 1 0' },
  setrowSideWRButton: { width: '20px' },
  /* The header is laid out like a straight row, but in front of an L/R row's weight cell sit the
     set number, its gap AND the side badge, so over per-side rows the labels stood 17–23 px left
     of their cells (QA C5). `.per-side` (set by Workout.jsx) widens the number slot by the badge
     and takes the badge's gap as its own, so header and rows share one column track; with an
     effort column it also mirrors the side rows' own shares (reps 1.4, effort .6). */
  setheadPerSideNSp: { width: '56px' },
  setheadPerSideEff3: { gap: '4px' },
  setheadEff3RSp: { flex: '1.4' },
  setheadEff3EffSp: { flex: '.6 1 0' },
  setrowWRButtonUnder400: { width: '21px' },
  setrowSetheadRSpUnder400: { flex: '1.25' },
  setrowSideUnder400: { gap: '5px' },
  setrowSideSetrowSideUnder400: { gap: '4px' },
  setrowSideSideSidetagUnder400: { width: '20px' },
  setrowSideStpNumUnder400: { fontSize: 'min(.875rem, calc(14px * var(--num-k)))' },
  setrowSidePerSideWSpUnder400: { '--num': 'calc(41px * var(--num-k))' },
  setrowSidePerSideRSpUnder400: { '--num': 'calc(30px * var(--num-k))' },
  setrowSideWRButtonUnder400: { width: '18px' },
  setheadPerSideUnder400: { gap: '4px' },
  setheadPerSideNSpUnder400: { width: '49px' },
  /* The effort column steps down twice on the way to a narrow screen, not once. Its −/+ are gone
     below 360 px (see the 359 px query), and from 366 px an L/R row carries them at full size in a
     sets card two insets deep — in a list unit, or in a superset card. In between it could do
     neither: the 64 px the pill needs for a 28 px value and two 16 px button floors left the row
     6, 5, 4, 3, 2 and 1 px wider than its card's content box at 360–365 px, so its done tick sat
     in the card's side padding. The −/+ give way there too, to a 12 px floor — they are what the
     cell sheds first, a pixel further down they go altogether — and the row keeps everything that
     carries meaning: the rating stays a 28 px tap target, the weight and reps columns keep their
     numbers, their buttons and their floors, and the header keeps its single line ("WEIGHT (KG)"
     has 1.5 px to spare in a 77 px column and would wrap if the weight column paid instead).
     An L/R row in a superset in the list view has no −/+ to shrink below 430 px; the rule for it
     below is more specific and keeps the cell at 34 px. */
  setrowPerSideEffSpAt360: { minWidth: '56px' },
  setrowSideEffcellStpButtonAt360: { minWidth: '12px' },
  /* An L/R row with an effort column inside a superset in the list view sits behind three insets
     (unit, superset card, sets card). It used to drop the RIR −/+ here and hand the width to an
     oversized weight cell — but the rating is the field you reach for most on a unilateral set, so
     it keeps the same −/+ stepper a normal row has, just shrunk, and the weight cell pays for it
     instead. The effort cell reserves its 28 px value plus two 12 px button floors (≈54 px); the
     weight column gives up the matching width (a per-side weight is one limb's load, so its 48 px
     reserve was generous), so the row's total is unchanged and everything still fits at 412 px. */
  wlUnitSideEffcellStpButtonUnder429: { minWidth: '12px' },
  wlUnitPerSideEffSpUnder429: { minWidth: '54px' },
  wlUnitPerSideWSpUnder429: { '--btn-floor': '12px' },
  wlUnitPerSideWSpUnder4292: { '--num': '33px' },
  wlUnitStpWButtonUnder429: { width: '18px' },
  /* Below 360 px a row with an effort column cannot hold three numbers and six buttons: with the
     set number, tick and gaps gone a card leaves ~178 px, and 102.5 / 12 / 8.5 at their floors need
     ~197. The effort −/+ give way there on every row — the value stays (26 px for "8.5" plus the
     border), still opens the picker on tap, and the picker's exact row steps in halves as before;
     weight and reps keep their buttons. */
  setrowEffcellStpButtonUnder359: { display: 'none' },
  setrowSidePerSideUnder359: { minWidth: '29px' },
  setrowEffcellStpValUnder359: { minWidth: '26px' },
  setrowSideWSpRSpUnder359: { '--btn-floor': '16px' },
  setrowSideStpNumUnder359: { fontSize: 'min(var(--fs-footnote), 13px)' },
  setrowSidePerSideWSpUnder359: { '--num': '38px' },
  setrowSidePerSideRSpUnder359: { '--num': '28px' },
  setrowStpNumUnder359: { fontSize: '.875rem' },
  setrowSetheadWSpUnder359: { '--num': '30px' },
  setrowSetheadRSpUnder359: { '--num': '41px' },
  setrowWSpRSpUnder359: { '--btn-floor': '16px' },
  /* a side row is a .setrow, so its children already fade; fading the row too stacked to .36 */
  setrowDoneSidetag: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  /* drop-set drops / rest-pause bursts riding on a work row, editable like the row itself
     (issue: drop-sets & rest-pause) */
  /* Cardio's effort chip (Q5): a quiet pill under the row until rated, then the value in its effort
     colour. 28px tall to sit light under the row; the ::before lends it a 40px tap area. */
  cardioEff: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    height: '28px',
    padding: '0 11px 0 9px',
    borderRadius: '99px',
    border: '1px dashed var(--label-3)',
    background: 'transparent',
    color: 'var(--label-2)',
    font: 'inherit',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'transform 160ms var(--ease),background-color 160ms ease',
  },
  cardioEffBefore: {
    content: "''",
    position: 'absolute',
    inset: '-6px -2px',
  },
  cardioEffIcn: { fontSize: 'var(--fs-footnote)' },
  cardioEffOn: {
    borderStyle: 'solid',
    borderColor: 'var(--eff)',
    color: 'var(--eff)',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--eff) 16%,var(--surface-2))', 'var(--surface-2)'),
    fontWeight: '600',
  },
  cardioEffActiveDisabled: { transform: 'scale(var(--press-scale))' },
  cardioEffDisabled: {
    opacity: '.45',
    cursor: 'default',
  },
  cardioEffFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '2px',
  },
  cardioEffReducedMotion: { transition: 'none' },
  subrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '3px',
    paddingInline: '32px 0',
  },
  /* A done set's drops and bursts are done with it (Discord, dark._.ninja): greyed like the row. */
  subrowDone: { opacity: '.6' },
  /* Under an L/R row the set number already sits outside the .side-rows box, so the indent that
     tucks a straight row's drops under its number would be paid twice — at 320 px both number
     fields of a per-side drop collapsed to 0 px (QA C3). The label starts under the badge instead. */
  setrowSideSideRowsSubrow: { paddingInlineStart: '0' },
  subrowSubn: {
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-3)',
    flex: 'none',
    width: '46px',
  },
  /* the number outranks the buttons here as in the row above: room for "227.5" (a drop's weight)
     or "100" (the second mini is always reps) at 13 px, and the buttons shrink to 16 px first */
  subrowStpMini: {
    flex: '1',
    '--num': '38px',
    minWidth: 'calc(var(--num) + 32px)',
  },
  subrowStpMini2: { '--num': '28px' },
  subrowStpMiniButton: {
    width: '26px',
    height: '30px',
    flex: '0 1 auto',
    minWidth: '16px',
  },
  subrowMiniVal: { minWidth: 'var(--num)' },
  subrowMiniNum: {
    fontSize: 'var(--fs-footnote)',
    minHeight: '30px',
  },
  subrowIconbtn: {
    width: '26px',
    height: '26px',
    fontSize: 'var(--fs-caption2)',
    flex: 'none',
  },
  /* A cardio row with the incline is three steppers too, and at 320 px it pushed the tick past the
     card's edge. Below 360 px the incline gives up its −/+ like the effort column does: the number
     stays and takes a typed grade. */
  setrowIncPlainButtonUnder359: { display: 'none' },
  setrowSetheadIncSpUnder359: { '--btn-floor': '0px' },
  /* label 46, two minis at their floors 70 + 60, the ✕ and three gaps: 252 px with the indent — the
     whole row at 320 px. The label starts under the number circle's inner edge there instead. */
  subrowPlatelineUnder359: { paddingInlineStart: '24px' },
  /* Plate line under a set row (Workout.jsx loadLine): the stack for this row's weight, what is
     missing from the inventory, and what to strip/add from the row above. */
  plateline: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '0 5px',
    paddingInline: '32px 0',
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    lineHeight: '1.3',
  },
  platelineIcn: {
    fontSize: 'var(--fs-caption)',
    flex: 'none',
    opacity: '.8',
  },
  platelineShort: { color: 'var(--orange)' },
  platelineMoves: {
    marginInlineStart: 'auto',
    color: 'var(--label-3)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  /* The number is the set's menu (drop / burst / remove); a 24px circle needs a finger-sized hit area. */
  setrowNBefore: {
    content: "''",
    position: 'absolute',
    inset: '-10px',
  },
  /* A set taken to failure: a small "F" on the number's corner, in the colour the effort scale
     gives "nothing left" (effort.js EFFORT_BANDS). */
  setrowFailmarkSetrowSide: {
    position: 'absolute',
    top: '-5px',
    insetInlineEnd: '-6px',
    minWidth: '13px',
    height: '13px',
    padding: '0 2px',
    borderRadius: '7px',
    background: 'var(--purple)',
    color: '#fff',
    fontSize: '.5625rem',
    fontWeight: '700',
    lineHeight: '13px',
    textAlign: 'center',
    pointerEvents: 'none',
  },
  /* Set vs last time (#907): a small arrow on the set's number, the bottom corner (the failure "F"
     has the top one). A raised chip with a hairline (P11), so it reads over a ticked number's
     green; the glyph in the status inks, never the bare system colours (1.4.5 features pass). */
  setrowSettrendSetrowSide: {
    position: 'absolute',
    bottom: '-6px',
    insetInlineEnd: '-7px',
    minWidth: '15px',
    height: '15px',
    padding: '0 2px',
    borderRadius: '8px',
    background: 'var(--surface-raised)',
    boxShadow: '0 0 0 1px var(--raised-line)',
    fontSize: 'var(--fs-caption2)',
    fontWeight: '700',
    lineHeight: '15px',
    textAlign: 'center',
    pointerEvents: 'none',
  },
  settrendInline: {
    display: 'inline-block',
    marginInlineStart: '3px',
    fontWeight: '700',
    fontSize: '.95em',
  },
  settrendUp: { color: 'var(--green-ink)' },
  settrendSame: { color: 'var(--label-2)' },
  settrendDown: { color: 'var(--orange-ink)' },
  /* A note on one set: a quiet row under the set, on the plate line's indent, that opens the note.
     32px tall with a hit area reaching into the gaps around it (44px); a row, so a press fills
     (P13). In History, a mark after the set and the note under the exercise. */
  setnoteLineIcn: {
    flex: 'none',
    fontSize: 'var(--fs-caption)',
    color: 'var(--gold-ink)',
  },
  setnoteLineSpan: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: '0',
  },
  setrecInFrom: {
    opacity: '0',
    transform: 'translateY(-3px)',
  },
  setrecInTo: {
    opacity: '1',
    transform: 'none',
  },
  setrecPop: {
    transform: 'scale(.8)',
    opacity: '0',
  },
  setrecPop2: {
    transform: 'scale(1.12)',
    opacity: '1',
  },
  setrecPop3: { transform: 'scale(1)' },
  setrecSetrecHintUnder359: { paddingInlineStart: '24px' },
  setrecIcnReducedMotion: { animation: 'fade-only var(--fast) ease both' },
  fadeOnlyFrom: { opacity: '0' },
  fadeOnlyTo: { opacity: '1' },
  setnoteHist: {
    marginTop: '3px',
    display: 'flex',
    gap: '4px',
    alignItems: 'baseline',
  },
  setnoteHistIcn: {
    flex: 'none',
    fontSize: 'var(--fs-caption2)',
    color: 'var(--gold-ink)',
    transform: 'translateY(1px)',
  },
  /* No +/- buttons: the number field takes the whole cell and is the tap target. */
  stpPlain: { gridTemplateColumns: '1fr' },
  stpPlainVal: { width: '100%' },
  stpPlainNum: {
    width: '100%',
    textAlign: 'center',
  },
  /* The "More" fold: its sub lists what is inside on one line, cut with an ellipsis. */
  menuListMenuMoreGrow: { minWidth: '0' },
  menuListMenuMoreSs: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  menuMoreMenuChevRtl: { transform: 'none' },
  setextraChipAdd: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    color: 'var(--acc-ink)',
  },
  setextraChipAddSvg: {
    width: '13px',
    height: '13px',
  },
  setextraChipAddDisabled: { opacity: '.35' },
  /* why the next target is what it is (issue #17) */
  progline: {
    width: '100%',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '7px',
    margin: '6px 0 2px',
    padding: '0',
    textAlign: 'start',
    fontSize: 'var(--fs-footnote)',
    lineHeight: '1.38',
    color: 'var(--acc-ink)',
  },
  proglineWarn: { color: 'var(--gold-ink)' },
  proglineSvg: {
    flex: 'none',
    marginTop: '2px',
  },
  /* "Last time" / "Best set" under the plan line (#173): a button that switches between the two,
     looking like the plain line it replaced, with a small icon to say it can be tapped. */
  refline: {
    width: '100%',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '6px',
    marginBottom: '4px',
    padding: '0',
    textAlign: 'start',
  },
  /* The plan and the last time are what you read between sets, so they sit in the secondary grey, not
     the tertiary one (2.5:1, which the gym's light washed out). .dim stays on them for the markup. */
  planlineDimRefline: { color: 'var(--label-2)' },
  reflineSvg: {
    flex: 'none',
    marginTop: '2px',
    fontSize: 'var(--fs-caption)',
  },
  /* an exercise kept out of progression for this session, with its undo */
  noprogSvg: { flex: 'none' },
  noprogChip: {
    marginInlineStart: 'auto',
    padding: '3px 11px',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--orange)',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--orange) 14%,transparent)', 'rgba(255,159,10,0.14)'),
  },
  /* start a timed set (issue #16) — sits where you'd otherwise reach for the checkbox */
  setrowSetgo: {
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface-2)',
    color: 'var(--acc-ink)',
    fontSize: '.875rem',
    transition: 'background var(--fast),opacity var(--fast)',
  },
  setrowSetgo2: { position: 'relative' },
  setrowSetgoBefore: {
    content: "''",
    position: 'absolute',
    inset: '-7px -3px',
  },
  /* 30px look, 44px tall; narrower sideways so it stays off the stepper and the tick */
  setrowSetgoDisabled: {
    opacity: '.3',
    cursor: 'default',
  },
  setrowSetgoDisabledActive: { background: 'var(--surface-3)' },
  /* exercise-config sheet: three steppers side by side on narrow phones */
  cfgrow: { gap: '8px' },
  cfgrowDiv: {
    flex: '1',
    minWidth: '0',
  },
  cfgrowStpButton: { width: 'min(30px, calc(30px / var(--text-k, 1)))' },
  /* Settings → Text size at Larger and Largest: three steppers abreast left the number 31px at
     360, "108" read "10" (Tools → Load for reps at an RPE, full QA 146). Like the set row, the
     number stops growing past Large and the buttons give back what the bigger text took. */
  cfgrowStpNum: { fontSize: 'min(var(--fs-body), calc(17px * 1.12))' },
  cfgrowStpL: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  /* The double-progression row holds four (Step / Reps from / Reps up to / Deload 1RM). Each stepper
     already spends 64px on its two buttons, so four abreast left the input 1px at 320 and 13px at
     368 — "1.25" showed as "1.2", "90" as "9(". Below 480px the row wraps into two pairs instead;
     from there up four abreast still leaves the input 40px or more. The basis is half the row minus
     half the gap, so each line takes exactly two. */
  cfgrowCfgrow4Under479: { flexWrap: 'wrap' },
  cfgrowCfgrow4DivUnder479: { flexBasis: 'calc(50% - 4px)' },
  /* Three abreast at 320 (Sets / Reps / Weight) left the weight 25px: "72.5" read "72." (night QA
     146). Narrower buttons below 360px give it back 16px; they stay 44px tall, the tap target. */
  cfgrowCfgrow4StpButtonUnder359: { width: 'min(22px, calc(30px / var(--text-k, 1)))' },
  /* --- workout list view: every unit stacked, the current one outlined --- */
  /* minmax(0, …): a grid's default `auto` track is at least as wide as its widest content, so a set
     row whose cells have floors (see .setrow .stp) would widen the whole unit past the screen and
     push the ticks off it. Capped, a row that does not fit overflows its own card instead. */
  workoutList: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr)',
    gap: '14px',
  },
  wlUnit: {
    borderRadius: 'var(--r-lg)',
    padding: '14px 14px 4px',
    background: 'var(--surface-2)',
  },
  /* scrolled to when the list opens (#224): clear the sticky header above it. Workout.jsx
     measures the header (--whdr-h on .workout-list, safe area included) because it grows when
     the session name wraps; the fallback is the height of a one-line header. */
  wlUnit2: { scrollMarginTop: 'calc(var(--whdr-h, var(--sat) + var(--conn) + 80px) + 16px)' },
  /* A superset is one unit, so finishing a member and moving to the next scrolls to that member's
     own row (Workout.jsx), not the unit: the row needs the same clearance under the sticky header,
     since scroll-margin does not inherit from the .wl-unit around it. Scoped to the list so Cards,
     which has no pinned header, is untouched. */
  workoutListSetrowSetrowSide: { scrollMarginTop: 'calc(var(--whdr-h, var(--sat) + var(--conn) + 80px) + 16px)' },
  wlUnitCur: { boxShadow: 'inset 0 0 0 1.5px var(--acc-line)' },
  wlSummary: {
    display: 'grid',
    gap: '8px',
    paddingBottom: '10px',
  },
  /* the folded unit is a button (a tap opens it again): full width, text where it always sat */
  wlSummaryButton: {
    width: '100%',
    padding: '0 0 10px',
    textAlign: 'start',
    borderRadius: 'var(--r-sm)',
  },
  /* --- the chip per exercise at the top of a running workout (#323) --- */
  /* One numbered chip per unit, filled from the bottom as far as its work sets are ticked (--f, 0 to 1,
     set by WorkoutChips): orange while it is under way, green once it is full. An orange outline
     says started, so the state reads without the colour. The current one has the accent ring. Every
     chip is the same height whatever its state, and the row scrolls sideways (.chips), so nothing
     here can move the page while you type. 28px chips with the strip's own padding keep the row at
     about the height of the line it replaces. */
  chipsWchips: {
    gap: '6px',
    padding: '4px 5px 5px',
    marginBottom: '11px',
  },
  /* room for the current chip's ring: the strip clips; 11 + its 5px padding = 16px under the chips */
  whdrChipsWchips: { marginBottom: '5px' },
  /* the pinned header's own 6px margin is the rest of the 16 */
  wchip: {
    '--ring': 'var(--sep)',
    flex: 'none',
    position: 'relative',
    isolation: 'isolate',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    overflow: 'hidden',
    minWidth: '28px',
    height: '28px',
    padding: '0 8px',
    borderRadius: '99px',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '600',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--label-2)',
    background: 'var(--surface)',
  },
  /* The fill is a layer scaled from the bottom (transform only), the ring a layer above it. */
  wchipBeforeAfter: {
    content: '""',
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
  },
  wchipBefore: {
    backgroundColor: stylex.firstThatWorks(
      'color-mix(in srgb,var(--orange) 45%,var(--surface))',
      'rgba(255,159,10,0.45)',
    ),
    transform: 'scaleY(var(--f,0))',
    transformOrigin: 'bottom',
    transition: 'transform 240ms cubic-bezier(0.23,1,0.32,1),background-color 200ms',
  },
  wchipAfter: {
    borderRadius: 'inherit',
    boxShadow: 'inset 0 0 0 1.5px var(--ring)',
  },
  wchip2: {
    position: 'relative',
    zIndex: '1',
  },
  wchipIcn: {
    width: '12px',
    height: '12px',
  },
  wchipActive: { transform: 'scale(var(--press-scale-sm))' },
  wchipPartial: {
    '--ring': 'var(--orange)',
    color: 'var(--label)',
  },
  wchipDone: {
    '--ring': 'transparent',
    color: 'var(--label)',
  },
  wchipDoneBefore: {
    backgroundColor: stylex.firstThatWorks('color-mix(in srgb,var(--green) 55%,var(--surface))', 'var(--green)'),
  },
  wchipCur: {
    '--ring': 'transparent',
    boxShadow: '0 0 0 2px var(--bg),0 0 0 3.5px var(--acc)',
    color: 'var(--label)',
  },
  wchipPartialCur: { '--ring': 'var(--orange)' },
  wchipBeforeReducedMotion: { transition: 'background-color 200ms' },
  /* part of the give-back above — one edge for all three insets of a row in the list view */
  wlUnitUnder404: { padding: '10px 8px 2px' },
})

export const selectors = [
  [438, ['.hdr.whdr-bar', selectorStyles.hdrWhdrBar]],
  [439, ['.whdr-mid .sub', selectorStyles.whdrMidSub]],
  [440, ['.whdr-gym', selectorStyles.whdrGym]],
  [441, ['button.whdr-gym', selectorStyles.whdrGymButton]],
  [442, ['.whdr-gym .icon,.whdr-gym svg', selectorStyles.whdrGymIconSvg]],
  [443, ['.gym-of-list .icon,.gym-of-list svg', selectorStyles.gymOfListIconSvg]],
  [444, ['.btn.pill.whdr-finish', selectorStyles.btnPillWhdrFinish]],
  [445, ['.btn.pill.whdr-finish::before', selectorStyles.btnPillWhdrFinishBefore]],
  [446, ['.wthumb', selectorStyles.wthumb]],
  [447, ['.wthumb .thumb', selectorStyles.wthumbThumb]],
  [448, ['.wthumb .thumb-x', selectorStyles.wthumbThumbX]],
  [449, ['.wthumb.dense,.wthumb.dense .thumb', selectorStyles.wthumbDenseThumb]],
  [450, ['.wthumb:active', selectorStyles.wthumbActive]],
  [451, ['.exhd', selectorStyles.exhd]],
  [452, ['.wprog', selectorStyles.wprog]],
  [453, ['.wprog i', selectorStyles.wprogI]],
  [454, ['.wprog-row', selectorStyles.wprogRow]],
  [455, ['.mx-groups .chip', selectorStyles.mxGroupsChip]],
  [456, ['.mx-groups .chip .mx-chev', selectorStyles.mxGroupsChipMxChev]],
  [457, ['.wprog-row .wprog,.whdr.stick .wprog-row .wprog', selectorStyles.wprogRowWhdrStick]],
  [458, ['.whdr.stick .wprog-row', selectorStyles.whdrStickWprogRow]],
  [459, ['.exmedia', selectorStyles.exmedia]],
  [460, ['.exmedia img', selectorStyles.exmediaImg]],
  [461, ['.exmedia .gifhint,.exmedia .giftoggle', selectorStyles.exmediaGifhintGiftoggle, true]],
  [462, ['.exmedia .gifhint', selectorStyles.exmediaGifhint]],
  [463, ['.exmedia .giftoggle', selectorStyles.exmediaGiftoggle]],
  [464, ['.exmedia .gifhint .icn,.exmedia .giftoggle .icn', selectorStyles.exmediaIcnGiftoggle]],
  [592, ['.mviewer-ask-b', selectorStyles.mviewerAskB]],
  [593, ['.sethead', selectorStyles.sethead, true]],
  [594, ['.sethead .n-sp', selectorStyles.setheadNSp]],
  [595, ['.sethead .w-sp', selectorStyles.setheadWSp]],
  [596, ['.sethead .r-sp', selectorStyles.setheadRSp]],
  [597, ['.sethead .hd-swap', selectorStyles.setheadHdSwap, true]],
  [598, ['.sethead .hd-swap svg', selectorStyles.setheadHdSwapSvg]],
  [599, ['.sethead .hd-swap:focus-visible', selectorStyles.setheadHdSwapFocusVisible]],
  [600, ['.sethead .eff-sp', selectorStyles.setheadEffSp]],
  [601, ['.sethead .ck-sp', selectorStyles.setheadCkSp]],
  [602, ['.setrow', selectorStyles.setrow]],
  [603, ['.setrow+.setrow::before', selectorStyles.setrowBefore, true]],
  [604, ['.setrow .n,.setrow-side>.n', selectorStyles.setrowNSetrowSide, true]],
  [605, ['.setrow .stp.w', selectorStyles.setrowStpW]],
  [606, ['.setrow .stp.r', selectorStyles.setrowStpR]],
  [607, ['.setrow .stp button', selectorStyles.setrowStpButton]],
  [608, ['.setrow .stp.w button,.setrow .stp.r button', selectorStyles.setrowWRButton]],
  [609, ['.setrow,.sethead', selectorStyles.setrowSethead]],
  [610, ['.setrow .stp .num', selectorStyles.setrowStpNum]],
  [611, ['.setrow .stp.w,.sethead .w-sp', selectorStyles.setrowSetheadWSp]],
  [612, ['.setrow .stp.r,.sethead .r-sp', selectorStyles.setrowSetheadRSp]],
  [613, ['.setrow .stp.w,.setrow .stp.r,.sethead .w-sp,.sethead .r-sp', selectorStyles.setrowWSpRSp]],
  [614, ['.setrow .stp.plain,.sethead.plain .w-sp,.sethead.plain .r-sp', selectorStyles.setrowWSpRSp2]],
  [615, ['.setrow .stp.w .val,.setrow .stp.r .val', selectorStyles.setrowValR]],
  [616, ['.setrow.timed .stp.w,.sethead.timed .w-sp', selectorStyles.setrowSetheadWSp2]],
  [617, ['.setrow.timed .stp.r,.sethead.timed .r-sp', selectorStyles.setrowSetheadRSp2]],
  [618, ['.setrow .effcell,.sethead .eff-sp', selectorStyles.setrowSetheadEffSp]],
  [
    619,
    [
      '.setrow .effcell,.setrow .effcell-stp,.setrow.eff3 .effcell-stp,.sethead .eff-sp',
      selectorStyles.setrowSetheadEffSp2,
    ],
  ],
  [620, ['.effcell', selectorStyles.effcell, true]],
  [621, ['.effcell:active', selectorStyles.effcellActive]],
  [622, ['.effcell.is-empty', selectorStyles.effcellIsEmpty]],
  [623, ['.setrow .effcell-stp,.setrow.eff3 .effcell-stp', selectorStyles.setrowEffcellStpEff3, true]],
  [624, ['.effcell-stp button', selectorStyles.effcellStpButton]],
  [
    625,
    [
      '.effcell-stp>button[aria-label="Decrease"],\n.effcell-stp>button[aria-label="Increase"]',
      selectorStyles.effcellStpButton2,
      true,
    ],
  ],
  [626, ['.effcell-stp .val', selectorStyles.effcellStpVal, true]],
  [627, ['.effcell-stp .val:active', selectorStyles.effcellStpValActive]],
  [628, ['.setrow .effcell-stp,.setrow.eff3 .effcell-stp', selectorStyles.setrowEffcellStpEff32]],
  [629, ['.setrow.eff3 .effcell-stp', selectorStyles.setrowEff3EffcellStp]],
  [630, ['.setrow.eff3,.sethead.eff3', selectorStyles.setrowEff3Sethead]],
  [631, ['.setrow.eff3 .stp.w,.sethead.eff3 .w-sp', selectorStyles.setrowSetheadWSp3]],
  [632, ['.setrow.eff3 .stp.r,.sethead.eff3 .r-sp', selectorStyles.setrowSetheadRSp3]],
  [633, ['.setrow.eff3 .effcell,.sethead.eff3 .eff-sp', selectorStyles.setrowSetheadEffSp3]],
  [634, ['.setrow.eff3 .stp.w button,.setrow.eff3 .stp.r button', selectorStyles.setrowWRButton2]],
  [635, ['.setrow.eff3 .stp .num', selectorStyles.setrowStpNum2]],
  [636, ['.setrow.eff3 .stp.w,.sethead.eff3 .w-sp', selectorStyles.setrowSetheadWSp4]],
  [637, ['.setrow.eff3 .stp.r,.sethead.eff3 .r-sp', selectorStyles.setrowSetheadRSp4]],
  [638, ['.setrow.eff3 .stp.r.dec,.sethead.eff3 .r-sp.dec', selectorStyles.setrowSetheadRSp5]],
  [
    639,
    [
      '.setrow.eff3 .effcell-stp>button[aria-label="Decrease"],\n.setrow.eff3 .effcell-stp>button[aria-label="Increase"]',
      selectorStyles.setrowEff3EffcellStpButton,
      true,
    ],
  ],
  [640, ['.setrow.eff3 .effcell-stp .val', selectorStyles.setrowEffcellStpVal]],
  [641, ['.effpick.menu-list .menu-item .effpick-n', selectorStyles.effpickMenuItemEffpickN, true]],
  [642, ['.effpick .menu-item.on', selectorStyles.effpickMenuItemOn]],
  [643, ['.effpick .menu-on.is-on', selectorStyles.effpickMenuOnIsOn]],
  [644, ['.effpick .effpick-free', selectorStyles.effpickEffpickFree]],
  [645, ['.effpick .effpick-free .stp', selectorStyles.effpickEffpickFreeStp]],
  [646, ['.effpick .effpick-free .stp .num', selectorStyles.effpickStpNum]],
  [647, ['.effpick .effpick-free .stp .num::placeholder', selectorStyles.effpickStpNum2]],
  [648, ['.setrow.done>*:not(.n)', selectorStyles.setrowDoneN]],
  [649, ['.setrow.done .stp .val i,.setrow.done .effcell.is-empty', selectorStyles.setrowEffcellIsEmptyI]],
  [650, ['.setrow.done .n', selectorStyles.setrowDoneN2]],
  [682, ['.setrow-side', selectorStyles.setrowSide]],
  [683, ['.setrow-side+.setrow-side::before', selectorStyles.setrowSideBefore]],
  [684, ['.setrow-side>.n', selectorStyles.setrowSideN]],
  [685, ['.setrow-side .side-rows', selectorStyles.setrowSideSideRows]],
  [686, ['.setrow-side .setrow.side', selectorStyles.setrowSideSetrowSide]],
  [687, ['.setrow-side .setrow.side+.setrow.side::before', selectorStyles.setrowSideSetrowSideBefore]],
  [688, ['.sidetag', selectorStyles.sidetag, true]],
  [689, ['.setrow-side .setrow.side.eff3', selectorStyles.setrowSideSideEff3]],
  [690, ['.setrow-side .setrow.side.eff3 .stp.r', selectorStyles.setrowSideStpR]],
  [
    691,
    [
      '.setrow-side .setrow.side.eff3 .effcell,.setrow-side .setrow.side.eff3 .effcell-stp',
      selectorStyles.setrowSideEffcellEffcellStp,
    ],
  ],
  [
    692,
    [
      '.setrow-side .setrow.side.eff3 .stp.w button,.setrow-side .setrow.side.eff3 .stp.r button',
      selectorStyles.setrowSideWRButton,
    ],
  ],
  [693, ['.sethead.per-side .n-sp', selectorStyles.setheadPerSideNSp]],
  [694, ['.sethead.per-side.eff3', selectorStyles.setheadPerSideEff3]],
  [695, ['.sethead.per-side.eff3 .r-sp', selectorStyles.setheadEff3RSp]],
  [696, ['.sethead.per-side.eff3 .eff-sp', selectorStyles.setheadEff3EffSp]],
  [
    697,
    [
      '@media (max-width:400px)',
      [
        ['.setrow.eff3 .stp.w button,.setrow.eff3 .stp.r button', selectorStyles.setrowWRButtonUnder400],
        ['.setrow.eff3 .stp.r,.sethead.eff3 .r-sp', selectorStyles.setrowSetheadRSpUnder400],
        ['.setrow-side', selectorStyles.setrowSideUnder400],
        ['.setrow-side .setrow.side', selectorStyles.setrowSideSetrowSideUnder400],
        ['.setrow-side .setrow.side .sidetag', selectorStyles.setrowSideSideSidetagUnder400],
        ['.setrow-side .setrow.side .stp .num', selectorStyles.setrowSideStpNumUnder400],
        ['.setrow-side .setrow.side .stp.w,.sethead.per-side .w-sp', selectorStyles.setrowSidePerSideWSpUnder400],
        ['.setrow-side .setrow.side .stp.r,.sethead.per-side .r-sp', selectorStyles.setrowSidePerSideRSpUnder400],
        [
          '.setrow-side .side-rows .setrow.side .stp.w button,.setrow-side .side-rows .setrow.side .stp.r button',
          selectorStyles.setrowSideWRButtonUnder400,
        ],
        ['.sethead.per-side', selectorStyles.setheadPerSideUnder400],
        ['.sethead.per-side .n-sp', selectorStyles.setheadPerSideNSpUnder400],
      ],
      true,
    ],
  ],
  [
    698,
    [
      '@media (min-width:360px) and (max-width:365px)',
      [
        [
          '.setrow.side .effcell,.setrow.side .effcell-stp,.sethead.per-side .eff-sp',
          selectorStyles.setrowPerSideEffSpAt360,
        ],
        [
          '.setrow.side .effcell-stp>button[aria-label="Decrease"],\n  .setrow.side .effcell-stp>button[aria-label="Increase"]',
          selectorStyles.setrowSideEffcellStpButtonAt360,
          true,
        ],
      ],
      true,
    ],
  ],
  [
    699,
    [
      '@media (max-width:429px)',
      [
        [
          '.wl-unit .ss-card .setrow.side .effcell-stp>button[aria-label="Decrease"],\n  .wl-unit .ss-card .setrow.side .effcell-stp>button[aria-label="Increase"]',
          selectorStyles.wlUnitSideEffcellStpButtonUnder429,
          true,
        ],
        [
          '.wl-unit .ss-card .setrow.side .effcell,.wl-unit .ss-card .setrow.side .effcell-stp,.wl-unit .ss-card .sethead.per-side .eff-sp',
          selectorStyles.wlUnitPerSideEffSpUnder429,
        ],
        [
          '.wl-unit .ss-card .setrow.side.eff3 .stp.w:not(.plain),.wl-unit .ss-card .sethead.per-side.eff3:not(.plain) .w-sp',
          selectorStyles.wlUnitPerSideWSpUnder429,
        ],
        [
          '.wl-unit .ss-card .setrow.side.eff3 .stp.w,.wl-unit .ss-card .sethead.per-side.eff3 .w-sp',
          selectorStyles.wlUnitPerSideWSpUnder4292,
        ],
        ['.wl-unit .ss-card .setrow.side.eff3 .stp.w button', selectorStyles.wlUnitStpWButtonUnder429],
      ],
      true,
    ],
  ],
  [
    700,
    [
      '@media (max-width:359px)',
      [
        [
          '.setrow .effcell-stp>button[aria-label="Decrease"],.setrow .effcell-stp>button[aria-label="Increase"]',
          selectorStyles.setrowEffcellStpButtonUnder359,
        ],
        [
          '.setrow .effcell,.setrow .effcell-stp,.setrow.eff3 .effcell-stp,.sethead .eff-sp,\n  .wl-unit .ss-card .setrow.side .effcell,.wl-unit .ss-card .setrow.side .effcell-stp,.wl-unit .ss-card .sethead.per-side .eff-sp',
          selectorStyles.setrowSidePerSideUnder359,
          true,
        ],
        ['.setrow .effcell-stp .val', selectorStyles.setrowEffcellStpValUnder359],
        [
          '.setrow-side .setrow.side.eff3 .stp.w:not(.plain),.setrow-side .setrow.side.eff3 .stp.r:not(.plain),.sethead.per-side.eff3:not(.plain) .w-sp,.sethead.per-side.eff3:not(.plain) .r-sp',
          selectorStyles.setrowSideWSpRSpUnder359,
        ],
        ['.setrow-side .setrow.side.eff3 .stp .num', selectorStyles.setrowSideStpNumUnder359],
        [
          '.setrow-side .setrow.side.eff3 .stp.w,.sethead.per-side.eff3 .w-sp',
          selectorStyles.setrowSidePerSideWSpUnder359,
        ],
        [
          '.setrow-side .setrow.side.eff3 .stp.r,.sethead.per-side.eff3 .r-sp',
          selectorStyles.setrowSidePerSideRSpUnder359,
        ],
        ['.setrow.timed .stp .num', selectorStyles.setrowStpNumUnder359],
        ['.setrow.timed .stp.w,.sethead.timed .w-sp', selectorStyles.setrowSetheadWSpUnder359],
        ['.setrow.timed .stp.r,.sethead.timed .r-sp', selectorStyles.setrowSetheadRSpUnder359],
        [
          '.setrow.timed .stp.w:not(.plain),.setrow.timed .stp.r:not(.plain),.sethead.timed:not(.plain) .w-sp,.sethead.timed:not(.plain) .r-sp',
          selectorStyles.setrowWSpRSpUnder359,
        ],
      ],
      true,
    ],
  ],
  [701, ['.setrow.side.done .sidetag', selectorStyles.setrowDoneSidetag]],
  [702, ['.cardio-eff', selectorStyles.cardioEff, true]],
  [703, ['.cardio-eff::before', selectorStyles.cardioEffBefore]],
  [704, ['.cardio-eff .icn', selectorStyles.cardioEffIcn]],
  [705, ['.cardio-eff.on', selectorStyles.cardioEffOn]],
  [706, ['.cardio-eff:active:not(:disabled)', selectorStyles.cardioEffActiveDisabled]],
  [707, ['.cardio-eff:disabled', selectorStyles.cardioEffDisabled]],
  [708, ['.cardio-eff:focus-visible', selectorStyles.cardioEffFocusVisible]],
  [709, ['@media (prefers-reduced-motion:reduce)', [['.cardio-eff', selectorStyles.cardioEffReducedMotion]]]],
  [710, ['.subrow', selectorStyles.subrow]],
  [711, ['.subrow.done>*', selectorStyles.subrowDone]],
  [712, ['.setrow-side .side-rows .subrow', selectorStyles.setrowSideSideRowsSubrow]],
  [713, ['.subrow .subn', selectorStyles.subrowSubn]],
  [714, ['.subrow .stp.mini', selectorStyles.subrowStpMini]],
  [715, ['.subrow .stp.mini+.stp.mini', selectorStyles.subrowStpMini2]],
  [716, ['.subrow .stp.mini button', selectorStyles.subrowStpMiniButton]],
  [717, ['.subrow .stp.mini .val', selectorStyles.subrowMiniVal]],
  [718, ['.subrow .stp.mini .num', selectorStyles.subrowMiniNum]],
  [719, ['.subrow .iconbtn', selectorStyles.subrowIconbtn]],
  [
    720,
    [
      '@media (max-width:359px)',
      [
        ['.setrow .stp.inc:not(.plain)>button', selectorStyles.setrowIncPlainButtonUnder359],
        ['.setrow .stp.inc,.sethead .inc-sp', selectorStyles.setrowSetheadIncSpUnder359],
      ],
      true,
    ],
  ],
  [721, ['@media (max-width:359px)', [['.subrow,.plateline', selectorStyles.subrowPlatelineUnder359]], true]],
  [722, ['.plateline', selectorStyles.plateline]],
  [723, ['.plateline .icn', selectorStyles.platelineIcn]],
  [724, ['.plateline .short', selectorStyles.platelineShort]],
  [725, ['.plateline .moves', selectorStyles.platelineMoves]],
  [726, ['.setrow .n::before', selectorStyles.setrowNBefore]],
  [727, ['.setrow .n .failmark,.setrow-side>.n .failmark', selectorStyles.setrowFailmarkSetrowSide]],
  [728, ['.setrow .n .settrend,.setrow-side>.n .settrend', selectorStyles.setrowSettrendSetrowSide, true]],
  [729, ['.settrend.inline', selectorStyles.settrendInline]],
  [730, ['.settrend.up', selectorStyles.settrendUp]],
  [731, ['.settrend.same', selectorStyles.settrendSame]],
  [732, ['.settrend.down', selectorStyles.settrendDown]],
  [733, ['.setnote-line .icn', selectorStyles.setnoteLineIcn]],
  [734, ['.setnote-line span', selectorStyles.setnoteLineSpan]],
  [
    741,
    [
      '@keyframes setrec-in',
      [
        ['from', selectorStyles.setrecInFrom],
        ['to', selectorStyles.setrecInTo],
      ],
    ],
  ],
  [
    742,
    [
      '@keyframes setrec-pop',
      [
        ['0%', selectorStyles.setrecPop],
        ['60%', selectorStyles.setrecPop2],
        ['100%', selectorStyles.setrecPop3],
      ],
    ],
  ],
  [743, ['@media (max-width:359px)', [['.setrec,.setrec-hint', selectorStyles.setrecSetrecHintUnder359]]]],
  [744, ['@media (prefers-reduced-motion:reduce)', [['.setrec,.setrec .icn', selectorStyles.setrecIcnReducedMotion]]]],
  [
    745,
    [
      '@keyframes fade-only',
      [
        ['from', selectorStyles.fadeOnlyFrom],
        ['to', selectorStyles.fadeOnlyTo],
      ],
    ],
  ],
  [746, ['.setnote-hist', selectorStyles.setnoteHist]],
  [747, ['.setnote-hist .icn', selectorStyles.setnoteHistIcn]],
  [748, ['.stp.plain', selectorStyles.stpPlain]],
  [749, ['.stp.plain .val', selectorStyles.stpPlainVal]],
  [750, ['.stp.plain .num', selectorStyles.stpPlainNum]],
  [764, ['.menu-list .menu-more .grow', selectorStyles.menuListMenuMoreGrow]],
  [765, ['.menu-list .menu-more .ss', selectorStyles.menuListMenuMoreSs]],
  [766, ['[dir="rtl"] .menu-more .menu-chev', selectorStyles.menuMoreMenuChevRtl]],
  [767, ['.setextra .chip.add', selectorStyles.setextraChipAdd]],
  [768, ['.setextra .chip.add svg', selectorStyles.setextraChipAddSvg]],
  [769, ['.setextra .chip.add:disabled', selectorStyles.setextraChipAddDisabled]],
  [770, ['.progline', selectorStyles.progline, true]],
  [771, ['.progline.warn', selectorStyles.proglineWarn]],
  [772, ['.progline svg', selectorStyles.proglineSvg]],
  [789, ['.refline', selectorStyles.refline]],
  [790, ['.planline.dim,.refline.dim', selectorStyles.planlineDimRefline]],
  [791, ['.refline svg', selectorStyles.reflineSvg]],
  [792, ['.noprog svg', selectorStyles.noprogSvg]],
  [793, ['.noprog .chip', selectorStyles.noprogChip]],
  [794, ['.setrow .setgo', selectorStyles.setrowSetgo, true]],
  [795, ['.setrow .setgo', selectorStyles.setrowSetgo2]],
  [796, ['.setrow .setgo::before', selectorStyles.setrowSetgoBefore]],
  [797, ['.setrow .setgo:disabled', selectorStyles.setrowSetgoDisabled]],
  [798, ['.setrow .setgo:not(:disabled):active', selectorStyles.setrowSetgoDisabledActive]],
  [799, ['.cfgrow', selectorStyles.cfgrow]],
  [800, ['.cfgrow>div', selectorStyles.cfgrowDiv]],
  [801, ['.cfgrow .stp button', selectorStyles.cfgrowStpButton]],
  [802, ['.cfgrow .stp .num', selectorStyles.cfgrowStpNum]],
  [803, ['.cfgrow .stp-l', selectorStyles.cfgrowStpL]],
  [
    804,
    [
      '@media (max-width:479px)',
      [
        ['.cfgrow.cfgrow-4', selectorStyles.cfgrowCfgrow4Under479],
        ['.cfgrow.cfgrow-4>div', selectorStyles.cfgrowCfgrow4DivUnder479],
      ],
      true,
    ],
  ],
  [
    805,
    [
      '@media (max-width:359px)',
      [['.cfgrow:not(.cfgrow-4) .stp button', selectorStyles.cfgrowCfgrow4StpButtonUnder359]],
    ],
  ],
  [1359, ['.workout-list', selectorStyles.workoutList]],
  [1360, ['.wl-unit', selectorStyles.wlUnit, true]],
  [1361, ['.wl-unit', selectorStyles.wlUnit2]],
  [
    1362,
    [
      '.workout-list .ss-ex,.workout-list .setrow,.workout-list .setrow-side',
      selectorStyles.workoutListSetrowSetrowSide,
    ],
  ],
  [1363, ['.wl-unit.cur', selectorStyles.wlUnitCur]],
  [1364, ['.wl-summary', selectorStyles.wlSummary]],
  [1365, ['button.wl-summary', selectorStyles.wlSummaryButton]],
  [1366, ['.chips.wchips', selectorStyles.chipsWchips]],
  [1367, ['.whdr.stick .chips.wchips', selectorStyles.whdrChipsWchips]],
  [1368, ['.wchip', selectorStyles.wchip, true]],
  [1369, ['.wchip::before,.wchip::after', selectorStyles.wchipBeforeAfter]],
  [1370, ['.wchip::before', selectorStyles.wchipBefore]],
  [1371, ['.wchip::after', selectorStyles.wchipAfter]],
  [1372, ['.wchip>*', selectorStyles.wchip2]],
  [1373, ['.wchip .icn', selectorStyles.wchipIcn]],
  [1374, ['.wchip:active', selectorStyles.wchipActive]],
  [1375, ['.wchip.partial', selectorStyles.wchipPartial]],
  [1376, ['.wchip.done', selectorStyles.wchipDone]],
  [1377, ['.wchip.done::before', selectorStyles.wchipDoneBefore]],
  [1378, ['.wchip.cur', selectorStyles.wchipCur]],
  [1379, ['.wchip.partial.cur', selectorStyles.wchipPartialCur]],
  [1380, ['@media (prefers-reduced-motion:reduce)', [['.wchip::before', selectorStyles.wchipBeforeReducedMotion]]]],
  [1381, ['@media (max-width:404px)', [['.wl-unit', selectorStyles.wlUnitUnder404]], true]],
]
