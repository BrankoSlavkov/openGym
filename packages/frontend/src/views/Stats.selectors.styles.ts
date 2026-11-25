import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  scrollClearance: { scrollPaddingTop: 'calc(var(--sat) + var(--conn) + 62px)' },
  /* ------------------------------------------------------------- workout --- */
  /* Workout header. In list mode it is pinned: pulled up over #app's top padding so it sits flush
     with the screen edge from the first pixel, and given the page's own ground plus a light blur so
     the rows scrolling underneath read as underneath. The connection indicator, when there is
     one, sits over its top (--conn) and its content starts below it. */
  /* Stats' sticky index (Stats.jsx StatsIndex, P5): the page ground with the bars' frost, edge to
     edge, held under the status bar; each part keeps its heading clear of it when jumped to. */
  statsIndex: {
    position: 'sticky',
    top: 'calc(var(--sat) + var(--conn))',
    zIndex: '20',
    margin: '-6px calc(-1 * var(--pad)) 10px',
    padding: '6px var(--pad) 8px',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--bg) 94%,transparent)', 'var(--bg)'),
    WebkitBackdropFilter: 'saturate(180%) blur(10px)',
    backdropFilter: 'saturate(180%) blur(10px)',
  },
  statsSect: { marginTop: '26px' },
  whdrStick: {
    position: 'sticky',
    top: '0',
    zIndex: '20',
    margin: 'calc(-1 * (var(--sat) + var(--conn) + 8px)) calc(-1 * var(--pad)) 6px',
    padding: 'calc(var(--sat) + var(--conn) + 8px) var(--pad) 0',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--bg) 94%,transparent)', 'var(--bg)'),
    WebkitBackdropFilter: 'saturate(180%) blur(10px)',
    backdropFilter: 'saturate(180%) blur(10px)',
  },
  whdrStickHdr: { marginBottom: '12px' },
  whdrStickWprog: { marginBottom: '10px' },
  whdrStick2: { background: 'var(--bg)' },
  /* --- stat tiles --- */
  tiles: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    marginBottom: '12px',
  },
  tile: {
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '14px',
  },
  tileL: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '400',
    letterSpacing: '-.004em',
    textTransform: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
  },
  tileLIcn: {
    fontSize: '.875rem',
    color: 'var(--label)',
  },
  tileV: {
    fontSize: '1.625rem',
    fontWeight: '600',
    letterSpacing: '-.026em',
    marginTop: '5px',
    lineHeight: '1.1',
  },
  /* a tile that holds a count beside other counts (import summaries, the finish sheet, admin): the body size, not the headline figure */
  tileVVSm: {
    fontSize: 'var(--fs-body)',
    letterSpacing: 'var(--ls-body)',
  },
  tileTappableActive: { background: 'var(--press-fill)' },
  /* Stats: the card Plan links to clears the sticky banners when it is scrolled to */
  weeklyVolume: { scrollMarginTop: 'calc(var(--sat) + var(--conn) + 96px)' },
  /* ------------------------------------------------------ stats redesign -- */
  /* The headline numbers as one divided card (app screens: KPIs are type, not tiles): three across,
     the lifetime total under them at full width. */
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
    marginBottom: '12px',
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
  },
  /* Two across when the Body module is off (Settings → Modules): no Weight 30d, no empty third. */
  kpisTwo: { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' },
  kpisTile: {
    background: 'none',
    borderRadius: '0',
    padding: '12px 14px',
    minWidth: '0',
    position: 'relative',
  },
  kpisTile2: { borderInlineStart: 'var(--hair) solid var(--sep)' },
  kpisTileWide: {
    gridColumn: '1 / -1',
    borderInlineStart: '0',
    borderTop: 'var(--hair) solid var(--sep)',
  },
  kpisTileL: {
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
    overflowWrap: 'break-word',
  },
  kpisTileV: {
    fontSize: 'var(--fs-title2)',
    marginTop: '2px',
    overflowWrap: 'anywhere',
  },
  /* A card folded to one line (Challenges on Stats): the whole line is the button, 44px or more. */
  cardFold: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    minHeight: '44px',
    margin: '-4px 0',
    padding: '0',
    border: '0',
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
  },
  cardFoldChev: {
    flex: 'none',
    color: 'var(--label-2)',
  },
  /* Exercise progress: what to chart as one inset group, the caption, a day a row. */
  cardExPick: {
    background: 'var(--surface-2)',
    marginBottom: '10px',
  },
  exPickLrowStackValueLrowV: {
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
  },
  exCap: {
    marginTop: '8px',
    lineHeight: 'var(--lh-small)',
  },
  exCapB: { fontWeight: '600' },
  exNote: {
    marginTop: '4px',
    lineHeight: 'var(--lh-small)',
  },
  exDay: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0,1fr) 4.2em',
    alignItems: 'center',
    gap: '10px',
    minHeight: '44px',
    marginInline: '-6px',
    padding: '4px 6px',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color var(--fast) var(--ease)',
  },
  exDay2: { borderTop: 'var(--hair) solid var(--sep)' },
  exDayActive: { background: 'var(--press-fill)' },
  /* effort on a day: a dot as full as the chart's (fuller = less left in the tank) and its number */
  /* Effort: the average leads, the share of hard sets is its sentence */
  effortSub: {
    marginTop: '4px',
    lineHeight: 'var(--lh-small)',
  },
  effortSubB: { fontWeight: '600' },
  effortOff: {
    marginTop: '4px',
    color: 'var(--gold-ink)',
  },
  effortFoot: {
    marginTop: '12px',
    lineHeight: 'var(--lh-small)',
  },
  cardDimH2: {
    textTransform: 'none',
    letterSpacing: '0',
  },
  statsListH: { marginBottom: '10px' },
  statsLinks: { marginBottom: '12px' },
  effortCardSecH4: {
    margin: '16px 0 6px',
    padding: '0',
  },
  /* A phone under 360px: three cells of about 90px; the figure a step smaller so "-1.6 kg" stays on
     one line (it broke as "-1.6 / kg" at 320). */
  kpisTileUnder360: { padding: '10px 11px' },
  kpisTileVUnder360: { fontSize: 'var(--fs-title3)' },
  /* Settings → Sound, a sound of one's own (components/OwnSounds.jsx): the row is two buttons, the
     pick (everything but the bin) and the bin. */
  ownSnd: { paddingBlock: '6px' },
  ownSndPick: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: '1',
    minWidth: '0',
    minHeight: '34px',
    padding: '0',
    border: '0',
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
  },
  ownSndPickActive: { opacity: '.7' },
  ownSndPickFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '2px',
    borderRadius: '8px',
  },
})

