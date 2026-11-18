import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ------------------------------------------------- 1.4.5 insight cards -- */
  /* Weekly sets per muscle (components/WeeklySets.tsx), strength levels (StrengthLevel.jsx) and the
     week/month recap (Recap.jsx). Folded in from insights.css in the 1.4.5 features pass, on the
     shared tokens: text roles, the status inks, rows that divide with the list's hairline rule
     (between rows only, never above the first), 44px rows for what is tapped. */
  /* Stats redesign: the one bar system (components/StatBars.tsx). Every list of amounts on Stats is a
     .sbar-row: the name, a track with the fill, an optional target band and an optional plan tick,
     and the value with tabular figures at the end. Fill colours by tone: grey for what supports the
     screen and for room left under a range, the green ink in range, the orange ink past it (the
     1.4.5 features pass's inks, 4.5:1 in both themes); never a colour without the figure beside it.
     Rows divide with the list's hairline, between rows only. */
  sbarRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) 30% minmax(6.5em,max-content)',
    alignItems: 'center',
    columnGap: '10px',
    minHeight: '36px',
    padding: '5px 0',
  },
  sbarRow2: { borderTop: 'var(--hair) solid var(--sep)' },
  sbarRowTap: {
    minHeight: '44px',
    marginInline: '-6px',
    paddingInline: '6px',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color var(--fast) var(--ease)',
  },
  sbarRowTapActive: { background: 'var(--press-fill)' },
  sbarN: {
    minWidth: '0',
    fontSize: 'var(--fs-subhead)',
    lineHeight: 'var(--lh-small)',
    overflowWrap: 'break-word',
  },
  sbarRowOnSbarN: { fontWeight: '600' },
  sbarF: {
    position: 'absolute',
    insetBlock: '0',
    insetInlineStart: '0',
    borderRadius: '4px',
    background: 'var(--label-2)',
  },
  sbarBand: {
    position: 'absolute',
    insetBlock: '0',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green-ink) 22%,transparent)', 'rgba(48,209,88,.22)'),
  },
  sbarBandLight: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green-ink) 18%,transparent)', 'rgba(26,127,55,.18)'),
  },
  sbarRowSbarBandSbarF: {
    insetBlock: '2px',
    borderRadius: '3px',
  },
  sbarRowAccSbarF: { background: 'var(--acc)' },
  sbarRowInSbarF: { background: 'var(--green-ink)' },
  sbarRowAboveSbarF: { background: 'var(--orange-ink)' },
  sbarV: {
    fontSize: 'var(--fs-subhead)',
    lineHeight: 'var(--lh-small)',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    whiteSpace: 'nowrap',
    color: 'var(--label)',
  },
  sbarVB: { fontWeight: '600' },
  /* a two-line row: the name with a small tag, then a footnote line (Strength's exercises) */
  sbar2lSbarN: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1px',
  },
  sbarL1SpanFirstChild: {
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sbarListSbarFindSlevelRow: { marginTop: '6px' },
  /* A phone narrower than about 400px has no room for name, bar and figure on one line: the name and
     the figure share the first line and the bar runs the full width under them, so no name is ever
     broken inside a word ("Should / ers") and every bar still starts on the same edge. */
  sbarRowUnder400: {
    gridTemplateColumns: 'minmax(0,1fr) auto',
    gridTemplateAreas: '"n v" "t t"',
    rowGap: '5px',
    padding: '7px 0',
  },
  sbarNUnder400: { gridArea: 'n' },
  sbarVUnder400: { gridArea: 'v' },
  /* One legend style: the swatch is the mark it explains, scaled down. */
  slegend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 14px',
    margin: '8px 0 0',
    padding: '0',
    listStyle: 'none',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
  },
  slegendLi: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: '0',
  },
  slegendMutedLi: { color: 'var(--label-dim)' },
  slegendM: {
    flex: 'none',
    width: '10px',
    height: '10px',
    borderRadius: '3px',
    background: 'var(--m,var(--label-2))',
  },
  slegendMBand: {
    width: '14px',
    height: '8px',
    borderRadius: '2px',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green-ink) 22%,transparent)', 'rgba(48,209,88,.22)'),
  },
  slegendMBandLight: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green-ink) 18%,transparent)', 'rgba(26,127,55,.18)'),
  },
  slegendMTick: {
    width: '2px',
    height: '12px',
    borderRadius: '1px',
    background: 'var(--label)',
  },
  slegendMDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  slegendV: {
    color: 'var(--label)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  /* a share of a whole: one bar, 2px seams, its legend as a two-column key with the figures */
  sstackBarSpan: { minWidth: '2px' },
  sstackLegendSlegendV: { marginInlineStart: 'auto' },
  /* The Muscles card: one line of controls, the week or the period's note, the map, the bars, the key. */
  musCtlSeg: {
    flex: '1 1 150px',
    margin: '0',
    minWidth: '0',
  },
  musCtlSegSpan: { whiteSpace: 'nowrap' },
  musCtlMenuBtn: {
    flex: 'none',
    marginInlineStart: 'auto',
  },
  musWeekSmall: { fontWeight: '600' },
  musCap: {
    margin: '2px 0 8px',
    minHeight: '28px',
  },
  musHardOn: { color: 'var(--gold-ink)' },
  musKeySlegend: { margin: '0' },
  musMissSpanFirstChild: {
    flex: '1',
    minWidth: '0',
  },
  musMissChev: { flex: 'none' },
  musMissMchips: { margin: '2px 0 4px' },
  /* the map a size smaller here than on its own: the bars under it carry the figures */
  musclesCardBmV: { maxHeight: 'min(30vh,200px)' },
  /* the Home line under the streak: a row in the card, 44px, filling on a press */
  wsetsHome: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    minHeight: '44px',
    marginTop: '8px',
    padding: '6px 0',
    border: '0',
    borderTop: 'var(--hair) solid var(--sep)',
    background: 'none',
    color: 'var(--label-2)',
    font: 'inherit',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    textAlign: 'start',
    cursor: 'pointer',
    transition: 'background var(--fast)',
  },
  wsetsHomeActive: { background: 'var(--press-fill)' },
  /* Motivation off (Settings → Modules): the line is a card of its own, no streak above to divide from. */
  wsetsSolo: { paddingBlock: '6px' },
  wsetsSoloWsetsHome: {
    marginTop: '0',
    borderTop: '0',
  },
  wsetsHomeIcnFirstChild: {
    color: 'var(--green-ink)',
    flex: 'none',
  },
  wsetsHomeSpan: {
    flex: '1',
    minWidth: '0',
  },
  /* the ranges sheet: the name, then low and high; the steppers go under the name when the two
     do not fit beside it (a 320px phone, a long name, a large text size) */
  wsetsEdit: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px 8px',
    padding: '8px 0',
  },
  wsetsEdit2: { borderTop: 'var(--hair) solid var(--sep)' },
  wsetsEditRStp: {
    flex: 'none',
    width: '108px',
  },
  /* Strength level: five steps, the reached ones in the accent's ink (a bar that carries meaning
     keeps 3:1, as the streak's do). */
  slevelBarSpan: {
    height: '6px',
    borderRadius: '3px',
    background: 'var(--surface-2)',
  },
  slevelBarOnSpan: { background: 'var(--acc-ink)' },
  /* the Stats card: one line a lift (stats redesign): the lift, then its level and ratio at the end
     of the line; on a narrow phone or a long name the level wraps under it, never cut. */
  slevelRow: {
    display: 'flex',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: '2px 12px',
    padding: '9px 0',
  },
  slevelRow2: { borderTop: 'var(--hair) solid var(--sep)' },
  slevelMetaB: {
    color: 'var(--label)',
    fontWeight: '600',
  },
  slevelSrc: { marginTop: '8px' },
  slevelAbout: {
    padding: '0',
    border: '0',
    background: 'none',
    color: 'var(--acc-ink)',
    font: 'inherit',
    cursor: 'pointer',
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
  },
  /* About you: a field's label over it, the "not set" hint on one line with its icon */
  aboutHint: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    marginTop: '6px',
  },
  aboutHintIcn: { flex: 'none' },
  stpUnsetNum: { color: 'var(--label-3)' },
  /* Your week / Your month: four tiles in the sheet. The figure is a display size in a fixed box. */
  recapMost: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    margin: '4px 0 16px',
  },
  recapMostIcn: { flex: 'none' },
  /* Home's week countdown under the strip (#753) */
  wkleft: {
    margin: '6px 0 2px',
    textAlign: 'center',
  },
  wkleftDone: { color: 'var(--green-ink)' },
})

