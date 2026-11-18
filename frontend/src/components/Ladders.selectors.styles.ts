import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  voiceSldLrowI: { marginTop: '1px' },
  voiceSldLrowM: {
    gap: '4px',
    minWidth: '0',
  },
  voiceSldHLrowV: {
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--label-2)',
  },
  voiceLine: {
    gap: '6px',
    paddingBlock: '8px',
  },
  voiceLineField: {
    flex: '1',
    minWidth: '0',
    background: 'var(--surface-2)',
  },
  voiceRecLrowI: { animation: 'voice-rec-pulse 1.2s var(--ease) infinite alternate' },
  voiceRecPulseFrom: { opacity: '1' },
  voiceRecPulseTo: { opacity: '.55' },
  voiceRecLrowIReducedMotion: { animation: 'none' },
  /* Settings → Look & Home → Text size (components/DisplayRows.tsx): the preview over the choices,
     a set row's three lines in the app's own roles, so it grows exactly as the app does. */
  /* A workout that ended by itself (sheets.jsx AutoEndedNote): on the summary and in History. */
  /* "Still training?" / "Looks like you left the gym" (components/ForgottenPrompt.tsx). */
  fgtH3: { margin: '0 0 6px' },
  fgtS: {
    color: 'var(--label-2)',
    fontSize: 'var(--fs-subhead)',
    lineHeight: '1.35',
    margin: '0 auto 16px',
    maxWidth: '30rem',
  },
  fgtBBtn: { width: '100%' },
  /* Resistance bands (components/Bands.jsx): each chip wears its band's own colour, a dot at rest
     and a tinted fill with a ring of that colour once picked, so the colour is the meaning. */
  bandchips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    margin: '2px 0 8px 32px',
  },
  bandchipsPlan: { marginLeft: '0' },
  chipBand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    boxShadow: 'inset 0 0 0 1px transparent',
  },
  chipBandOnBand: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--band) 22%,var(--surface))', 'var(--surface-3)'),
    boxShadow: 'inset 0 0 0 1.5px var(--band)',
    fontWeight: '600',
  },
  bandchipsChipAdd: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    color: 'var(--acc-ink)',
  },
  bandchipsChipAddSvg: {
    width: '13px',
    height: '13px',
  },
  settag: {
    color: 'var(--tag)',
    fontSize: '.72em',
    marginInlineStart: '3px',
    lineHeight: '1',
    verticalAlign: '.12em',
  },
  wdSetSettag: { marginInlineStart: '6px' },
  settagBig: {
    fontSize: '1.25rem',
    margin: '0',
    verticalAlign: '0',
  },
  chipBandBandLvl: {
    color: 'var(--label-2)',
    fontWeight: '500',
  },
  chipBandBandLvlBefore: {
    content: "'·'",
    marginInlineEnd: '6px',
    color: 'var(--label-3)',
  },
  banddot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    background: 'var(--band)',
    flex: 'none',
    boxShadow: stylex.firstThatWorks(
      'inset 0 0 0 1px color-mix(in srgb,var(--label) 18%,transparent)',
      'inset 0 0 0 1px var(--sep)',
    ),
  },
  banddotBig: {
    width: '16px',
    height: '16px',
  },
  bandswatch: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    background: 'var(--band)',
    boxShadow: stylex.firstThatWorks(
      'inset 0 0 0 1px color-mix(in srgb,var(--label) 18%,transparent)',
      'inset 0 0 0 1px var(--sep)',
    ),
    transition: 'transform var(--fast) var(--ease)',
  },
  bandswatchActive: { transform: 'scale(var(--press-scale))' },
  bandswatchOn: { boxShadow: '0 0 0 2px var(--bg),0 0 0 4px var(--band)' },
  chipBandOnBand2: { background: 'var(--surface-3)' },
})

export const selectors = [
  [1858, ['.voice-sld .lrow-i', selectorStyles.voiceSldLrowI]],
  [1859, ['.voice-sld .lrow-m', selectorStyles.voiceSldLrowM]],
  [1860, ['.voice-sld-h .lrow-v', selectorStyles.voiceSldHLrowV]],
  [1861, ['.voice-line', selectorStyles.voiceLine]],
  [1862, ['.voice-line .field', selectorStyles.voiceLineField]],
  [1863, ['.voice-rec .lrow-i', selectorStyles.voiceRecLrowI]],
  [
    1864,
    [
      '@keyframes voice-rec-pulse',
      [
        ['from', selectorStyles.voiceRecPulseFrom],
        ['to', selectorStyles.voiceRecPulseTo],
      ],
    ],
  ],
  [
    1865,
    ['@media (prefers-reduced-motion:reduce)', [['.voice-rec .lrow-i', selectorStyles.voiceRecLrowIReducedMotion]]],
  ],
  [1867, ['.fgt h3', selectorStyles.fgtH3]],
  [1868, ['.fgt-s', selectorStyles.fgtS]],
  [1869, ['.fgt-b .btn', selectorStyles.fgtBBtn]],
  [1870, ['.bandchips', selectorStyles.bandchips]],
  [1871, ['.bandchips.plan', selectorStyles.bandchipsPlan]],
  [1872, ['.chip.band', selectorStyles.chipBand]],
  [1873, ['.chip.band.on-band', selectorStyles.chipBandOnBand]],
  [1874, ['.bandchips .chip.add', selectorStyles.bandchipsChipAdd]],
  [1875, ['.bandchips .chip.add svg', selectorStyles.bandchipsChipAddSvg]],
  [1876, ['.settag', selectorStyles.settag]],
  [1877, ['.wd-set .settag', selectorStyles.wdSetSettag]],
  [1878, ['.settag.big', selectorStyles.settagBig]],
  [1879, ['.chip.band .band-lvl', selectorStyles.chipBandBandLvl]],
  [1880, ['.chip.band .band-lvl::before', selectorStyles.chipBandBandLvlBefore]],
  [1881, ['.banddot', selectorStyles.banddot]],
  [1882, ['.banddot.big', selectorStyles.banddotBig]],
  [1883, ['.bandswatch', selectorStyles.bandswatch]],
  [1884, ['.bandswatch:active', selectorStyles.bandswatchActive]],
  [1885, ['.bandswatch.on', selectorStyles.bandswatchOn]],
  [
    1886,
    [
      '@supports not (color: color-mix(in srgb, red 50%, blue))',
      [['.chip.band.on-band', selectorStyles.chipBandOnBand2]],
    ],
  ],
]
