import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- accent swatches --- */
  swatches: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
  },
  swatch: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    flex: 'none',
    position: 'relative',
    transition: 'transform var(--fast)',
  },
  swatchActive: { transform: 'scale(var(--press-scale-sm))' },
  /* The ring takes no taps: over the own colour it lay on the colour input, so the picker never opened. */
  swatchOnAfter: {
    content: "''",
    position: 'absolute',
    inset: '-4px',
    borderRadius: '50%',
    boxShadow: '0 0 0 2px var(--label)',
    pointerEvents: 'none',
  },
  /* The user's own colour (Settings → Accent color): a rainbow ring until there is one, then filled
     with it. The native colour input lies over it, invisible, so the tap lands on the input itself. */
  swatchOwn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--fs-subhead)',
    '--icon-stroke': '2.4',
  },
  swatchOwnUnset: {
    background:
      'radial-gradient(circle,var(--surface) 0 52%,transparent 54%),\n    conic-gradient(#ff453a,#ff9f0a,#ffd60a,#30d158,#40c8e0,#0a84ff,#bf5af2,#ff375f,#ff453a)',
    color: 'var(--label-2)',
  },
  swatchNote: { marginTop: '-4px' },
  /* ------------------------------------------------------- Settings (v1.3.11) -- */
  /* A sub-page's nav bar: the back button names where it goes, the title sits in the middle.
     The back column is at least as wide as its label ("Einstellungen" stays whole), and the two
     side columns share what is left equally, so the title is centred whenever it can be and moves
     over when the label needs the room. Only a label past half the screen is cut. */
  spBack: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
    color: 'var(--acc-ink)',
    fontSize: 'var(--fs-body)',
    padding: '6px',
    borderRadius: '10px',
    minWidth: '0',
    maxWidth: '50vw',
    justifySelf: 'start',
  },
  spBackSpan: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  spBackIcn: {
    fontSize: 'var(--fs-title2)',
    '--icon-stroke': '2.2',
    flex: 'none',
  },
  /* A long title ("Alertas do temporizador", "Megjelenés és Kezdőlap") takes a second line rather
     than lose its end to an ellipsis next to a whole back label. */
  /* the account card on top of the root: a big round avatar, the name, one line under it */
  lrowSpAcct: {
    paddingBlock: '12px',
    gap: '14px',
  },
  spAvatar: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    fontSize: '1.875rem',
    background: 'linear-gradient(160deg,var(--surface-3),var(--surface-2))',
    color: 'var(--label-2)',
  },
  spAcctLrowT: {
    fontSize: '1.1875rem',
    fontWeight: '600',
  },
  spAvatarOn: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
    fontSize: '1.5rem',
    fontWeight: '700',
  },
  /* The profile picture (components/Avatar.jsx): a photo fills the circle, a built-in one sits on
     the accent's tint like the letter does. */
  spAvatar2: {
    overflow: 'hidden',
    position: 'relative',
  },
  spAvatarAvPhoto: { background: 'var(--surface-2)' },
  spAvatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
    WebkitUserDrag: 'none',
    userSelect: 'none',
  },
  spAvatarAvPreset: { fontSize: '1.75rem' },
  spAvatarAvLg: {
    width: '96px',
    height: '96px',
    fontSize: '2.625rem',
  },
  spAvatarAvLgAvPreset: { fontSize: '2.875rem' },
  lrowAvEdit: {
    justifyContent: 'center',
    paddingBlock: '16px 12px',
  },
  avPreset: {
    aspectRatio: '1',
    borderRadius: '50%',
    border: '0',
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
    fontSize: '1.875rem',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    transition: 'transform var(--fast),box-shadow var(--fast)',
  },
  avPresetActive: { transform: 'scale(var(--press-scale-sm))' },
  avPresetOn: { boxShadow: '0 0 0 2.5px var(--acc)' },
  avPresetFocusVisible: {
    outline: '2.5px solid var(--acc-ink)',
    outlineOffset: '3px',
    borderRadius: '50%',
  },
  /* The crop: the picture under a round window, the corners dimmed. touch-action none: every
     finger here moves or zooms the picture, never the page or the sheet. */
  avCropHint: {
    textAlign: 'center',
    margin: '-4px 0 12px',
  },
  avCrop: {
    position: 'relative',
    margin: '0 auto 14px',
    borderRadius: 'var(--r-lg)',
    overflow: 'hidden',
    background: 'var(--surface-2)',
    touchAction: 'none',
    cursor: 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  avCropActive: { cursor: 'grabbing' },
  avCropLoading: { animation: 'av-pulse 1.2s ease-in-out infinite alternate' },
  avPulseFrom: { opacity: '.55' },
  avPulseTo: { opacity: '1' },
  avCropLoadingReducedMotion: { animation: 'none' },
  avZoomInput: {
    flex: '1',
    accentColor: 'var(--acc)',
  },
  spVersion: {
    textAlign: 'center',
    marginTop: '4px',
    lineHeight: '1.6',
  },
  /* The root rows' previews ("2:00 de descanso · Tarjetas", "Som · Vibração") are two or three facts, and a
     one-line ellipsis cut all but the first. They wrap instead, up to three lines, and never below
     their longest word (min-content, since overflow:hidden would make auto mean 0). On a phone there
     is no room beside the title for both: at 390px "Plan & schedule" broke over two lines because
     "Fixed Week · Mon" kept its width. So on every phone width the preview moves under the title,
     as the row's subtitle, in the secondary grey; a tablet or a desktop keeps it beside the title,
     where there is room (redesign 1.4.5, P10). */
  lrowSpRootRowLrowV: {
    whiteSpace: 'normal',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '3',
    lineClamp: '3',
    minWidth: 'min-content',
    maxWidth: '62%',
    lineHeight: '1.25',
    textWrap: 'balance',
  },
  lrowSpRootRowLrowVUnder430: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0,1fr) auto',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '1px',
  },
  lrowLrowVLrowIUnder430: {
    gridColumn: '1',
    gridRow: '1 / span 2',
  },
  lrowLrowVLrowMUnder430: {
    gridColumn: '2',
    gridRow: '1',
  },
  lrowSpRootRowLrowVUnder4302: {
    gridColumn: '2',
    gridRow: '2',
    minWidth: '0',
    maxWidth: 'none',
    textAlign: 'start',
    fontSize: 'var(--fs-subhead)',
    WebkitLineClamp: '2',
    lineClamp: '2',
  },
  lrowLrowVLrowCUnder430: {
    gridColumn: '3',
    gridRow: '1 / span 2',
  },
  lrowLrowTSw: { opacity: '.45' },
  /* a row a search result jumped to: a short accent wash that fades out */
  lrowSpFlashBtn: { animation: 'spflash 1.8s ease' },
  spflash: { background: 'var(--acc-soft)' },
  spflash2: { background: 'transparent' },
})

