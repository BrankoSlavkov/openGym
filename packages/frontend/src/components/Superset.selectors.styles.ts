import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- supersets --- */
  ssLabel: {
    fontSize: 'var(--fs-caption)',
    fontWeight: '600',
    letterSpacing: '-.004em',
    textTransform: 'none',
    color: 'var(--acc-ink)',
    marginBlock: '8px 5px',
    marginInlineStart: '4px',
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
  },
  ssLabelIcn: { fontSize: 'var(--fs-footnote)' },
  /* The routine editor's label opens the superset's name and rest (#292). */
  ssLabelBtn: {
    background: 'none',
    border: '0',
    padding: '4px 6px',
    marginInlineStart: '-2px',
    borderRadius: '8px',
    cursor: 'pointer',
    font: 'inherit',
    fontSize: 'var(--fs-caption)',
    fontWeight: '600',
    minHeight: '28px',
    maxWidth: '100%',
  },
  ssLabelBtnActive: { background: 'var(--press-fill)' },
  ssLabelBtnSsLabelName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  ssLabelBtnDim: {
    fontWeight: '500',
    whiteSpace: 'nowrap',
  },
  /* A1, A2…: a member's place in the round (#293). */
  itemInSs: { boxShadow: 'inset 3px 0 0 var(--acc)' },
  /* A past workout's detail: each exercise opens its history, and a superset's exercises share the
     routine editor's label and bar. */
  wdEx: {
    marginBottom: '12px',
    cursor: 'pointer',
    borderRadius: '10px',
  },
  wdExGrow: {
    flex: '1',
    minWidth: '0',
  },
  /* the sets under each exercise name: the second voice. .ss had no rule outside .item, so they came
     out at 17px in full ink, as loud as the name above them (design review 1.4.5). */
  /* A saved set, its arrow and its note mark stay on one line. */
  wdExSs: {
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.35',
    color: 'var(--label-2)',
    marginTop: '2px',
  },
  wdExTapHostActive: { background: 'var(--press-fill)' },
  wdSs: {
    boxShadow: 'inset 3px 0 0 var(--acc)',
    paddingInlineStart: '11px',
    marginBottom: '12px',
  },
  wdSsSsLabel: { margin: '0 0 8px' },
  wdSsWdExLastChild: { marginBottom: '0' },
  ssCard: {
    borderRadius: 'var(--r-lg)',
    padding: '14px',
    background: 'var(--surface)',
    boxShadow: 'inset 0 0 0 1.5px var(--acc-line)',
  },
  workoutSwipeSurface: { touchAction: 'pan-y' },
  workoutSwipeStack: {
    position: 'relative',
    isolation: 'isolate',
    overflow: 'hidden',
  },
  workoutSwipeStackWorkoutSwipeCardWorkoutSwipePreview: { minWidth: '0' },
  workoutSwipeCard: {
    position: 'relative',
    zIndex: '2',
    background: 'var(--bg)',
  },
  workoutSwipePreview: {
    position: 'absolute',
    zIndex: '1',
    top: '0',
    insetInlineStart: '0',
    width: '100%',
    pointerEvents: 'none',
    background: 'var(--bg)',
  },
  /* A superset nests a card inside the page's own gutter, so its inset is paid twice. On a
     narrow phone that left the weight and reps steppers too tight to show a three-digit
     number — reported as "the reps textbox becomes too small when superset on mobile". The
     card only gives up its own padding; the rows inside keep their spacing.
     The give-back runs to 404 px rather than 400, because it may not end before the full insets
     fit: at 401 px they snapped back to 16 + 14 + 14 per side and took 48 px off the row while the
     screen had gained one, so a plain row with an effort column in a superset in the list view —
     285 px of cells in a 281 px card — was 4, 3, 2 and 1 px wider than its card's content box at
     401–404 px and its done tick sat in the card's side padding. 405 px is the width where those
     285 px and the three full insets first add up to the screen, so that is where it ends. */
  ssCardUnder404: { padding: '10px 8px' },
  wlUnitCardSsCardUnder404: { paddingInline: '8px' },
  wlUnitSsCardUnder404: { paddingInline: '4px' },
  wlUnitSsCardUnder359: { paddingInline: '0' },
  ssEx: { position: 'relative' },
})

export const selectors = [
  [1336, ['.ss-label', selectorStyles.ssLabel, true]],
  [1337, ['.ss-label .icn', selectorStyles.ssLabelIcn]],
  [1338, ['.ss-label-btn', selectorStyles.ssLabelBtn]],
  [1339, ['.ss-label-btn:active', selectorStyles.ssLabelBtnActive]],
  [1340, ['.ss-label-btn .ss-label-name', selectorStyles.ssLabelBtnSsLabelName]],
  [1341, ['.ss-label-btn .dim', selectorStyles.ssLabelBtnDim]],
  [1342, ['.item.in-ss', selectorStyles.itemInSs]],
  [1343, ['.wd-ex', selectorStyles.wdEx]],
  [1344, ['.wd-ex>.grow', selectorStyles.wdExGrow]],
  [1345, ['.wd-ex .ss', selectorStyles.wdExSs]],
  [1346, ['.wd-ex:not(.tap-host):active', selectorStyles.wdExTapHostActive]],
  [1347, ['.wd-ss', selectorStyles.wdSs]],
  [1348, ['.wd-ss .ss-label', selectorStyles.wdSsSsLabel]],
  [1349, ['.wd-ss .wd-ex:last-child', selectorStyles.wdSsWdExLastChild]],
  [1350, ['.ss-card', selectorStyles.ssCard, true]],
  [1351, ['.workout-swipe-surface', selectorStyles.workoutSwipeSurface]],
  [1352, ['.workout-swipe-stack', selectorStyles.workoutSwipeStack]],
  [
    1353,
    [
      '.workout-swipe-stack>.workout-swipe-card,.workout-swipe-stack>.workout-swipe-preview',
      selectorStyles.workoutSwipeStackWorkoutSwipeCardWorkoutSwipePreview,
    ],
  ],
  [1354, ['.workout-swipe-card', selectorStyles.workoutSwipeCard]],
  [1355, ['.workout-swipe-preview', selectorStyles.workoutSwipePreview]],
  [
    1356,
    [
      '@media (max-width:404px)',
      [
        ['.ss-card', selectorStyles.ssCardUnder404],
        ['.wl-unit .card,.ss-card .card', selectorStyles.wlUnitCardSsCardUnder404],
        ['.wl-unit .ss-card', selectorStyles.wlUnitSsCardUnder404],
      ],
      true,
    ],
  ],
  [1357, ['@media (max-width:359px)', [['.wl-unit .ss-card', selectorStyles.wlUnitSsCardUnder359]], true]],
  [1358, ['.ss-ex', selectorStyles.ssEx]],
]