export const selectors = [
  [1518, ['.sbar-row', selectorStyles.sbarRow]],
  [1519, ['.sbar-row+.sbar-row', selectorStyles.sbarRow2]],
  [1520, ['.sbar-row.tap', selectorStyles.sbarRowTap]],
  [1521, ['.sbar-row.tap:active', selectorStyles.sbarRowTapActive]],
  [1522, ['.sbar-n', selectorStyles.sbarN]],
  [1523, ['.sbar-row.on .sbar-n', selectorStyles.sbarRowOnSbarN]],
  [1524, ['.sbar-f', selectorStyles.sbarF]],
  [1525, ['.sbar-band', selectorStyles.sbarBand]],
  [1526, [':root[data-theme="light"] .sbar-band', selectorStyles.sbarBandLight]],
  [1527, ['.sbar-row:has(.sbar-band) .sbar-f', selectorStyles.sbarRowSbarBandSbarF]],
  [1528, ['.sbar-row.acc .sbar-f', selectorStyles.sbarRowAccSbarF]],
  [1529, ['.sbar-row.in .sbar-f', selectorStyles.sbarRowInSbarF]],
  [1530, ['.sbar-row.above .sbar-f', selectorStyles.sbarRowAboveSbarF]],
  [1531, ['.sbar-v', selectorStyles.sbarV]],
  [1532, ['.sbar-v b', selectorStyles.sbarVB]],
  [1533, ['.sbar-2l .sbar-n', selectorStyles.sbar2lSbarN]],
  [1534, ['.sbar-l1>span:first-child', selectorStyles.sbarL1SpanFirstChild]],
  [1535, ['.sbar-list+.btn,.sbar-find+.btn,.slevel-row+.btn', selectorStyles.sbarListSbarFindSlevelRow]],
  [
    1536,
    [
      '@media (max-width:400px)',
      [
        ['.sbar-row', selectorStyles.sbarRowUnder400],
        ['.sbar-n', selectorStyles.sbarNUnder400],
        ['.sbar-v', selectorStyles.sbarVUnder400],
      ],
      true,
    ],
  ],
  [1537, ['.slegend', selectorStyles.slegend]],
  [1538, ['.slegend li', selectorStyles.slegendLi]],
  [1539, ['.slegend li.muted', selectorStyles.slegendMutedLi]],
  [1540, ['.slegend-m', selectorStyles.slegendM]],
  [1541, ['.slegend-m.band', selectorStyles.slegendMBand]],
  [1542, [':root[data-theme="light"] .slegend-m.band', selectorStyles.slegendMBandLight]],
  [1543, ['.slegend-m.tick', selectorStyles.slegendMTick]],
  [1544, ['.slegend-m.dot', selectorStyles.slegendMDot]],
  [1545, ['.slegend-v', selectorStyles.slegendV]],
  [1546, ['.sstack-bar>span', selectorStyles.sstackBarSpan]],
  [1547, ['.sstack-legend .slegend-v', selectorStyles.sstackLegendSlegendV]],
  [1548, ['.mus-ctl>.seg', selectorStyles.musCtlSeg]],
  [1549, ['.mus-ctl>.seg button span', selectorStyles.musCtlSegSpan]],
  [1550, ['.mus-ctl>.menu-btn', selectorStyles.musCtlMenuBtn]],
  [1551, ['.mus-week .small', selectorStyles.musWeekSmall]],
  [1552, ['.mus-cap', selectorStyles.musCap]],
  [1553, ['.mus-hard.on', selectorStyles.musHardOn]],
  [1554, ['.mus-key .slegend', selectorStyles.musKeySlegend]],
  [1555, ['.mus-miss>span:first-child', selectorStyles.musMissSpanFirstChild]],
  [1556, ['.mus-miss .chev', selectorStyles.musMissChev]],
  [1557, ['.mus-miss+.mchips', selectorStyles.musMissMchips]],
  [1558, ['.muscles-card .bm-v', selectorStyles.musclesCardBmV]],
  [1559, ['.wsets-home', selectorStyles.wsetsHome, true]],
  [1560, ['.wsets-home:active', selectorStyles.wsetsHomeActive]],
  [1561, ['.wsets-solo', selectorStyles.wsetsSolo]],
  [1562, ['.wsets-solo .wsets-home', selectorStyles.wsetsSoloWsetsHome]],
  [1563, ['.wsets-home .icn:first-child', selectorStyles.wsetsHomeIcnFirstChild]],
  [1564, ['.wsets-home span', selectorStyles.wsetsHomeSpan]],
  [1565, ['.wsets-edit', selectorStyles.wsetsEdit]],
  [1566, ['.wsets-edit+.wsets-edit', selectorStyles.wsetsEdit2]],
  [1567, ['.wsets-edit-r .stp', selectorStyles.wsetsEditRStp]],
  [1568, ['.slevel-bar span', selectorStyles.slevelBarSpan]],
  [1569, ['.slevel-bar span.on', selectorStyles.slevelBarOnSpan]],
  [1570, ['.slevel-row', selectorStyles.slevelRow]],
  [1571, ['.slevel-row+.slevel-row', selectorStyles.slevelRow2]],
  [1572, ['.slevel-meta b', selectorStyles.slevelMetaB]],
  [1573, ['.slevel-src', selectorStyles.slevelSrc]],
  [1574, ['.slevel-about', selectorStyles.slevelAbout]],
  [1575, ['.about-hint', selectorStyles.aboutHint]],
  [1576, ['.about-hint .icn', selectorStyles.aboutHintIcn]],
  [1577, ['.stp.unset .num', selectorStyles.stpUnsetNum]],
  [1578, ['.recap-most', selectorStyles.recapMost]],
  [1579, ['.recap-most .icn', selectorStyles.recapMostIcn]],
  [1580, ['.wkleft', selectorStyles.wkleft]],
  [1581, ['.wkleft.done', selectorStyles.wkleftDone]],
]
