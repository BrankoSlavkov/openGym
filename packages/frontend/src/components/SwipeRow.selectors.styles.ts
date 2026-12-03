import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Swipe on sets (v1.3.11, components/SwipeRow.solid.tsx). The row slides over two panes: Copy at the
     start of the line, Delete at its end, each as wide as the swipe has gone and zero wide at rest.
     pan-y leaves vertical scroll to the browser and hands sideways moves to the row. */
  swrow: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '10px',
    touchAction: 'pan-y',
    WebkitTouchCallout: 'none',
  },
  swrowDragging: {
    WebkitUserSelect: 'none',
    userSelect: 'none',
  },
  /* Plan's lists (v1.3.11): the row is a whole .item card, so the swipe clips to the card's corners */
  swrowSwrowItem: { borderRadius: 'var(--r-card)' },
  swfront: {
    position: 'relative',
    zIndex: '1',
    background: 'var(--surface)',
  },
  /* Its own layer only while it moves: on every row it was a layer per set (#431). */
  swrowGoDelGoCp: { willChange: 'transform' },
  swpane: {
    position: 'absolute',
    top: '0',
    bottom: '0',
    width: '0',
    overflow: 'hidden',
    zIndex: '0',
  },
  swpaneDel: {
    insetInlineEnd: '0',
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--red) 22%,var(--surface))',
      'linear-gradient(rgba(255,69,58,0.22),rgba(255,69,58,0.22)),var(--surface)',
    ),
  },
  swpaneCp: {
    insetInlineStart: '0',
    background: 'var(--acc-soft)',
  },
  swpaneButton: {
    position: 'absolute',
    top: '0',
    bottom: '0',
    width: '76px',
    padding: '0',
    color: '#fff',
    transition: 'width .16s var(--ease)',
  },
  swpaneDelButton: {
    insetInlineEnd: '0',
    background: 'var(--red)',
  },
  swpaneCpButton: {
    insetInlineStart: '0',
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  swpaneArmedButton: { width: '100%' },
  swpaneLab: {
    position: 'absolute',
    top: '0',
    bottom: '0',
    width: '76px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    fontSize: 'var(--fs-caption)',
  },
  swpaneDelLab: { insetInlineStart: '0' },
  swpaneCpLab: { insetInlineEnd: '0' },
  swpaneLabIcn: {
    fontSize: '1.3125rem',
    transform: 'scale(.8)',
    transition: 'transform .16s var(--ease)',
  },
  swpaneLabB: { fontWeight: '500' },
  swpaneLabIcn2: { transform: 'scale(1)' },
  swpaneArmedLabB: { fontWeight: '800' },
  /* The last set cannot go: the delete side shows grey and never fills. */
  swpaneDelDis: { background: 'var(--surface-2)' },
  swpaneDelDisButton: {
    background: 'var(--surface-3)',
    color: 'var(--label-3)',
  },
  swpaneDisArmedButton: { width: '76px' },
  swrowFlashSwfront: { animation: 'swflash .4s ease' },
  swflash: {
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--acc) 28%,var(--surface))',
      'linear-gradient(var(--acc-line),var(--acc-line)),var(--surface)',
    ),
  },
  swflash2: { background: 'var(--surface)' },
  swrowFlashRedSwfront: { animation: 'swflashr .5s ease' },
  swflashr: {
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--red) 22%,var(--surface))',
      'linear-gradient(rgba(255,69,58,0.22),rgba(255,69,58,0.22)),var(--surface)',
    ),
  },
  swflashr2: { background: 'var(--surface)' },
  /* The first-use hint under the row it nudged. */
  swhintButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
    borderRadius: '99px',
    padding: '7px 12px',
    fontSize: 'var(--fs-footnote)',
    fontWeight: '600',
    animation: 'swhintin .3s var(--ease)',
    textAlign: 'start',
  },
  swhintIcn: {
    fontSize: 'var(--fs-subhead)',
    flex: 'none',
  },
  swhintIcnLastChild: { opacity: '.7' },
  swhintinFrom: {
    opacity: '0',
    transform: 'translateY(-4px)',
  },
  vh: {
    position: 'absolute!important',
    width: '1px',
    height: '1px',
    padding: '0',
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: '0',
  },
})

export const selectors = [
  [651, ['.swrow', selectorStyles.swrow]],
  [652, ['.swrow.dragging', selectorStyles.swrowDragging]],
  [653, ['.swrow.swrow-item', selectorStyles.swrowSwrowItem]],
  [654, ['.swfront', selectorStyles.swfront]],
  [655, ['.swrow.dragging .swfront,.swrow.go-del .swfront,.swrow.go-cp .swfront', selectorStyles.swrowGoDelGoCp]],
  [656, ['.swpane', selectorStyles.swpane]],
  [657, ['.swpane.del', selectorStyles.swpaneDel]],
  [658, ['.swpane.cp', selectorStyles.swpaneCp]],
  [659, ['.swpane button', selectorStyles.swpaneButton]],
  [660, ['.swpane.del button', selectorStyles.swpaneDelButton]],
  [661, ['.swpane.cp button', selectorStyles.swpaneCpButton]],
  [662, ['.swpane.armed button', selectorStyles.swpaneArmedButton]],
  [663, ['.swpane .lab', selectorStyles.swpaneLab]],
  [664, ['.swpane.del .lab', selectorStyles.swpaneDelLab]],
  [665, ['.swpane.cp .lab', selectorStyles.swpaneCpLab]],
  [666, ['.swpane .lab .icn', selectorStyles.swpaneLabIcn]],
  [667, ['.swpane .lab b', selectorStyles.swpaneLabB]],
  [668, ['.swpane.armed .lab .icn', selectorStyles.swpaneLabIcn2]],
  [669, ['.swpane.armed .lab b', selectorStyles.swpaneArmedLabB]],
  [670, ['.swpane.del.dis', selectorStyles.swpaneDelDis]],
  [671, ['.swpane.del.dis button', selectorStyles.swpaneDelDisButton]],
  [672, ['.swpane.del.dis.armed button', selectorStyles.swpaneDisArmedButton]],
  [673, ['.swrow.flash .swfront', selectorStyles.swrowFlashSwfront]],
  [
    674,
    [
      '@keyframes swflash',
      [
        ['0%,35%', selectorStyles.swflash],
        ['100%', selectorStyles.swflash2],
      ],
    ],
  ],
  [675, ['.swrow.flash-red .swfront', selectorStyles.swrowFlashRedSwfront]],
  [
    676,
    [
      '@keyframes swflashr',
      [
        ['0%,35%', selectorStyles.swflashr],
        ['100%', selectorStyles.swflashr2],
      ],
    ],
  ],
  [677, ['.swhint button', selectorStyles.swhintButton]],
  [678, ['.swhint .icn', selectorStyles.swhintIcn]],
  [679, ['.swhint .icn:last-child', selectorStyles.swhintIcnLastChild]],
  [680, ['@keyframes swhintin', [['from', selectorStyles.swhintinFrom]]]],
  [681, ['.vh', selectorStyles.vh]],
]
