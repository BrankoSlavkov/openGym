import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  noCapitalization: { textTransform: 'none' },
  /* ---------------------------------------------------------------- chips -- */
  chips: {
    display: 'flex',
    gap: '7px',
    overflowX: 'auto',
    padding: '4px 4px 6px',
    scrollbarWidth: 'none',
  },
  chips2: { display: 'none' },
  /* horizontal strips: keep a sideways overscroll from chaining to the page and leave a
     margin when a chip is scrolled into view. */
  chipsHmWrap: {
    overscrollBehaviorX: 'contain',
    scrollPaddingInline: '16px',
  },
  /* EVERY sideways strip in the app, in one place (src/strips.test.js fails a new overflow-x:auto
     rule that is not listed here). overflow-x:auto quietly makes overflow-y auto as well, so a
     strip whose children poke out a few pixels (a chip's 44 pt hit area, a focus ring) became a
     vertical scroller too: on iOS a vertical swipe on it dragged the strip down with the finger
     instead of scrolling the page (chip rows, 1.4.5). So a strip never scrolls vertically (overflow-y:hidden), keeps its sideways
     overscroll to itself, and leaves both pan axes to the browser: a sideways swipe scrolls the
     strip, a vertical one that starts on it scrolls the page (pan-x alone used to swallow that). */
  chipsTrChipsHmWrap: {
    overflowY: 'hidden',
    overscrollBehaviorX: 'contain',
    overscrollBehaviorY: 'auto',
    touchAction: 'pan-x pan-y',
  },
  chipsChipsRowChipBefore: {
    top: '0',
    bottom: '0',
  },
  /* The chip hit-area (.chip::before, inset:-6px) must not poke out of the strip vertically:
     overflow-x:auto makes overflow-y auto as well, and that 6px of positioned overflow gave
     the 32px row a 36px scroll height — a diagonal swipe, wheel or drag then scrolled the
     whole row up by 4px and left it there. Vertical slop is clipped by the strip anyway. */
  chipsChipBefore: {
    top: '0',
    bottom: '0',
  },
  /* A row of a few chips that never scrolls (the weigh-in nudges): no strip to poke out of, so each
     chip gets the full 44 pt tap height, and they wrap rather than run off a narrow screen. */
  chipsFit: {
    overflow: 'visible',
    flexWrap: 'wrap',
  },
  chipsFitChipBefore: {
    top: '-7px',
    bottom: '-7px',
  },
  chip: {
    flex: 'none',
    padding: '6px 13px',
    borderRadius: '99px',
    background: 'var(--surface)',
    fontSize: '.875rem',
    fontWeight: '400',
    color: 'var(--label)',
    textTransform: 'capitalize',
    letterSpacing: '-.006em',
    transition: 'background var(--fast),color var(--fast),transform var(--fast) var(--ease)',
  },
  chipActive: { transform: 'scale(var(--press-scale))' },
  chipOn: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
    fontWeight: '500',
  },
  chipOnDim: { color: 'color-mix(in srgb,var(--on-acc) 62%,transparent)' },
  chipOnDim2: { color: 'var(--on-acc)' },
  /* A chip with an icon in front (the day note's Sick / Travelling / …): the icon is a block, so
     without this the label wrapped under it and every chip became a two-line button. One line
     each; a row wider than the sheet scrolls sideways like every .chips strip. */
  chipIchip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    whiteSpace: 'nowrap',
  },
  chipsWrap: {
    flexWrap: 'wrap',
    overflow: 'visible',
    touchAction: 'auto',
  },
  /* the row's "add to my plan": a quiet trailing icon button instead of a tinted "+ Plan" on every row */
  itemLibAdd: {
    width: '32px',
    height: '32px',
    fontSize: 'var(--fs-subhead)',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
  },
  chipQstate: { textTransform: 'none' },
  /* On a phone these rows scroll by swipe. On a pointer device lib/hchips.js lets you
     click-drag anywhere on the row to pull it along; a grab cursor on rows that actually
     overflow (data-xscroll, set by hchips.js on hover) is the hint. */
  chips3: { cursor: 'grab' },
  /* while a drag is in flight: no text selection, grabbing cursor everywhere (the `*` rule
     outweighs button{cursor:pointer} so it holds even over a chip) */
  chipsDraggingBody: {
    cursor: 'grabbing',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  chipsDraggingBody2: { cursor: 'inherit' },
})

export const selectors = [
  [59, ['.nocap,.tag.nocap,.chip.nocap', selectorStyles.noCapitalization]],
  [281, ['.chips', selectorStyles.chips, true]],
  [282, ['.chips::-webkit-scrollbar', selectorStyles.chips2]],
  [283, ['.chips,.hm-wrap', selectorStyles.chipsHmWrap]],
  [
    284,
    [
      '.chips,.seg.seg-scroll,.fv-strip,.pc-picks,.sharew-pick,.tr-controls .tr-chips,.hm-wrap',
      selectorStyles.chipsTrChipsHmWrap,
      true,
    ],
  ],
  [
    285,
    [
      ':is(.chips,.seg.seg-scroll,.fv-strip,.pc-picks,.sharew-pick,.tr-chips,.pcard-tabs,.chips-row) :is(.chip,button)::before',
      selectorStyles.chipsChipsRowChipBefore,
    ],
  ],
  [286, ['.chips .chip::before', selectorStyles.chipsChipBefore]],
  [287, ['.chips.fit', selectorStyles.chipsFit]],
  [288, ['.chips.fit .chip::before', selectorStyles.chipsFitChipBefore]],
  [289, ['.chip', selectorStyles.chip, true]],
  [290, ['.chip:active', selectorStyles.chipActive]],
  [291, ['.chip.on', selectorStyles.chipOn]],
  [292, ['.chip.on .dim', selectorStyles.chipOnDim]],
  [293, ['@supports not (color: color-mix(in srgb, red 50%, blue))', [['.chip.on .dim', selectorStyles.chipOnDim2]]]],
  [294, ['.chip.ichip', selectorStyles.chipIchip]],
  [300, ['.chips.wrap', selectorStyles.chipsWrap]],
  [302, ['.item .lib-add', selectorStyles.itemLibAdd]],
  [303, ['.chip .qstate', selectorStyles.chipQstate]],
  [304, ['@media (hover:hover) and (pointer:fine)', [['.chips[data-xscroll]', selectorStyles.chips3]], true]],
  [305, ['body.chips-dragging', selectorStyles.chipsDraggingBody]],
  [306, ['body.chips-dragging *', selectorStyles.chipsDraggingBody2]],
]
