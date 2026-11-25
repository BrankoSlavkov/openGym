import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- rest timer --- */
  /* One row: the clock (a button, tap to set the time left), then the controls; the progress is a
     thin line along the top edge, so it takes no width from them. On the workout screen, which has
     no tab bar (body.no-tabbar, App.jsx), the bar is docked to the bottom edge; anywhere else it
     sits just above the tab bar. */
  timer: {
    position: 'fixed',
    insetInlineStart: '12px',
    insetInlineEnd: '12px',
    bottom: 'calc(88px + var(--sab))',
    zIndex: '60',
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--surface-raised) 97%,transparent)',
      'var(--surface-raised)',
    ),
    WebkitBackdropFilter: 'saturate(180%) blur(10px)',
    backdropFilter: 'saturate(180%) blur(10px)',
    borderRadius: 'var(--r-lg)',
    padding: '12px 12px 10px',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    boxShadow: 'inset 0 0 0 var(--hair) var(--raised-line),0 12px 34px -8px rgba(0,0,0,.55)',
    animation: 'slideup var(--med) var(--ease)',
  },
  slideupFrom: {
    transform: 'translateY(16px)',
    opacity: '0',
  },
  slideupTo: {
    transform: 'none',
    opacity: '1',
  },
  timerBar: {
    position: 'absolute',
    top: '0',
    insetInlineStart: '0',
    insetInlineEnd: '0',
    height: '3px',
    background: 'var(--surface-3)',
  },
  timerBarI: {
    display: 'block',
    height: '100%',
    background: 'var(--acc)',
    transformOrigin: 'left center',
    transition: 'transform 1s linear',
    willChange: 'transform',
  },
  timerBarIRtl: { transformOrigin: 'right center' },
  /* The clock is what the bar is for, so it never gives up width: the buttons do (Skip is the one that
     gives: in a long language on a narrow phone it becomes an icon, RestTimer.jsx useSkipFits). The label under the
     clock fills the clock's width but does not widen it. */
  timerTclock: {
    flex: 'none',
    minWidth: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    textAlign: 'start',
    padding: '2px 0',
  },
  timerT: {
    fontSize: '1.75rem',
    fontWeight: '600',
    lineHeight: '1.1',
    letterSpacing: '-.026em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  /* The rest clock is as wide as the wider of its two faces, the time and Ready: the face not
     showing sits in a hidden zero-height line (data-alt), so turning Ready does not move the
     buttons beside it. */
  timerRestT: {
    display: 'flex',
    flexDirection: 'column',
  },
  timerRestTAfter: {
    content: 'attr(data-alt)',
    height: '0',
    overflow: 'hidden',
    visibility: 'hidden',
  },
  timerLbl: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    width: '0',
    minWidth: '100%',
    marginTop: '1px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  timerLblIcn: {
    fontSize: '.625rem',
    flex: 'none',
    opacity: '.8',
  },
  timerActs: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '6px',
    flex: '1 1 auto',
    minWidth: '0',
  },
  timerActsBtn: {
    paddingTop: '11px',
    paddingBottom: '11px',
  },
  /* sweaty hands, mid-set */
  timerActsAdj: {
    paddingInline: '9px',
    gap: '2px',
  },
  timerBtnPlain: {
    background: 'var(--surface-2)',
    color: 'var(--label)',
  },
  timerBtnPlainActive: { background: 'var(--surface-3)' },
  timerActsBtn2: { flex: 'none' },
  timerActsSkip: {
    minWidth: 'min(70px,100%)',
    flex: '0 1 auto',
  },
  timerActsSkipSpan: {
    display: 'grid',
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  /* Skip and Dismiss stacked in one cell, the one not in use hidden, so the button keeps one width
     between counting and Ready; so does the pause slot, kept invisible once the rest is over. */
  timerActsSkipSpan2: {
    gridArea: '1/1',
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  timerOffPauseSlot: { visibility: 'hidden' },
  /* Hidden copies of both labels, at their natural width, that RestTimer measures to decide
     whether Skip shows its label or only its icon (skip-forward, or × once Ready). */
  timerActsSkip2: { position: 'relative' },
  timerSkipSkipProbe: {
    position: 'absolute',
    insetInlineStart: '0',
    top: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    display: 'block',
    overflow: 'visible',
    width: 'max-content',
  },
  timerSkipSkipProbeSpan: {
    display: 'block',
    width: 'max-content',
    whiteSpace: 'nowrap',
  },
  timerSkipIconOnly: { minWidth: '0' },
  /* A paused rest reads as held: the clock and the bar step back until it runs again. */
  timerTBar: { opacity: '.5' },
  /* work timer (issue #16): the same bar doing the opposite job — outlined and tinted so a
     glance tells "you are holding this" apart from "you are recovering". */
  timerWorking: { boxShadow: 'inset 0 0 0 var(--hair) var(--acc),0 12px 34px -8px rgba(0,0,0,.55)' },
  timerWorkingT: { color: 'var(--acc-ink)' },
  /* The label is the exercise name, handed in already cased (exerciseNameText): a capitalize here
     would title-case German's own casing too. */
  timerWorkingLbl: { display: 'block' },
  /* A hold's label is the exercise name, so there the clock side takes the room and its two
     buttons keep theirs; the time itself still never shrinks (the label adds no minimum). */
  timerWorkingTclock: {
    flex: '1 1 0',
    minWidth: 'auto',
  },
  timerWorkingActs: { flex: 'none' },
  /* Docked on the workout screen: edge to edge, flush with the bottom, the home indicator's inset
     inside it. */
  noTabbarTimerBody: {
    insetInlineStart: '0',
    insetInlineEnd: '0',
    bottom: '0',
    borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
    padding: '14px 14px calc(10px + var(--sab))',
    boxShadow: 'inset 0 var(--hair) 0 var(--raised-line),0 -10px 30px -14px rgba(0,0,0,.55)',
  },
  noTabbarTimerWorkingBody: { boxShadow: 'inset 0 var(--hair) 0 var(--acc),0 -10px 30px -14px rgba(0,0,0,.55)' },
  timerActsUnder399: { gap: '4px' },
  timerActsAdjUnder399: {
    paddingInline: '6px',
    gap: '1px',
  },
  timerPausePauseSlotUnder399: { paddingInline: '10px' },
  timerActsSkipUnder399: { paddingInline: '10px' },
  noTabbarTimerBodyUnder359: { paddingInline: '10px' },
  timerTUnder359: { fontSize: '1.5625rem' },
  timerActsSkipUnder359: { minWidth: '0' },
  /* Timed holds that run themselves (lib/auto-holds.js): the chain's controls are a second row
     under the clock (RestTimer.jsx AutoRow), three equal buttons a thumb finds mid-plank. Labels
     give way before the buttons do, so a long language on a 320 px phone still gets three targets. */
  timerAuto: {
    flexWrap: 'wrap',
    rowGap: '10px',
  },
  timerAutorow: {
    flex: '1 0 100%',
    display: 'flex',
    gap: '6px',
    minWidth: '0',
  },
  timerAutorowBtn: {
    flex: '1 1 0',
    minWidth: '0',
    minHeight: '44px',
    background: 'var(--surface-2)',
    color: 'var(--label)',
  },
  timerAutorowBtnActive: { background: 'var(--surface-3)' },
  timerAutorowBtnSpan: {
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  timerAutorowNext: { alignItems: 'center' },
  timerNextUp: {
    flex: '1 1 auto',
    minWidth: '0',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  timerNextBtn: { flex: 'none' },
  /* The count-in: a big number in the accent, which pops on each second (still under reduced motion). */
  timerCountin: { boxShadow: 'inset 0 0 0 var(--hair) var(--acc),0 12px 34px -8px rgba(0,0,0,.55)' },
  noTabbarTimerCountinBody: { boxShadow: 'inset 0 var(--hair) 0 var(--acc),0 -10px 30px -14px rgba(0,0,0,.55)' },
  timerCountinTclock: {
    flex: '1 1 0',
    minWidth: '0',
  },
  timerCountinT: {
    fontSize: '2.5rem',
    color: 'var(--acc-ink)',
    animation: 'countpop .35s var(--ease)',
  },
  timerCountinLbl: { display: 'block' },
  timerBarWorking: { opacity: '.5' },
  timerPausedT: { animation: 'none' },
  countpopFrom: { transform: 'scale(1.25)' },
  countpopTo: { transform: 'none' },
  timerAutorowUnder359: { gap: '4px' },
  timerAutorowBtnUnder359: {
    paddingInline: '6px',
    gap: '3px',
  },
  timerCountinTUnder359: { fontSize: '2.125rem' },
})

export const selectors = [
  [806, ['#timer', selectorStyles.timer, true]],
  [
    807,
    [
      '@keyframes slideup',
      [
        ['from', selectorStyles.slideupFrom],
        ['to', selectorStyles.slideupTo],
      ],
    ],
  ],
  [808, ['#timer .bar', selectorStyles.timerBar]],
  [809, ['#timer .bar i', selectorStyles.timerBarI]],
  [810, ['[dir="rtl"] #timer .bar i', selectorStyles.timerBarIRtl]],
  [811, ['#timer .tclock', selectorStyles.timerTclock]],
  [812, ['#timer .t', selectorStyles.timerT]],
  [813, ['#timer.rest .t', selectorStyles.timerRestT]],
  [814, ['#timer.rest .t::after', selectorStyles.timerRestTAfter]],
  [815, ['#timer .lbl', selectorStyles.timerLbl, true]],
  [816, ['#timer .lbl .icn', selectorStyles.timerLblIcn]],
  [817, ['#timer .acts', selectorStyles.timerActs]],
  [818, ['#timer .acts .btn', selectorStyles.timerActsBtn]],
  [819, ['#timer .acts .adj', selectorStyles.timerActsAdj]],
  [820, ['#timer .acts .btn.plain', selectorStyles.timerBtnPlain]],
  [821, ['#timer .acts .btn.plain:active', selectorStyles.timerBtnPlainActive]],
  [822, ['#timer .acts .btn', selectorStyles.timerActsBtn2]],
  [823, ['#timer .acts .skip', selectorStyles.timerActsSkip]],
  [824, ['#timer .acts .skip > span', selectorStyles.timerActsSkipSpan]],
  [825, ['#timer .acts .skip > span > span', selectorStyles.timerActsSkipSpan2]],
  [826, ['#timer .acts .skip .off,#timer .acts .pause-slot', selectorStyles.timerOffPauseSlot]],
  [827, ['#timer .acts .skip', selectorStyles.timerActsSkip2]],
  [828, ['#timer .acts .skip > .skip-probe', selectorStyles.timerSkipSkipProbe]],
  [829, ['#timer .acts .skip > .skip-probe > span', selectorStyles.timerSkipSkipProbeSpan]],
  [830, ['#timer .acts .skip.icon-only', selectorStyles.timerSkipIconOnly]],
  [831, ['#timer.rest.paused .t,#timer.rest.paused .bar', selectorStyles.timerTBar]],
  [832, ['#timer.working', selectorStyles.timerWorking]],
  [833, ['#timer.working .t', selectorStyles.timerWorkingT]],
  [834, ['#timer.working .lbl', selectorStyles.timerWorkingLbl]],
  [835, ['#timer.working .tclock', selectorStyles.timerWorkingTclock]],
  [836, ['#timer.working .acts', selectorStyles.timerWorkingActs]],
  [837, ['body.no-tabbar #timer', selectorStyles.noTabbarTimerBody, true]],
  [838, ['body.no-tabbar #timer.working', selectorStyles.noTabbarTimerWorkingBody]],
  [
    839,
    [
      '@media (max-width:399px)',
      [
        ['#timer .acts', selectorStyles.timerActsUnder399],
        ['#timer .acts .adj', selectorStyles.timerActsAdjUnder399],
        ['#timer .acts .pause,#timer .acts .pause-slot', selectorStyles.timerPausePauseSlotUnder399],
        ['#timer .acts .skip', selectorStyles.timerActsSkipUnder399],
      ],
      true,
    ],
  ],
  [
    840,
    [
      '@media (max-width:359px)',
      [
        ['body.no-tabbar #timer,#timer', selectorStyles.noTabbarTimerBodyUnder359],
        ['#timer .t', selectorStyles.timerTUnder359],
        ['#timer .acts .skip', selectorStyles.timerActsSkipUnder359],
      ],
      true,
    ],
  ],
  [841, ['#timer.auto', selectorStyles.timerAuto]],
  [842, ['#timer .autorow', selectorStyles.timerAutorow]],
  [843, ['#timer .autorow .btn', selectorStyles.timerAutorowBtn]],
  [844, ['#timer .autorow .btn:active', selectorStyles.timerAutorowBtnActive]],
  [845, ['#timer .autorow .btn > span', selectorStyles.timerAutorowBtnSpan]],
  [846, ['#timer .autorow.next', selectorStyles.timerAutorowNext]],
  [847, ['#timer .autorow.next .up', selectorStyles.timerNextUp]],
  [848, ['#timer .autorow.next .btn', selectorStyles.timerNextBtn]],
  [849, ['#timer.countin', selectorStyles.timerCountin]],
  [850, ['body.no-tabbar #timer.countin', selectorStyles.noTabbarTimerCountinBody]],
  [851, ['#timer.countin .tclock', selectorStyles.timerCountinTclock]],
  [852, ['#timer.countin .t', selectorStyles.timerCountinT]],
  [853, ['#timer.countin .lbl', selectorStyles.timerCountinLbl]],
  [
    854,
    [
      '#timer.countin.paused .t,#timer.countin.paused .bar,#timer.working.paused .t,#timer.working.paused .bar',
      selectorStyles.timerBarWorking,
    ],
  ],
  [855, ['#timer.countin.paused .t', selectorStyles.timerPausedT]],
  [
    856,
    [
      '@keyframes countpop',
      [
        ['from', selectorStyles.countpopFrom],
        ['to', selectorStyles.countpopTo],
      ],
    ],
  ],
  [
    857,
    [
      '@media (max-width:359px)',
      [
        ['#timer .autorow', selectorStyles.timerAutorowUnder359],
        ['#timer .autorow .btn', selectorStyles.timerAutorowBtnUnder359],
        ['#timer.countin .t', selectorStyles.timerCountinTUnder359],
      ],
      true,
    ],
  ],
]
