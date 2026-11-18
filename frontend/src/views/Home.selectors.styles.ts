import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- home: today's session row --- */
  todayRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    marginTop: '12px',
    padding: '12px 14px',
    borderRadius: 'var(--r)',
    background: 'var(--surface-2)',
    transition: 'background var(--fast)',
    width: '100%',
    textAlign: 'start',
    cursor: 'pointer',
  },
  todayRowActive: { background: 'var(--surface-3)' },
  /* The small line over a card's or row's title ("Today", "Recovery", "Running now") in
     sentence case and the readable grey, one rule for all of them. The rest-day line under the title is a subtitle, not a second title. */
  lbl2: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    letterSpacing: 'var(--ls-small)',
  },
  todayRowSs: {
    fontSize: 'var(--fs-footnote)',
    lineHeight: '1.3',
    color: 'var(--label-2)',
    marginTop: '2px',
  },
  todayRowTtl: {
    fontWeight: '500',
    fontSize: 'var(--fs-body)',
    lineHeight: '1.25',
    letterSpacing: '-.012em',
    marginTop: '2px',
    display: '-webkit-box',
    WebkitLineClamp: '2',
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  /* Below 360px the mini body map and the Start tag leave the name about 120px, so "Push Day"
     already wrapped in ru. The map is a nice-to-have there; the name is what the row is for. */
  todayRowBmMiniWrapUnder359: { display: 'none' },
  /* Only where a pointer really hovers — on a phone :hover sticks to the row after the tap.
     Lighter than :active, which goes all the way to --surface-3, so the two stay distinct. */
  todayRowHover: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--surface-2),var(--surface-3) 60%)', 'var(--surface-3)'),
  },
  todayRowHoverLight: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--surface-2),var(--surface-3) 85%)', 'var(--surface-3)'),
  },
  bwAvgM: {
    flex: 'none',
    width: '14px',
    height: '3px',
    borderRadius: '2px',
    background: 'var(--bw-avg)',
  },
})

export const selectors = [
  [1382, ['.today-row', selectorStyles.todayRow, true]],
  [1383, ['.today-row:active', selectorStyles.todayRowActive]],
  [1384, ['.lbl2', selectorStyles.lbl2]],
  [1385, ['.today-row .ss', selectorStyles.todayRowSs]],
  [1386, ['.today-row .ttl', selectorStyles.todayRowTtl, true]],
  [1387, ['@media (max-width:359px)', [['.today-row .bm-mini-wrap', selectorStyles.todayRowBmMiniWrapUnder359]], true]],
  [
    1388,
    [
      '@media (hover:hover)',
      [
        ['.today-row:hover', selectorStyles.todayRowHover],
        [':root[data-theme="light"] .today-row:hover', selectorStyles.todayRowHoverLight],
      ],
      true,
    ],
  ],
  [1983, ['.bw-avg-m', selectorStyles.bwAvgM]],
]