export const selectors = [
  [1321, ['.swatches', selectorStyles.swatches]],
  [1322, ['.swatch', selectorStyles.swatch]],
  [1323, ['.swatch:active', selectorStyles.swatchActive]],
  [1324, ['.swatch.on::after', selectorStyles.swatchOnAfter]],
  [1325, ['.swatch-own', selectorStyles.swatchOwn]],
  [1326, ['.swatch-own.unset', selectorStyles.swatchOwnUnset, true]],
  [1327, ['.swatch-note', selectorStyles.swatchNote]],
  [1415, ['.sp-back', selectorStyles.spBack, true]],
  [1416, ['.sp-back span', selectorStyles.spBackSpan]],
  [1417, ['.sp-back .icn', selectorStyles.spBackIcn]],
  [1418, ['.lrow.sp-acct', selectorStyles.lrowSpAcct]],
  [1419, ['.sp-avatar', selectorStyles.spAvatar, true]],
  [1420, ['.sp-acct .lrow-t', selectorStyles.spAcctLrowT]],
  [1421, ['.sp-avatar.on', selectorStyles.spAvatarOn]],
  [1422, ['.sp-avatar', selectorStyles.spAvatar2]],
  [1423, ['.sp-avatar.av-photo', selectorStyles.spAvatarAvPhoto]],
  [1424, ['.sp-avatar > img', selectorStyles.spAvatarImg]],
  [1425, ['.sp-avatar.av-preset', selectorStyles.spAvatarAvPreset]],
  [1426, ['.sp-avatar.av-lg', selectorStyles.spAvatarAvLg]],
  [1427, ['.sp-avatar.av-lg.av-preset', selectorStyles.spAvatarAvLgAvPreset]],
  [1428, ['.lrow.av-edit', selectorStyles.lrowAvEdit]],
  [1429, ['.av-preset', selectorStyles.avPreset, true]],
  [1430, ['.av-preset:active', selectorStyles.avPresetActive]],
  [1431, ['.av-preset.on', selectorStyles.avPresetOn]],
  [1432, ['.av-preset:focus-visible', selectorStyles.avPresetFocusVisible]],
  [1433, ['.av-crop-hint', selectorStyles.avCropHint]],
  [1434, ['.av-crop', selectorStyles.avCrop, true]],
  [1435, ['.av-crop:active', selectorStyles.avCropActive]],
  [1436, ['.av-crop.loading', selectorStyles.avCropLoading]],
  [
    1437,
    [
      '@keyframes av-pulse',
      [
        ['from', selectorStyles.avPulseFrom],
        ['to', selectorStyles.avPulseTo],
      ],
    ],
  ],
  [1438, ['@media (prefers-reduced-motion:reduce)', [['.av-crop.loading', selectorStyles.avCropLoadingReducedMotion]]]],
  [1439, ['.av-zoom input', selectorStyles.avZoomInput]],
  [1440, ['.sp-version', selectorStyles.spVersion]],
  [1441, ['.lrow.sp-root-row .lrow-v', selectorStyles.lrowSpRootRowLrowV, true]],
  [
    1442,
    [
      '@media (max-width:430px)',
      [
        ['.lrow.sp-root-row:has(.lrow-v)', selectorStyles.lrowSpRootRowLrowVUnder430],
        ['.lrow.sp-root-row:has(.lrow-v) .lrow-i', selectorStyles.lrowLrowVLrowIUnder430],
        ['.lrow.sp-root-row:has(.lrow-v) .lrow-m', selectorStyles.lrowLrowVLrowMUnder430],
        ['.lrow.sp-root-row .lrow-v', selectorStyles.lrowSpRootRowLrowVUnder4302],
        ['.lrow.sp-root-row:has(.lrow-v) .lrow-c', selectorStyles.lrowLrowVLrowCUnder430],
      ],
      true,
    ],
  ],
  [1443, ['.lrow.dis .lrow-i,.lrow.dis .lrow-t,.lrow.dis .sw', selectorStyles.lrowLrowTSw]],
  [1444, ['.lrow.sp-flash,.btn.sp-flash', selectorStyles.lrowSpFlashBtn]],
  [
    1445,
    [
      '@keyframes spflash',
      [
        ['0%,45%', selectorStyles.spflash],
        ['100%', selectorStyles.spflash2],
      ],
    ],
  ],
]
