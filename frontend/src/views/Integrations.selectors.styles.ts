import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ------------------------------------------------- Integrations (v1.4.4) -- */
  /* A card is a settings row: the icon and words are one button (the detail sheet), the action a
     second one at the end, so the row holds no button inside a button. Flat like every settings
     page: no shadow, the section's own surface.
     Integrations pass (REVIEW.md, "## Integrations pass"): text roles instead of px (P1), the row's
     press on --press-fill (P13), pills and the problem line in the status inks with a plain colour
     before every color-mix, the sheets' actions as grouped rows with Disconnect last and red (P4/P6). */
  intgIntro: {
    margin: '-2px 4px 14px',
    padding: '0',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
  },
  /* Settings → Modules (views/Modules.jsx): the same quiet line on top as Integrations. A module row's
     description may take two lines and wraps rather than ellipsing; the switch stays centred on it. */
  modulesIntro: {
    margin: '-2px 4px 14px',
    padding: '0',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    color: 'var(--label-2)',
    textWrap: 'pretty',
  },
  moduleRowLrowS: { textWrap: 'pretty' },
  moduleRowSw: {
    flex: 'none',
    alignSelf: 'center',
  },
  lrowIntgCard: {
    padding: '0',
    gap: '0',
  },
  intgOpen: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: '1',
    minWidth: '0',
    padding: '11px 14px',
    textAlign: 'start',
    color: 'inherit',
    background: 'none',
    borderRadius: '0',
    transition: 'background-color var(--fast) var(--ease)',
  },
  intgOpenActive: { background: 'var(--press-fill)' },
  intgOpenLrowM: { minWidth: '0' },
  intgAct: {
    flex: 'none',
    marginInlineEnd: '12px',
    minHeight: '32px',
  },
  /* A pill sits beside a value (app-screen rule): sentence case, a pale tint, its words in the ink of
     the same hue. The bare system green and orange were 2:1 as text in the light theme. */
  intgPill: {
    display: 'inline-flex',
    alignSelf: 'flex-start',
    marginTop: '5px',
    padding: '2px 8px',
    borderRadius: '99px',
    fontSize: 'var(--fs-caption)',
    fontWeight: '600',
    lineHeight: '1.35',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
    whiteSpace: 'nowrap',
  },
  intgPillConnected: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green) 16%,transparent)', 'rgba(48,209,88,.16)'),
    color: 'var(--green-ink)',
  },
  intgPillAttention: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--orange) 18%,transparent)', 'rgba(255,159,10,.18)'),
    color: 'var(--orange-ink)',
  },
  lrowSIntgPill: {
    marginInlineStart: '6px',
    marginTop: '0',
    verticalAlign: '1px',
  },
  intgChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    padding: '12px 14px',
  },
  btnIntgChip: {
    background: 'var(--surface-2)',
    color: 'var(--label)',
    fontWeight: '500',
    minHeight: '32px',
  },
  btnIntgChipIcn: {
    fontSize: '.875rem',
    color: 'var(--label-2)',
  },
  /* The sheets: one header (glyph, name, the state on the same line), a lead in the secondary grey,
     then the content, then the actions. */
  intgHead: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px 10px',
    marginBottom: '10px',
  },
  intgHeadIntgPill: {
    marginTop: '0',
    alignSelf: 'center',
  },
  intgHeadIntgH: {
    marginBottom: '0',
    minWidth: '0',
  },
  intgH: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  intgHSpan: {
    minWidth: '0',
    overflowWrap: 'anywhere',
  },
  intgHIcn: {
    flex: 'none',
    color: 'var(--acc-ink)',
  },
  intgLead: {
    margin: '0 0 14px',
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.45',
    color: 'var(--label-2)',
    textWrap: 'pretty',
  },
  intgLine: {
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.35',
  },
  intgUrl: {
    fontFamily: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    overflowWrap: 'anywhere',
  },
  intgSecret: {
    fontFamily: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
    fontSize: 'var(--fs-subhead)',
    padding: '12px 14px',
    marginBottom: '14px',
    background: 'var(--surface)',
    borderRadius: 'var(--r-sm)',
    overflowWrap: 'anywhere',
    userSelect: 'all',
    WebkitUserSelect: 'all',
  },
  intgBtns: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  intgNote: {
    textAlign: 'center',
    lineHeight: '1.4',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-dim)',
    margin: '4px 0 0',
  },
  /* What a card does: lines to read, a check in the green ink before each, no tile. */
  intgDoesLi: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
    paddingBlock: '8px',
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.35',
  },
  intgDoesLi2: { borderTop: 'var(--hair) solid var(--sep)' },
  intgDoesIcn: {
    flex: 'none',
    fontSize: 'var(--fs-body)',
    marginTop: '1px',
    color: 'var(--green-ink)',
    '--icon-stroke': '2.2',
  },
  /* The sheets' quiet actions: one grouped list, glyphs in the accent ink (as the routine editor's,
     P4). The destructive one comes last, apart, red. */
  intgActs: { marginBottom: '22px' },
  intgActsLrowBefore: { insetInlineStart: '46px' },
  intgEnd: { marginTop: '22px' },
  intgActI: {
    flex: 'none',
    fontSize: 'var(--fs-title3)',
    color: 'var(--acc-ink)',
  },
  intgEndIntgActI: { color: 'var(--red)' },
  intgHookLrowM: { minWidth: '0' },
  /* the URL and the state: side by side when they fit, the pill flush under the URL when not */
  intgHookLrowS: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 8px',
  },
  intgHookLrowSIntgPill: { margin: '0' },
  intgLogLrowT: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  intgLogI: {
    flex: 'none',
    fontSize: 'var(--fs-body)',
  },
  intgLogOkIntgLogI: { color: 'var(--green-ink)' },
  intgLogBadIntgLogI: { color: 'var(--orange-ink)' },
  intgLogLrowS: { paddingInlineStart: '25px' },
  intgFactsLrowT: {
    fontWeight: '600',
    fontSize: 'var(--fs-subhead)',
  },
  /* The add form: a label you can see over each field, the problem right under the URL. */
  intgField: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginBottom: '14px',
  },
  intgLabel: {
    fontSize: 'var(--fs-footnote)',
    fontWeight: '500',
    color: 'var(--label-2)',
    paddingInline: '4px',
  },
  intgProblem: {
    color: 'var(--red-ink)',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 'var(--lh-small)',
    paddingInline: '4px',
  },
  intgFieldField: { boxShadow: 'inset 0 0 0 1.5px var(--red-ink)' },
  intgOpenUnder360: {
    gap: '10px',
    paddingInline: '12px',
  },
  intgActUnder360: {
    marginInlineEnd: '10px',
    paddingInline: '8px',
  },
})

