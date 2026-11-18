import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* The progress-photo gallery (#949): two add buttons, a line on top, the photo-days chart and one
     grid cut into months, each photo with its date on it. */
  ppActionsBtn: { minWidth: '0' },
  ppNudge: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: '0 2px 14px',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    lineHeight: 'var(--lh-small)',
  },
  ppNudgeIcn: {
    flex: 'none',
    color: 'var(--acc-ink)',
  },
  ppNudgeDone: { color: 'var(--label)' },
  ppActivity: { marginBottom: '18px' },
  ppMonthSec: { margin: '0 2px 8px' },
  ppTile: {
    aspectRatio: '3/4',
    borderRadius: '12px',
    scrollMarginBlock: '96px',
    transition: 'transform var(--fast) var(--ease)',
  },
  ppTileActive: { transform: 'scale(var(--press-scale-card))' },
  ppTileThumb: { objectFit: 'cover' },
  ppPill: {
    position: 'absolute',
    fontSize: 'var(--fs-caption2)',
    fontWeight: '600',
    color: '#fff',
    fontVariantNumeric: 'tabular-nums',
    background: 'rgba(0,0,0,.55)',
    WebkitBackdropFilter: 'blur(8px)',
    backdropFilter: 'blur(8px)',
    padding: '3px 8px',
    borderRadius: '99px',
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    lineHeight: '1.3',
  },
  ppTileDate: {
    insetInlineStart: '5px',
    bottom: '5px',
  },
  ppFlash: { animation: 'pp-flash .9s var(--ease)' },
  ppFlash2: { boxShadow: '0 0 0 0 transparent' },
  ppFlash3: { boxShadow: '0 0 0 3px var(--acc)' },
  /* Adding photos, one at a time with each its own day (#940). */
  ppPreviewImg: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
  },
  ppWarn: { color: 'var(--orange)' },
  ppRedate: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    border: '0',
    background: 'rgba(255,255,255,.12)',
    color: '#fff',
    font: 'inherit',
    fontSize: '.875rem',
    padding: '6px 12px',
    borderRadius: '99px',
    cursor: 'pointer',
  },
  ppRedateIcn: {
    fontSize: 'var(--fs-caption)',
    opacity: '.8',
  },
})

export const selectors = [
  [534, ['.pp-actions .btn', selectorStyles.ppActionsBtn]],
  [535, ['.pp-nudge', selectorStyles.ppNudge]],
  [536, ['.pp-nudge .icn', selectorStyles.ppNudgeIcn]],
  [537, ['.pp-nudge.done', selectorStyles.ppNudgeDone]],
  [538, ['.pp-activity', selectorStyles.ppActivity]],
  [539, ['.pp-month .sec', selectorStyles.ppMonthSec]],
  [540, ['.pp-tile', selectorStyles.ppTile]],
  [541, ['.pp-tile:active', selectorStyles.ppTileActive]],
  [542, ['.pp-tile .thumb', selectorStyles.ppTileThumb]],
  [543, ['.pp-pill', selectorStyles.ppPill, true]],
  [544, ['.pp-tile-date', selectorStyles.ppTileDate]],
  [545, ['.pp-flash', selectorStyles.ppFlash]],
  [
    546,
    [
      '@keyframes pp-flash',
      [
        ['0%,100%', selectorStyles.ppFlash2],
        ['30%', selectorStyles.ppFlash3],
      ],
    ],
  ],
  [547, ['.pp-preview img', selectorStyles.ppPreviewImg]],
  [548, ['.pp-warn', selectorStyles.ppWarn]],
  [549, ['.pp-redate', selectorStyles.ppRedate, true]],
  [550, ['.pp-redate .icn', selectorStyles.ppRedateIcn]],
]
