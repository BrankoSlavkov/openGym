import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* One column at every width (#277), whatever page it is on. The desktop layout puts the #app
     lists outside a .narrow page in two columns, and before the .narrow rule below won on
     specificity this list sat in that grid on a computer, while the reorder measures its rows top
     to bottom and draws the drop line across the whole list: an exercise dragged just below the
     next one in its column landed at the end. Supersets ("the exercise above") read as a column too. */
  appListRoutineList: {
    display: 'flex',
    flexDirection: 'column',
  },
  routineDragRow: {
    touchAction: 'pan-y',
    WebkitTouchCallout: 'none',
    position: 'relative',
    transition: 'transform var(--fast) var(--ease)',
  },
  routineListIsReordering: {
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  routineListIsReorderingRoutineDragRow: { transition: 'none' },
  routineDragRowIsDragging: {
    zIndex: '2',
    pointerEvents: 'none',
  },
  routineDragRowIsDraggingItem: {
    boxShadow: '0 10px 28px rgba(0,0,0,.22)',
    background: 'var(--surface-2)',
  },
  routineDropIndicator: {
    position: 'absolute',
    left: '6px',
    right: '6px',
    height: '3px',
    borderRadius: '99px',
    background: 'var(--acc)',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    zIndex: '3',
  },
  /* The drag handle (#277, #114). A long press anywhere on a row reorders it on every device,
     but nothing on screen said so, and with a mouse nobody holds a row to find out. So a pointer
     device gets the grip it looks for, with a grab cursor, and pressing it picks the row up at
     once (RoutineEdit.jsx). A touch screen keeps the long press and the row's full width. */
  routineGrip: {
    display: 'none',
    flex: 'none',
    alignSelf: 'stretch',
    alignItems: 'center',
    margin: '-10px -6px -10px -4px',
    padding: '0 4px',
    color: 'var(--label-3)',
    fontSize: 'var(--fs-callout)',
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  routineGrip2: { display: 'flex' },
  routineGripHover: { color: 'var(--label-2)' },
  routineListIsReordering2: { cursor: 'grabbing' },
  thumb: {
    width: '50px',
    height: '50px',
    borderRadius: '9px',
    objectFit: 'cover',
    background: '#fff',
    flex: 'none',
  },
  /* exercise pictures are decoration inside tappable rows/cards: no save-image callout on
     a long press and no drag ghost when a scroll starts on the picture */
  thumbExmediaVideo: {
    WebkitTouchCallout: 'none',
    WebkitUserDrag: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  thumbX: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.3125rem',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
  },
  itemTt: {
    fontSize: 'var(--fs-callout)',
    fontWeight: '400',
    lineHeight: '1.25',
    letterSpacing: '-.009em',
  },
  /* A row's subtitle wherever it sits: outside an .item it had no rule and came out as a second
     17px title (Home's rest day, a past workout's sets, the exercise history). */
  ss: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
    marginTop: '2px',
  },
  itemSs: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-footnote)',
    marginTop: '2px',
  },
  itemGrow: {
    flex: '1',
    minWidth: '0',
  },
  /* A row's opener as a real button (the routine editor's exercise name), so a row holding other
     buttons is no button itself. Reads as the plain text it replaced. */
  itemItemOpen: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignSelf: 'stretch',
    textAlign: 'start',
  },
  itemItemOpenSpan: { display: 'block' },
  chev: {
    color: 'var(--label)',
    flex: 'none',
    fontSize: 'var(--fs-subhead)',
    '--icon-stroke': '2.4',
  },
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
    borderRadius: '6px',
    padding: '3px 7px',
    fontSize: 'var(--tag-fs, var(--fs-caption))',
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  tagAcc: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
  /* Left / Right on a per-side row: one width for both (#322). The two hidden words share the
     visible one's grid cell, so the pill is as wide as the longer word. */
  tagSidepill: {
    display: 'inline-grid',
    justifyItems: 'center',
    flex: 'none',
  },
  tagSidepillSpanBeforeAfter: { gridArea: '1/1' },
  tagSidepillBefore: {
    content: 'attr(data-l)',
    visibility: 'hidden',
  },
  tagSidepillAfter: {
    content: 'attr(data-r)',
    visibility: 'hidden',
  },
  /* favourite marker (issue #6): a small yellow star glued to the exercise name — distinct from
     the accent "chosen" tag at the row's end, which means "already in a routine or the log" */
  favStar: {
    color: 'var(--gold-ink)',
    fontSize: 'var(--fs-caption)',
    display: 'inline-block',
    marginInlineEnd: '5px',
    verticalAlign: '-1px',
  },
  favBtn: {
    marginTop: '-4px',
    flex: 'none',
  },
  /* One long word (a German custom name) wraps instead of pushing the star off the screen. */
  exdetailName: {
    minWidth: '0',
    overflowWrap: 'anywhere',
  },
  favBtnOn: { color: 'var(--gold-ink)' },
})

export const selectors = [
  [235, ['#app .list.routine-list', selectorStyles.appListRoutineList]],
  [236, ['.routine-drag-row', selectorStyles.routineDragRow]],
  [237, ['.routine-list.is-reordering', selectorStyles.routineListIsReordering]],
  [238, ['.routine-list.is-reordering .routine-drag-row', selectorStyles.routineListIsReorderingRoutineDragRow]],
  [239, ['.routine-drag-row.is-dragging', selectorStyles.routineDragRowIsDragging]],
  [240, ['.routine-drag-row.is-dragging .item', selectorStyles.routineDragRowIsDraggingItem]],
  [241, ['.routine-drop-indicator', selectorStyles.routineDropIndicator, true]],
  [242, ['.routine-grip', selectorStyles.routineGrip, true]],
  [
    243,
    [
      '@media (hover:hover) and (pointer:fine)',
      [
        ['.routine-grip', selectorStyles.routineGrip2],
        ['.routine-grip:hover', selectorStyles.routineGripHover],
      ],
      true,
    ],
  ],
  [244, ['.routine-list.is-reordering,.routine-list.is-reordering *', selectorStyles.routineListIsReordering2]],
  [245, ['.thumb', selectorStyles.thumb]],
  [246, ['.thumb,.exmedia img,.exmedia video', selectorStyles.thumbExmediaVideo]],
  [247, ['.thumb-x', selectorStyles.thumbX, true]],
  [248, ['.item .tt', selectorStyles.itemTt]],
  [249, ['.ss', selectorStyles.ss]],
  [250, ['.item .ss', selectorStyles.itemSs]],
  [251, ['.item .grow', selectorStyles.itemGrow]],
  [252, ['.item .item-open', selectorStyles.itemItemOpen]],
  [253, ['.item .item-open>span', selectorStyles.itemItemOpenSpan]],
  [254, ['.chev', selectorStyles.chev]],
  [255, ['.tag', selectorStyles.tag, true]],
  [256, ['.tag.acc', selectorStyles.tagAcc]],
  [257, ['.tag.sidepill', selectorStyles.tagSidepill]],
  [258, ['.tag.sidepill>span,.tag.sidepill::before,.tag.sidepill::after', selectorStyles.tagSidepillSpanBeforeAfter]],
  [259, ['.tag.sidepill::before', selectorStyles.tagSidepillBefore]],
  [260, ['.tag.sidepill::after', selectorStyles.tagSidepillAfter]],
  [261, ['.fav-star', selectorStyles.favStar]],
  [262, ['.fav-btn', selectorStyles.favBtn]],
  [263, ['.exdetail-name', selectorStyles.exdetailName]],
  [264, ['.fav-btn.on', selectorStyles.favBtnOn]],
]
