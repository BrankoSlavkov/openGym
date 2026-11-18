import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Exercise cards (S.exerciseView 'cards', ExerciseViewToggle): the Library, the picker and the
     muscle explorer as a grid of pictures with the name underneath — two across on a phone, more
     as the page or sheet widens. The id-prefixed selectors outrank the desktop rules further down
     that make every #app list two columns and every sheet list one. The catalogue pictures are
     180px, which is why a card stays near that size instead of filling a phone's width. */
  listAppModalRoot: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))',
    gap: '10px',
  },
  exGridItem: {
    position: 'relative',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: '8px',
    padding: '8px',
  },
  exGridItemThumb: {
    width: '100%',
    height: 'auto',
    aspectRatio: '1',
    borderRadius: '12px',
  },
  exGridItemThumbX: { fontSize: '2.25rem' },
  exGridItemTt: { fontSize: 'var(--fs-subhead)' },
  /* The badges ride on the picture's top corners and "+ Plan" spans the foot of the card. The
     picker's "+" carries an inline padding/margin that widens its hit area in a row; on a card it
     sits on the picture, so those give way here. */
  exGridItemTag: {
    position: 'absolute',
    top: '14px',
    insetInlineStart: '14px',
  },
  exGridExNewChev: {
    position: 'absolute',
    top: '14px',
    insetInlineEnd: '14px',
    width: '32px',
    height: '32px',
    margin: '0!important',
    padding: '7px!important',
    borderRadius: '50%',
    background: 'var(--surface)',
  },
  exGridItemBtn: { width: '100%' },
  /* "Create your own exercise" stays a row across the top of the grid */
  exGridItemExNew: {
    gridColumn: '1/-1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 12px',
  },
  exGridExNewThumb: {
    width: '50px',
    height: '50px',
    borderRadius: '9px',
  },
  exGridExNewThumbX: { fontSize: '1.3125rem' },
  /* The list/cards button (ExerciseViewToggle) at the end of the search field, as tall as it and
     dressed like it; pressed while the cards are on. */
  searchRow: {
    display: 'flex',
    gap: '8px',
  },
  searchRowSearch: {
    flex: '1',
    minWidth: '0',
  },
  searchRowExViewBtn: {
    width: '46px',
    height: 'auto',
    borderRadius: '10px',
    background: 'var(--surface-2)',
    fontSize: 'var(--fs-title3)',
  },
  searchRowExViewBtnLight: { background: 'rgba(118,118,128,.12)' },
  searchRowExViewBtnOnLight: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
})

export const selectors = [
  [265, ['.list.ex-grid,#app .list.ex-grid,#modal-root .list.ex-grid', selectorStyles.listAppModalRoot]],
  [266, ['.ex-grid .item', selectorStyles.exGridItem]],
  [267, ['.ex-grid .item .thumb', selectorStyles.exGridItemThumb]],
  [268, ['.ex-grid .item .thumb-x', selectorStyles.exGridItemThumbX]],
  [269, ['.ex-grid .item .tt', selectorStyles.exGridItemTt]],
  [270, ['.ex-grid .item>.tag', selectorStyles.exGridItemTag]],
  [271, ['.ex-grid .item:not(.ex-new)>.chev', selectorStyles.exGridExNewChev]],
  [272, ['.ex-grid .item>.btn', selectorStyles.exGridItemBtn]],
  [273, ['.ex-grid .item.ex-new', selectorStyles.exGridItemExNew]],
  [274, ['.ex-grid .item.ex-new .thumb', selectorStyles.exGridExNewThumb]],
  [275, ['.ex-grid .item.ex-new .thumb-x', selectorStyles.exGridExNewThumbX]],
  [276, ['.search-row', selectorStyles.searchRow]],
  [277, ['.search-row>.search', selectorStyles.searchRowSearch]],
  [278, ['.search-row>.ex-view-btn', selectorStyles.searchRowExViewBtn]],
  [279, [':root[data-theme="light"] .search-row>.ex-view-btn', selectorStyles.searchRowExViewBtnLight]],
  [
    280,
    [
      '.search-row>.ex-view-btn.on,:root[data-theme="light"] .search-row>.ex-view-btn.on',
      selectorStyles.searchRowExViewBtnOnLight,
    ],
  ],
]
