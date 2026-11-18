import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* ----------------------------------------------------------------- card -- */
  card: {
    background: 'var(--surface)',
    borderRadius: 'var(--r-card)',
    padding: '16px',
    marginBottom: '12px',
  },
  cardBig: {
    fontSize: '1.875rem',
    fontWeight: '600',
    letterSpacing: '-.026em',
    lineHeight: '1.1',
  },
  /* A card that opens another view scales under a press. */
  cardTappable: { transition: 'transform var(--fast) var(--ease)' },
  cardTappableActive: { transform: 'scale(var(--press-scale-card))' },
  /* Card dismiss pass (1.4.4): one pattern for a card or a row that opens something AND holds a
     control of its own (the recap's ×, the streak's weekly-sets line, Add to my plan, the quick add,
     Plan, a past workout's picture). The card is not a button. Its primary is a real <button>
     (.tap-main: CardHead's text, or a row's name) whose ::after stretches over the whole card, and the
     other controls are siblings layered above that cover. So:
     - a tap on or near the × lands on the × and nothing else, with no stopPropagation anywhere;
     - the card's press (the scale, or a row's fill) answers the primary only, never the ×;
     - a screen reader meets two plain buttons, one name each, never a button inside a button.
     (UUX touch-target-size / press-feedback / Semantic native controls; APPLE §10 hit padding;
     EMIL press feedback; WIG no nested interactive elements.) */
  tapHost: {
    position: 'relative',
    isolation: 'isolate',
  },
  tapMain: {
    padding: '0',
    margin: '0',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
  },
  tapMainAfter: {
    content: "''",
    position: 'absolute',
    inset: '0',
    zIndex: '1',
    borderRadius: 'var(--r-card)',
  },
  tapMainFocusVisible: { outline: 'none' },
  tapMainFocusVisibleAfter: {
    outline: '2.5px solid var(--acc-ink)',
    outlineOffset: '2px',
  },
  /* every other control in the card sits above the cover; position only where nothing set one */
  tapHostTapMainTextarea: { zIndex: '2' },
  tapHostTapMainA: { position: 'relative' },
  /* the routine editor's grip picks the row up with a mouse, so it stays reachable above the cover */
  tapHost2: {
    position: 'relative',
    zIndex: '2',
  },
  cardTapHost: { transition: 'transform var(--fast) var(--ease)' },
  cardTapHostTapMainActive: { transform: 'scale(var(--press-scale-card))' },
  itemTapMainWdExActiveActive: { background: 'var(--press-fill)' },
  wdExTapMainAfter: { borderRadius: '10px' },
  wdExItemOpen: {
    display: 'flex',
    flexDirection: 'column',
  },
  wdExItemOpenSpan: { display: 'block' },
})

export const selectors = [
  [112, ['.card', selectorStyles.card, true]],
  [113, ['.card .big', selectorStyles.cardBig]],
  [114, ['.card.tappable', selectorStyles.cardTappable]],
  [115, ['.card.tappable:active', selectorStyles.cardTappableActive]],
  [116, ['.tap-host', selectorStyles.tapHost]],
  [117, ['.tap-main', selectorStyles.tapMain]],
  [118, ['.tap-main::after', selectorStyles.tapMainAfter]],
  [119, ['.tap-main:focus-visible', selectorStyles.tapMainFocusVisible]],
  [120, ['.tap-main:focus-visible::after', selectorStyles.tapMainFocusVisibleAfter]],
  [
    121,
    [
      ':where(.tap-host) :where(button, a[href], input, select, textarea, [role="button"]):not(.tap-main)',
      selectorStyles.tapHostTapMainTextarea,
    ],
  ],
  [
    122,
    [
      ':where(.tap-host button:not(.tap-main), .tap-host a[href], .tap-host [role="button"])',
      selectorStyles.tapHostTapMainA,
    ],
  ],
  [123, ['.tap-host [data-drag-handle]', selectorStyles.tapHost2]],
  [124, ['.card.tap-host', selectorStyles.cardTapHost]],
  [125, ['.card.tap-host:has(.tap-main:active)', selectorStyles.cardTapHostTapMainActive]],
  [
    126,
    [
      '.item.tap-host:has(.tap-main:active),.wd-ex.tap-host:has(.tap-main:active)',
      selectorStyles.itemTapMainWdExActiveActive,
    ],
  ],
  [127, ['.wd-ex .tap-main::after', selectorStyles.wdExTapMainAfter]],
  [128, ['.wd-ex .item-open', selectorStyles.wdExItemOpen]],
  [129, [':where(.wd-ex .item-open)>span', selectorStyles.wdExItemOpenSpan]],
]
