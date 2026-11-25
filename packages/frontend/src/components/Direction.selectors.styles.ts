import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ----------------------------------------------------------- RTL (Arabic) -- */
  /* Directional icons flip: back chevrons point right, trailing chevrons point left. */
  rtl: { transform: 'scaleX(-1)' },
  /* Segmented control: flex order reverses, so the sliding indicator moves the other way. */
  segSelRtl: { transform: 'translateX(calc(-100% * var(--i)))' },
  /* Numbers and dates inside Arabic text still read left-to-right. */
  numInputRtl: { direction: 'ltr' },
  /* Superset edge stripe points at the inline start (the right, in RTL). */
  itemInSsWdSsRtl: { boxShadow: 'inset -3px 0 0 var(--acc)' },
  /* Slider: the thumb is offset from inline-start, which is the right edge in RTL, so the
     half-width centering shift points the other way. */
  sldKnobRtl: { transform: 'translateX(50%)' },
  sldDraggingSldKnobRtl: { transform: 'translateX(50%) scale(1.14)' },
  /* Switch: the knob rests at inline-start (the right, in RTL), so "on" travels the other
     way — the physical +20px would push it out of the track. */
  swOnKnobRtl: { transform: 'translateX(-20px)' },
  swOnKnobActiveRtl: { transform: 'translateX(-16px)' },
  /* Chronological grids keep their left-to-right order: heatmap weeks and calendar
     weekdays would otherwise mirror. */
  hmWrapCalGridRtl: { direction: 'ltr' },
  /* A line chart is drawn left to right (time runs that way, the y axis sits on the left). Its SVG
     text anchors would flip with the page: the tick labels slid into the plot and the "↑ Harder"
     hint went off the left edge (full QA 146, Persian). */
  chartISvgRtl: { direction: 'ltr' },
  /* Tight tracking is tuned for Latin; Arabic is a connected script and gets none. */
  rtl2: { letterSpacing: '0' },
  exfixLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    margin: '14px 0 4px',
    color: 'var(--label-3)',
    textDecoration: 'none',
  },
  listSimilarLabel: {
    margin: '16px 2px 6px',
    gridColumn: '1/-1',
  },
  /* The edge swipe back (lib/edge-swipe-back.js): the page follows the finger, the one it goes
     back to slides in underneath with a shade over it. The sliding page's own ground reaches the
     screen's edges (--eb-*: how far #app's padding and margins leave it short of them). */
  edgeBackShade: {
    position: 'fixed',
    inset: '0',
    background: '#000',
    opacity: '.35',
    pointerEvents: 'none',
    zIndex: '1',
  },
  edgeBackPage: {
    position: 'relative',
    zIndex: '2',
    willChange: 'transform',
  },
  edgeBackPageBefore: {
    content: "''",
    position: 'absolute',
    zIndex: '-1',
    pointerEvents: 'none',
    background: 'var(--bg)',
    top: 'calc(-1 * var(--eb-t,0px))',
    bottom: 'calc(-1 * var(--eb-b,0px))',
    left: 'calc(-1 * var(--eb-l,0px))',
    right: 'calc(-1 * var(--eb-r,0px))',
    boxShadow: '0 0 28px rgba(0,0,0,.28)',
  },
  youtubeVideo: {
    width: '100%',
    minWidth: '0',
    margin: '8px 0',
  },
  youtubeVideoIframe: {
    display: 'block',
    width: '100%',
    minHeight: '200px',
    aspectRatio: '16/9',
    border: '0',
    borderRadius: '12px',
    background: '#000',
  },
  youtubeActionsBtn: { minHeight: '44px' },
  /* Your year in openGym: Home's December card (components/WrappedEntry.jsx). The stories' own
     styles load with them (components/Wrapped.css). */
  wrHome: {
    position: 'relative',
    overflow: 'hidden',
    background: stylex.firstThatWorks(
      'linear-gradient(135deg,color-mix(in srgb,var(--acc) 24%,var(--surface)),var(--surface) 72%)',
      'var(--surface)',
    ),
  },
  wrHomeBtn: { marginTop: '12px' },
  stpValStpWord: {
    fontWeight: '600',
    minWidth: '2.5em',
    textAlign: 'center',
    display: 'inline-block',
  },
})

export const selectors = [
  [1496, ['[dir="rtl"] [data-icon="chevronLeft"],\n[dir="rtl"] [data-icon="chevronRight"]', selectorStyles.rtl, true]],
  [1497, ['[dir="rtl"] .seg-sel', selectorStyles.segSelRtl]],
  [1498, ['[dir="rtl"] .num,[dir="rtl"] input[type="number"]', selectorStyles.numInputRtl]],
  [1499, ['[dir="rtl"] .item.in-ss,[dir="rtl"] .wd-ss', selectorStyles.itemInSsWdSsRtl]],
  [1500, ['[dir="rtl"] .sld-knob', selectorStyles.sldKnobRtl]],
  [1501, ['[dir="rtl"] .sld.dragging .sld-knob', selectorStyles.sldDraggingSldKnobRtl]],
  [1502, ['[dir="rtl"] .sw.on .knob', selectorStyles.swOnKnobRtl]],
  [1503, ['[dir="rtl"] .sw.on:active .knob', selectorStyles.swOnKnobActiveRtl]],
  [1504, ['[dir="rtl"] .hm-wrap,[dir="rtl"] .cal-grid', selectorStyles.hmWrapCalGridRtl]],
  [1505, ['[dir="rtl"] .chart-i svg', selectorStyles.chartISvgRtl]],
  [1506, ['[dir="rtl"] *', selectorStyles.rtl2]],
  [1507, ['.exfix-link', selectorStyles.exfixLink]],
  [1508, ['.list .similar-label', selectorStyles.listSimilarLabel]],
  [1509, ['.edge-back-shade', selectorStyles.edgeBackShade]],
  [1510, ['.edge-back-page', selectorStyles.edgeBackPage]],
  [1511, ['.edge-back-page::before', selectorStyles.edgeBackPageBefore, true]],
  [1512, ['.youtube-video', selectorStyles.youtubeVideo]],
  [1513, ['.youtube-video iframe', selectorStyles.youtubeVideoIframe]],
  [1514, ['.youtube-actions .btn', selectorStyles.youtubeActionsBtn]],
  [1515, ['.wr-home', selectorStyles.wrHome]],
  [1516, ['.wr-home>.btn', selectorStyles.wrHomeBtn]],
  [1517, ['.stp .val .stp-word', selectorStyles.stpValStpWord]],
]
