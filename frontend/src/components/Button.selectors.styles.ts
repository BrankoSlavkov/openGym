import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* -------------------------------------------------------------- buttons -- */
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    width: '100%',
    padding: '14px 18px',
    borderRadius: 'var(--r)',
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    letterSpacing: '-.012em',
    background: 'var(--surface-2)',
    color: 'var(--label)',
    transition: 'transform var(--fast) var(--ease),background var(--fast),opacity var(--fast)',
  },
  btnIcn: { fontSize: '1.1875rem' },
  btnActive: { transform: 'scale(var(--press-scale))' },
  btnPrimary: {
    background: 'var(--acc)',
    color: 'var(--on-acc)',
  },
  btnPrimaryActive: { background: 'var(--acc-2)' },
  btnTinted: {
    background: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
  },
  btnDanger: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--red) 15%,transparent)', 'rgba(255,69,58,0.15)'),
    color: 'var(--red)',
  },
  btnGhostPlain: {
    background: 'none',
    color: 'var(--acc-ink)',
    fontWeight: '400',
  },
  /* a ghost or plain button is a control: it scales like the others, no fill flash (P13) */
  /* The quiet text button: Cancel and Done under a sheet's main button, "Lost access?" and "Continue
     without account" under sign-in, "Finish workout early". Every one of them is written ghost + dim,
     but .btn.ghost outranked .dim, so they all came out in the accent, as loud as the action above
     them. Secondary grey, not the tertiary .dim: these are still words to read (design review 1.4.5). */
  btnDimPlain: { color: 'var(--label-2)' },
  btnGhostDim: { textWrap: 'balance' },
  /* no lone last word: "Übungen" under "Training vorzeitig beenden" */
  btnSm: {
    padding: '8px 14px',
    width: 'auto',
    fontSize: 'var(--fs-subhead)',
    borderRadius: 'var(--r-sm)',
    gap: '5px',
  },
  btnSmIcn: { fontSize: 'var(--fs-callout)' },
  btnXs: {
    padding: '5px 10px',
    width: 'auto',
    fontSize: 'var(--fs-footnote)',
    borderRadius: '7px',
    gap: '4px',
  },
  btnDisabled: {
    opacity: '.32',
    pointerEvents: 'none',
  },
  weeklyVolumeToggle: { paddingBlock: '0' },
  weeklyVolumeToggleIcn: { transition: 'transform var(--fast) var(--ease)' },
  weeklyVolumeToggleIcn2: { transform: 'rotate(180deg)' },
})

export const selectors = [
  [160, ['.btn', selectorStyles.btn, true]],
  [161, ['.btn .icn', selectorStyles.btnIcn]],
  [162, ['.btn:active', selectorStyles.btnActive]],
  [163, ['.btn.primary', selectorStyles.btnPrimary]],
  [164, ['.btn.primary:active', selectorStyles.btnPrimaryActive]],
  [165, ['.btn.tinted', selectorStyles.btnTinted]],
  [166, ['.btn.danger', selectorStyles.btnDanger]],
  [167, ['.btn.ghost,.btn.plain', selectorStyles.btnGhostPlain]],
  [168, ['.btn.ghost.dim,.btn.plain.dim', selectorStyles.btnDimPlain]],
  [169, ['.btn.ghost.dim', selectorStyles.btnGhostDim]],
  [170, ['.btn.sm', selectorStyles.btnSm]],
  [171, ['.btn.sm .icn', selectorStyles.btnSmIcn]],
  [172, ['.btn.xs', selectorStyles.btnXs]],
  [173, ['.btn:disabled', selectorStyles.btnDisabled]],
  [174, ['.weekly-volume-toggle', selectorStyles.weeklyVolumeToggle]],
  [175, ['.weekly-volume-toggle .icn', selectorStyles.weeklyVolumeToggleIcn]],
  [176, ['.weekly-volume-toggle[aria-expanded="true"] .icn', selectorStyles.weeklyVolumeToggleIcn2]],
]
