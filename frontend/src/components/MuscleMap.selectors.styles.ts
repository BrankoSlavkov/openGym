import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- muscle map --- */
  /* Reuses the .hm-c level ramp above, so one accent scale means one thing app-wide. */
  /* An untrained muscle is derived from the text colour rather than a fixed surface, so
     the body keeps the same contrast in both themes — pinned to --surface-2 it was all
     but invisible on a white card. */
  bodymap: {
    display: 'flex',
    gap: '6px',
    justifyContent: 'center',
    alignItems: 'flex-start',
    '--bm-base': 'color-mix(in srgb,var(--label) 11%,var(--surface))',
  },
  bmV: {
    flex: '1',
    minWidth: '0',
    height: 'auto',
    maxHeight: 'min(46vh,340px)',
  },
  bmPh: { height: '200px' },
  /* holds the space while the geometry loads */
  /* The thumbnail beside a routine's name (components/MiniBodyMap.tsx): front and back, row height. */
  bmMiniWrap: {
    flex: 'none',
    display: 'flex',
  },
  bodymapBmMini: {
    gap: '2px',
    '--bm-base': 'color-mix(in srgb,var(--label) 26%,var(--surface))',
  },
  bodymapBmMiniBmV: {
    flex: 'none',
    height: '46px',
    width: 'auto',
    maxHeight: 'none',
  },
  bodymapBmMiniBmPh: {
    height: '46px',
    width: '44px',
  },
  bodymapBmMiniBmSil: { fill: 'color-mix(in srgb,var(--label) 34%,var(--surface))' },
  bodymapBmMiniBmVPath: { strokeWidth: '3' },
  /* The live session's body (#670, components/SessionMuscles.jsx): at the end of the exercise
     chips, and no taller than their 37px row, so it moves nothing in any layout. */
  iconbtnWhdrMap: {
    width: 'auto',
    height: '32px',
    padding: '0 2px',
    borderRadius: '10px',
  },
  wchipsRowWchips: {
    flex: '1',
    minWidth: '0',
  },
  whdrMapBodymapBmMini: { gap: '1px' },
  whdrMapBmMiniBmV: { height: '30px' },
  whdrMapBmMiniBmPh: {
    height: '30px',
    width: '29px',
  },
  /* Still to come is a whisper of the accent, so the worked muscles (l3, l4) stand out from it. */
  bmSessionBmML1: { fill: 'color-mix(in srgb,var(--acc) 20%,var(--bm-base))' },
  smLegendHmCL1: {
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--acc) 20%,var(--surface-2))',
      'linear-gradient(var(--acc-soft),var(--acc-soft)),var(--surface-2)',
    ),
  },
  mrowVSess: {
    minWidth: '64px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  smLegend: {
    justifyContent: 'center',
    gap: '6px',
    margin: '10px 0 6px',
  },
  smLegendHmCFirstChild: { marginInlineStart: '8px' },
  bmSil: { fill: 'color-mix(in srgb,var(--label) 18%,var(--surface))' },
  bmM: {
    fill: 'var(--bm-base)',
    transition: 'fill var(--med) var(--ease)',
  },
  bmML1: { fill: 'color-mix(in srgb,var(--acc) 32%,var(--bm-base))' },
  bmML2: { fill: 'color-mix(in srgb,var(--acc) 56%,var(--bm-base))' },
  bmML3: { fill: 'color-mix(in srgb,var(--acc) 78%,var(--bm-base))' },
  bmML4: { fill: 'var(--acc)' },
  /* Fatigue view: attention ramp - fatigued muscles highlighted (owner tweak 2026-08-06) */
  hmFatigueBmML4: { fill: 'var(--red)' },
  hmFatigueBmML3: { fill: 'var(--orange)' },
  hmFatigueBmML2: { fill: 'var(--yellow)' },
  hmFatigueBmML1: { fill: 'color-mix(in srgb,var(--yellow) 32%,var(--bm-base))' },
  /* Safari before 16.2 (the iOS app goes back to 15.5) has no color-mix(). Most declarations that
     mix have a plain one in front of them for it (color-mix-fallback.test.js keeps it that way), but
     two kinds cannot: a custom property (the mixed one parses, then fails where it is used) and a
     fill or a color, whose plain twin the CSS minifier drops as a duplicate. Those get their
     stand-ins here, after the rules they stand in for; lib/accent.ts sets the accent's tints exactly. */
  rule: {
    '--acc-soft': 'var(--label-4)',
    '--acc-line': 'var(--label-3)',
  },
  bodymap2: { '--bm-base': 'var(--surface-2)' },
  bodymapBmMini2: { '--bm-base': 'var(--surface-3)' },
  bodymapBmMiniBmSil2: { fill: 'var(--surface-3)' },
  bmSessionBmML12: { fill: 'var(--acc-soft)' },
  bmSil2: { fill: 'var(--surface-3)' },
  bmML12: { fill: 'var(--acc-line)' },
  bmML22: { fill: 'var(--acc)' },
  bmML32: { fill: 'var(--acc)' },
  hmFatigueBmML12: { fill: 'rgba(255,214,10,0.32)' },
  hmFatigueHmCL4: { background: 'var(--red)' },
  hmFatigueHmCL3: { background: 'var(--orange)' },
  hmFatigueHmCL2: { background: 'var(--yellow)' },
  /* Strength view: top band pops gold (owner tweak 2026-08-06) */
  hmStrengthBmML4: {
    fill: 'var(--yellow)',
    filter: 'drop-shadow(0 0 1.5px var(--yellow))',
  },
  hmStrengthHmCL4: { background: 'var(--yellow)' },
  bmMSel: {
    stroke: 'var(--label)',
    strokeWidth: '7',
  },
  bodymapTappableBmM: { cursor: 'pointer' },
  bodymapTappableBmMFocusVisible: {
    outline: 'none',
    stroke: 'var(--label)',
    strokeWidth: '7',
    filter: 'drop-shadow(0 0 2px var(--surface))',
  },
  /* A hairline in the surface colour separates neighbouring muscles; the artwork has no
     outline path of its own, so without this the body reads as one flat blob. */
  bmVPath: {
    stroke: 'var(--surface)',
    strokeWidth: '2.5',
    strokeLinejoin: 'round',
  },
  mrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '5px 0',
  },
  mrowNm: {
    flex: '1',
    minWidth: '0',
    fontSize: '.875rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  mrowBar: {
    width: '74px',
    height: '5px',
    borderRadius: '3px',
    background: 'var(--surface-2)',
    flex: 'none',
    overflow: 'hidden',
  },
  mrowBarI: {
    display: 'block',
    height: '100%',
    background: 'var(--acc)',
    borderRadius: '3px',
  },
  mrowV: {
    fontSize: 'var(--fs-caption)',
    color: 'var(--label-2)',
    minWidth: '52px',
    textAlign: 'end',
    flex: 'none',
  },
  /* The Week view's "done/planned · %" (#573): wider than a set count, and as wide on every row, so
     the bars line up the way they do in 30d, 90d and All. coach.css has a `.cmp` of its own (the
     Coach's comparison rows) with a rule line and padding, loaded on every page: reset both here. */
  mrowVCmp: {
    minWidth: '92px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    borderTop: 'none',
    padding: '0',
  },
  /* Selected-muscle fatigue detail: the legend's three bands as one bar, the value above
     its marker, the 0–100% endpoints under it and each zone named beneath itself. Ready is
     the map's unshaded base, so the left zone stays neutral; margins leave room for the
     value bubble above the bar. */
  fbarwrap: {
    position: 'relative',
    height: '8px',
    marginTop: '20px',
  },
  fbarZone: { height: '100%' },
  fbarZoneReady: {
    width: '25%',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--label) 14%,var(--surface-2))', 'var(--surface-3)'),
  },
  fbarZoneRecovering: {
    width: '25%',
    background: 'var(--yellow)',
  },
  fbarZoneFatigued: {
    width: '50%',
    background: 'var(--red)',
  },
  fbarwrapKnob: {
    position: 'absolute',
    top: '-3px',
    bottom: '-3px',
    width: '3px',
    borderRadius: '2px',
    background: 'var(--label)',
    boxShadow: '0 0 0 1.5px var(--surface)',
    pointerEvents: 'none',
  },
  fbarwrapFval: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: '3px',
    transform: 'translateX(-50%)',
    fontSize: 'var(--fs-caption2)',
    fontWeight: '600',
    color: 'var(--label)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  fbarwrapFvalRtl: { transform: 'translateX(50%)' },
  /* A zone is a quarter of the bar, 64px on a 320px phone: "Восстанавливается" or "En
     recuperación" don't fit and were cut to "Восстанав…". A name may spill past its zone instead,
     centred on it, and Ready starts at the bar's start so the middle one has room on both sides. */
  fzonesZ: {
    display: 'flex',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
  },
  fzonesZReady: { justifyContent: 'flex-start' },
  fzonesZReady2: { width: '25%' },
  fzonesZRecovering: { width: '25%' },
  fzonesZFatigued: { width: '50%' },
  /* A headline number inside a card — tile weight without a tile around it, for the pair of
     readings at the top of the effort card. */
  mchips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginTop: '4px',
  },
  /* The import summary's "Check and choose" (components/ImportChoices.jsx, #931 #849). Closed it is
     one row like a menu item; open, the dates, two switches and one row per exercise name. */
  impChoicesH: { color: 'var(--label)' },
  impChoicesHTtSs: { display: 'block' },
  impDates: {
    gap: '8px',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  impDatesTimefDatef: {
    margin: '0',
    minHeight: '44px',
  },
  impSwitch: {
    gap: '12px',
    padding: '8px 2px',
    fontSize: 'var(--fs-callout)',
  },
  impNames: { gap: '6px' },
  impName: { minHeight: '56px' },
  impNameIsOffItemOpen: { opacity: '.5' },
  impNameImpSets: {
    flex: 'none',
    fontVariantNumeric: 'tabular-nums',
  },
  impPick: {
    marginInlineStart: '6px',
    verticalAlign: '1px',
  },
  mchip: {
    fontSize: 'var(--fs-caption)',
    padding: '4px 9px',
    borderRadius: '99px',
    background: 'var(--surface-2)',
    color: 'var(--label-2)',
  },
  /* Untrained muscles are an invitation, not an alarm (stats redesign): the chip in the quiet fill
     with the full ink, as any other chip; the words say what it is. */
  mchipMiss: {
    background: 'var(--surface-2)',
    color: 'var(--label)',
  },
  mchipButton: {
    border: 'none',
    font: 'inherit',
    fontSize: 'var(--fs-caption)',
    cursor: 'pointer',
  },
  /* "Exercises ›" on an untrained muscle picked on the map (#553), at the end of its row. On a
     narrow phone the row has no room for it (the name shrank to nothing at 320 and 360px, and the
     Russian chip poked out of the card), so it wraps to a line of its own, still at the end; the
     name keeps enough width to be read. The ::after stretches the tap area to 33px without making
     the chip look any bigger. */
  mchipMfind: {
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
    paddingInlineEnd: '6px',
    position: 'relative',
  },
  mchipMfindAfter: {
    content: '""',
    position: 'absolute',
    inset: '-5px 0',
  },
  mrowHasFind: {
    flexWrap: 'wrap',
    rowGap: '4px',
  },
  mrowHasFindNm: {
    flexBasis: '0',
    minWidth: '64px',
  },
  mrowHasFindMfind: { marginInlineStart: 'auto' },
})