export const selectors = [
  [432, [':root:has(.stats-index)', selectorStyles.scrollClearance]],
  [431, ['.stats-index', selectorStyles.statsIndex, true]],
  [433, ['.stats-sect+.stats-sect', selectorStyles.statsSect]],
  [434, ['.whdr.stick', selectorStyles.whdrStick, true]],
  [435, ['.whdr.stick .hdr', selectorStyles.whdrStickHdr]],
  [436, ['.whdr.stick .wprog', selectorStyles.whdrStickWprog]],
  [
    437,
    [
      '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px)))',
      [['.whdr.stick', selectorStyles.whdrStick2]],
      true,
    ],
  ],
  [1071, ['.tiles', selectorStyles.tiles]],
  [1072, ['.tile', selectorStyles.tile]],
  [1073, ['.tile .l', selectorStyles.tileL, true]],
  [1074, ['.tile .l .icn', selectorStyles.tileLIcn]],
  [1075, ['.tile .v', selectorStyles.tileV]],
  [1076, ['.tile .v.v-sm', selectorStyles.tileVVSm]],
  [1077, ['.tile.tappable:active', selectorStyles.tileTappableActive]],
  [1414, ['#weekly-volume', selectorStyles.weeklyVolume]],
  [1582, ['.kpis', selectorStyles.kpis]],
  [1583, ['.kpis.two', selectorStyles.kpisTwo]],
  [1584, ['.kpis .tile', selectorStyles.kpisTile]],
  [1585, ['.kpis .tile+.tile', selectorStyles.kpisTile2]],
  [1586, ['.kpis .tile.wide', selectorStyles.kpisTileWide]],
  [1587, ['.kpis .tile .l', selectorStyles.kpisTileL]],
  [1588, ['.kpis .tile .v', selectorStyles.kpisTileV]],
  [1589, ['.card-fold', selectorStyles.cardFold]],
  [1590, ['.card-fold .chev', selectorStyles.cardFoldChev]],
  [1591, ['.card .ex-pick', selectorStyles.cardExPick]],
  [1592, ['.ex-pick .lrow-stack-value .lrow-v', selectorStyles.exPickLrowStackValueLrowV]],
  [1593, ['.ex-cap', selectorStyles.exCap]],
  [1594, ['.ex-cap b', selectorStyles.exCapB]],
  [1595, ['.ex-note', selectorStyles.exNote]],
  [1596, ['.ex-day', selectorStyles.exDay]],
  [1597, ['.ex-day+.ex-day', selectorStyles.exDay2]],
  [1598, ['.ex-day:active', selectorStyles.exDayActive]],
  [1599, ['.effort-sub', selectorStyles.effortSub]],
  [1600, ['.effort-sub b', selectorStyles.effortSubB]],
  [1601, ['.effort-off', selectorStyles.effortOff]],
  [1602, ['.effort-foot', selectorStyles.effortFoot]],
  [1603, ['.card h2 .dim', selectorStyles.cardDimH2]],
  [1604, ['.stats-list-h', selectorStyles.statsListH]],
  [1605, ['.stats-links', selectorStyles.statsLinks]],
  [1606, ['.effort-card h4.sec', selectorStyles.effortCardSecH4]],
  [
    1607,
    [
      '@media (max-width:360px)',
      [
        ['.kpis .tile', selectorStyles.kpisTileUnder360],
        ['.kpis .tile .v', selectorStyles.kpisTileVUnder360],
      ],
      true,
    ],
  ],
  [1608, ['.own-snd', selectorStyles.ownSnd]],
  [1609, ['.own-snd-pick', selectorStyles.ownSndPick]],
  [1610, ['.own-snd-pick:active', selectorStyles.ownSndPickActive]],
  [1611, ['.own-snd-pick:focus-visible', selectorStyles.ownSndPickFocusVisible]],
]
