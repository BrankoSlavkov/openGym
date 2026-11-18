import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- RIR/RPE conversion table (effort help sheet) ---
     The two scales only click when you see them side by side, so the numbers get fixed-width
     tabular columns you can read straight down, and the words take whatever is left. Built out
     of the same grouped-list parts as the rest of the app (surface fill, inset hairlines) rather
     than a real <table>, so it inherits the card look and wraps properly on a narrow phone. */
  efftblR: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 14px',
    position: 'relative',
  },
  efftblRBefore: {
    content: "''",
    position: 'absolute',
    insetInlineStart: '14px',
    insetInlineEnd: '0',
    top: '0',
    height: 'var(--hair)',
    background: 'var(--sep)',
  },
  efftblN: {
    width: '36px',
    flex: 'none',
    textAlign: 'center',
    fontSize: 'var(--fs-body)',
    fontWeight: '600',
    letterSpacing: '-.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  efftblF: {
    flex: '1',
    minWidth: '0',
    fontSize: 'var(--fs-subhead)',
    color: 'var(--label-2)',
    lineHeight: '1.3',
  },
  /* the header names the columns without competing with them */
  efftblHd: {
    background: 'var(--surface-2)',
    paddingTop: '8px',
    paddingBottom: '8px',
  },
  efftblNF: {
    fontSize: 'var(--fs-caption2)',
    fontWeight: '600',
    letterSpacing: '.05em',
    textTransform: 'uppercase',
    color: 'var(--label-3)',
  },
  /* the row a working set usually lands on — the anchor the others are read against */
  efftblROn: { background: 'var(--acc-soft)' },
  efftblOnN: { color: 'var(--acc-ink)' },
  efftblOnF: { color: 'var(--label)' },
})

export const selectors = [
  [883, ['.efftbl .r', selectorStyles.efftblR]],
  [884, ['.efftbl .r+.r::before', selectorStyles.efftblRBefore, true]],
  [885, ['.efftbl .n', selectorStyles.efftblN, true]],
  [886, ['.efftbl .f', selectorStyles.efftblF]],
  [887, ['.efftbl .hd', selectorStyles.efftblHd]],
  [888, ['.efftbl .hd .n,.efftbl .hd .f', selectorStyles.efftblNF, true]],
  [889, ['.efftbl .r.on', selectorStyles.efftblROn]],
  [890, ['.efftbl .r.on .n', selectorStyles.efftblOnN]],
  [891, ['.efftbl .r.on .f', selectorStyles.efftblOnF]],
]
