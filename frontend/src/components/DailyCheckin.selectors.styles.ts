import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Daily form (v1.4.5, gm-insights): the check-in sheet before a workout (components/DailyCheckin.jsx)
     and the card in Stats (components/DailyFormCard.jsx). The scale is five equal pips in a tone-step
     track; the chosen one takes the accent. No borders, the surfaces step in tone. */
  dfcSub: {
    margin: '-2px 0 14px',
    lineHeight: '1.45',
  },
  dfcQIcoSvg: {
    width: '18px',
    height: '18px',
    color: 'var(--label-2)',
  },
  dfcPip: {
    minHeight: '44px',
    border: '0',
    borderRadius: '9px',
    background: 'transparent',
    color: 'var(--label-2)',
    font: 'inherit',
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    transition:
      'background-color var(--fast,160ms) var(--ease,ease-out),color var(--fast,160ms) var(--ease,ease-out),transform 120ms ease-out',
    touchAction: 'manipulation',
  },
  dfcPipActive: { transform: 'scale(.95)' },
  dfcPipOn: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  dfcPipFocusVisible: {
    outline: '2px solid var(--acc)',
    outlineOffset: '2px',
  },
  dfcEndsSpanLastChild: { textAlign: 'end' },
  dfcLightSegInline: {
    marginInlineStart: '0',
    width: '100%',
  },
  dfcIn: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '11px 14px',
  },
  dfcIn2: { boxShadow: 'inset 0 .5px 0 var(--sep)' },
  dfcInV: {
    flex: 'none',
    fontSize: 'var(--fs-title3)',
    fontWeight: '600',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--label)',
  },
  dfcInVUp: { color: 'var(--green-ink)' },
  dfcNote: {
    marginTop: '10px',
    lineHeight: '1.45',
  },
  dfcPipReducedMotion: { transition: 'background-color 120ms ease,color 120ms ease' },
  dfcPipActiveReducedMotion: { transform: 'none' },
  exnote: {
    background: 'var(--surface)',
    borderRadius: 'var(--r)',
    padding: '13px 15px',
    lineHeight: '1.45',
    whiteSpace: 'pre-wrap',
    fontSize: 'var(--fs-subhead)',
    marginBottom: '10px',
    color: 'var(--label-2)',
  },
})

export const selectors = [
  [333, ['.dfc-sub', selectorStyles.dfcSub]],
  [334, ['.dfc-q .ico,.dfc-q svg', selectorStyles.dfcQIcoSvg]],
  [335, ['.dfc-pip', selectorStyles.dfcPip, true]],
  [336, ['.dfc-pip:active', selectorStyles.dfcPipActive]],
  [337, ['.dfc-pip.on', selectorStyles.dfcPipOn]],
  [338, ['.dfc-pip:focus-visible', selectorStyles.dfcPipFocusVisible]],
  [339, ['.dfc-ends span:last-child', selectorStyles.dfcEndsSpanLastChild]],
  [341, ['.dfc-light .seg-inline', selectorStyles.dfcLightSegInline]],
  [346, ['.dfc-in', selectorStyles.dfcIn]],
  [347, ['.dfc-in+.dfc-in', selectorStyles.dfcIn2]],
  [348, ['.dfc-in-v', selectorStyles.dfcInV]],
  [349, ['.dfc-in-v.up', selectorStyles.dfcInVUp]],
  [350, ['.dfc-note', selectorStyles.dfcNote]],
  [
    351,
    [
      '@media (prefers-reduced-motion:reduce)',
      [
        ['.dfc-pip', selectorStyles.dfcPipReducedMotion],
        ['.dfc-pip:active', selectorStyles.dfcPipActiveReducedMotion],
      ],
    ],
  ],
  [352, ['.exnote', selectorStyles.exnote, true]],
]