export const selectors = [
  [994, ['.bodymap', selectorStyles.bodymap, true]],
  [995, ['.bm-v', selectorStyles.bmV]],
  [996, ['.bm-ph', selectorStyles.bmPh]],
  [997, ['.bm-mini-wrap', selectorStyles.bmMiniWrap]],
  [998, ['.bodymap.bm-mini', selectorStyles.bodymapBmMini]],
  [999, ['.bodymap.bm-mini .bm-v', selectorStyles.bodymapBmMiniBmV]],
  [1000, ['.bodymap.bm-mini .bm-ph', selectorStyles.bodymapBmMiniBmPh]],
  [1001, ['.bodymap.bm-mini .bm-sil', selectorStyles.bodymapBmMiniBmSil]],
  [1002, ['.bodymap.bm-mini .bm-v path', selectorStyles.bodymapBmMiniBmVPath]],
  [1003, ['.iconbtn.whdr-map', selectorStyles.iconbtnWhdrMap]],
  [1004, ['.wchips-row>.wchips', selectorStyles.wchipsRowWchips]],
  [1005, ['.whdr-map .bodymap.bm-mini', selectorStyles.whdrMapBodymapBmMini]],
  [1006, ['.whdr-map .bodymap.bm-mini .bm-v', selectorStyles.whdrMapBmMiniBmV]],
  [1007, ['.whdr-map .bodymap.bm-mini .bm-ph', selectorStyles.whdrMapBmMiniBmPh]],
  [1008, ['.bm-session .bm-m.l1', selectorStyles.bmSessionBmML1]],
  [1009, ['.sm-legend .hm-c.l1', selectorStyles.smLegendHmCL1]],
  [1010, ['.mrow .v.sess', selectorStyles.mrowVSess]],
  [1011, ['.sm-legend', selectorStyles.smLegend]],
  [1012, ['.sm-legend .hm-c:not(:first-child)', selectorStyles.smLegendHmCFirstChild]],
  [1013, ['.bm-sil', selectorStyles.bmSil]],
  [1014, ['.bm-m', selectorStyles.bmM]],
  [1015, ['.bm-m.l1', selectorStyles.bmML1]],
  [1016, ['.bm-m.l2', selectorStyles.bmML2]],
  [1017, ['.bm-m.l3', selectorStyles.bmML3]],
  [1018, ['.bm-m.l4', selectorStyles.bmML4]],
  [1019, ['.hm-fatigue .bm-m.l4', selectorStyles.hmFatigueBmML4]],
  [1020, ['.hm-fatigue .bm-m.l3', selectorStyles.hmFatigueBmML3]],
  [1021, ['.hm-fatigue .bm-m.l2', selectorStyles.hmFatigueBmML2]],
  [1022, ['.hm-fatigue .bm-m.l1', selectorStyles.hmFatigueBmML1]],
  [
    1023,
    [
      '@supports not (color: color-mix(in srgb, red 50%, blue))',
      [
        [':root', selectorStyles.rule],
        ['.bodymap', selectorStyles.bodymap2],
        ['.bodymap.bm-mini', selectorStyles.bodymapBmMini2],
        ['.bodymap.bm-mini .bm-sil', selectorStyles.bodymapBmMiniBmSil2],
        ['.bm-session .bm-m.l1', selectorStyles.bmSessionBmML12],
        ['.bm-sil', selectorStyles.bmSil2],
        ['.bm-m.l1', selectorStyles.bmML12],
        ['.bm-m.l2', selectorStyles.bmML22],
        ['.bm-m.l3', selectorStyles.bmML32],
        ['.hm-fatigue .bm-m.l1', selectorStyles.hmFatigueBmML12],
      ],
      true,
    ],
  ],
  [1024, ['.hm-fatigue .hm-c.l4', selectorStyles.hmFatigueHmCL4]],
  [1025, ['.hm-fatigue .hm-c.l3', selectorStyles.hmFatigueHmCL3]],
  [1026, ['.hm-fatigue .hm-c.l2', selectorStyles.hmFatigueHmCL2]],
  [1027, ['.hm-strength .bm-m.l4', selectorStyles.hmStrengthBmML4]],
  [1028, ['.hm-strength .hm-c.l4', selectorStyles.hmStrengthHmCL4]],
  [1029, ['.bm-m.sel', selectorStyles.bmMSel]],
  [1030, ['.bodymap.tappable .bm-m', selectorStyles.bodymapTappableBmM]],
  [1031, ['.bodymap.tappable .bm-m:focus-visible', selectorStyles.bodymapTappableBmMFocusVisible]],
  [1032, ['.bm-v path', selectorStyles.bmVPath]],
  [1033, ['.mrow', selectorStyles.mrow]],
  [1034, ['.mrow .nm', selectorStyles.mrowNm]],
  [1035, ['.mrow .bar', selectorStyles.mrowBar]],
  [1036, ['.mrow .bar i', selectorStyles.mrowBarI]],
  [1037, ['.mrow .v', selectorStyles.mrowV]],
  [1038, ['.mrow .v.cmp', selectorStyles.mrowVCmp]],
  [1039, ['.fbarwrap', selectorStyles.fbarwrap]],
  [1040, ['.fbar .zone', selectorStyles.fbarZone]],
  [1041, ['.fbar .zone.ready', selectorStyles.fbarZoneReady]],
  [1042, ['.fbar .zone.recovering', selectorStyles.fbarZoneRecovering]],
  [1043, ['.fbar .zone.fatigued', selectorStyles.fbarZoneFatigued]],
  [1044, ['.fbarwrap .knob', selectorStyles.fbarwrapKnob]],
  [1045, ['.fbarwrap .fval', selectorStyles.fbarwrapFval]],
  [1046, ['[dir="rtl"] .fbarwrap .fval', selectorStyles.fbarwrapFvalRtl]],
  [1047, ['.fzones .z', selectorStyles.fzonesZ]],
  [1048, ['.fzones .z.ready', selectorStyles.fzonesZReady]],
  [1049, ['.fzones .z.ready', selectorStyles.fzonesZReady2]],
  [1050, ['.fzones .z.recovering', selectorStyles.fzonesZRecovering]],
  [1051, ['.fzones .z.fatigued', selectorStyles.fzonesZFatigued]],
  [1052, ['.mchips', selectorStyles.mchips]],
  [1053, ['.imp-choices-h', selectorStyles.impChoicesH]],
  [1054, ['.imp-choices-h .tt,.imp-choices-h .ss', selectorStyles.impChoicesHTtSs]],
  [1055, ['.imp-dates', selectorStyles.impDates]],
  [1056, ['.imp-dates .timef.datef', selectorStyles.impDatesTimefDatef]],
  [1057, ['.imp-switch', selectorStyles.impSwitch]],
  [1058, ['.imp-names', selectorStyles.impNames]],
  [1059, ['.imp-name', selectorStyles.impName]],
  [1060, ['.imp-name.is-off .item-open', selectorStyles.impNameIsOffItemOpen]],
  [1061, ['.imp-name .imp-sets', selectorStyles.impNameImpSets]],
  [1062, ['.imp-pick', selectorStyles.impPick]],
  [1063, ['.mchip', selectorStyles.mchip]],
  [1064, ['.mchip.miss', selectorStyles.mchipMiss]],
  [1065, ['button.mchip', selectorStyles.mchipButton]],
  [1066, ['.mchip.mfind', selectorStyles.mchipMfind]],
  [1067, ['.mchip.mfind::after', selectorStyles.mchipMfindAfter]],
  [1068, ['.mrow.has-find', selectorStyles.mrowHasFind]],
  [1069, ['.mrow.has-find .nm', selectorStyles.mrowHasFindNm]],
  [1070, ['.mrow.has-find .mfind', selectorStyles.mrowHasFindMfind]],
]