export const selectors = [
  [1446, ['.intg-intro', selectorStyles.intgIntro]],
  [1447, ['.modules-intro', selectorStyles.modulesIntro]],
  [1448, ['.module-row .lrow-s', selectorStyles.moduleRowLrowS]],
  [1449, ['.module-row .sw', selectorStyles.moduleRowSw]],
  [1450, ['.lrow.intg-card', selectorStyles.lrowIntgCard]],
  [1451, ['.intg-open', selectorStyles.intgOpen, true]],
  [1452, ['.intg-open:active', selectorStyles.intgOpenActive]],
  [1453, ['.intg-open .lrow-m', selectorStyles.intgOpenLrowM]],
  [1454, ['.intg-act', selectorStyles.intgAct]],
  [1455, ['.intg-pill', selectorStyles.intgPill, true]],
  [1456, ['.intg-pill.connected', selectorStyles.intgPillConnected]],
  [1457, ['.intg-pill.attention', selectorStyles.intgPillAttention]],
  [1458, ['.lrow-s .intg-pill', selectorStyles.lrowSIntgPill]],
  [1459, ['.intg-chips', selectorStyles.intgChips]],
  [1460, ['.btn.intg-chip', selectorStyles.btnIntgChip]],
  [1461, ['.btn.intg-chip .icn', selectorStyles.btnIntgChipIcn]],
  [1462, ['.intg-head', selectorStyles.intgHead]],
  [1463, ['.intg-head .intg-pill', selectorStyles.intgHeadIntgPill]],
  [1464, ['.intg-head .intg-h', selectorStyles.intgHeadIntgH]],
  [1465, ['.intg-h', selectorStyles.intgH]],
  [1466, ['.intg-h>span', selectorStyles.intgHSpan]],
  [1467, ['.intg-h .icn', selectorStyles.intgHIcn]],
  [1468, ['.intg-lead', selectorStyles.intgLead]],
  [1469, ['.intg-line', selectorStyles.intgLine]],
  [1470, ['.intg-url', selectorStyles.intgUrl]],
  [1471, ['.intg-secret', selectorStyles.intgSecret, true]],
  [1472, ['.intg-btns', selectorStyles.intgBtns]],
  [1473, ['.intg-note', selectorStyles.intgNote]],
  [1474, ['.intg-does li', selectorStyles.intgDoesLi]],
  [1475, ['.intg-does li+li', selectorStyles.intgDoesLi2]],
  [1476, ['.intg-does .icn', selectorStyles.intgDoesIcn]],
  [1477, ['.intg-acts', selectorStyles.intgActs]],
  [1478, ['.intg-acts .lrow+.lrow::before', selectorStyles.intgActsLrowBefore]],
  [1479, ['.intg-end', selectorStyles.intgEnd]],
  [1480, ['.intg-act-i', selectorStyles.intgActI]],
  [1481, ['.intg-end .intg-act-i', selectorStyles.intgEndIntgActI]],
  [1482, ['.intg-hook .lrow-m', selectorStyles.intgHookLrowM]],
  [1483, ['.intg-hook .lrow-s', selectorStyles.intgHookLrowS]],
  [1484, ['.intg-hook .lrow-s .intg-pill', selectorStyles.intgHookLrowSIntgPill]],
  [1485, ['.intg-log .lrow-t', selectorStyles.intgLogLrowT]],
  [1486, ['.intg-log-i', selectorStyles.intgLogI]],
  [1487, ['.intg-log .ok .intg-log-i', selectorStyles.intgLogOkIntgLogI]],
  [1488, ['.intg-log .bad .intg-log-i', selectorStyles.intgLogBadIntgLogI]],
  [1489, ['.intg-log .lrow-s', selectorStyles.intgLogLrowS]],
  [1490, ['.intg-facts .lrow-t', selectorStyles.intgFactsLrowT]],
  [1491, ['.intg-field', selectorStyles.intgField]],
  [1492, ['.intg-label', selectorStyles.intgLabel]],
  [1493, ['.intg-problem', selectorStyles.intgProblem]],
  [1494, ['.intg-field .field[aria-invalid="true"]', selectorStyles.intgFieldField]],
  [
    1495,
    [
      '@media (max-width:360px)',
      [
        ['.intg-open', selectorStyles.intgOpenUnder360],
        ['.intg-act', selectorStyles.intgActUnder360],
      ],
    ],
  ],
]
