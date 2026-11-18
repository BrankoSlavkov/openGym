import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --- checkbox --- */
  chkCk: {
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    flex: 'none',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    boxShadow: 'inset 0 0 0 1.8px var(--grey)',
    color: 'transparent',
    transition: 'background var(--fast),box-shadow var(--fast),color var(--fast),transform var(--fast)',
  },
  chkIcn: {
    fontSize: 'var(--fs-callout)',
    '--icon-stroke': '2.6',
  },
  /* 30px is the right look next to a stepper but a poor target: extend the tap area to 44px
     without painting it; the left side stays shorter so a neighbouring button keeps its edge
     (set rows have an 8px gap, so they take the full 7px) */
  chkCkBeforeBefore: {
    content: "''",
    position: 'absolute',
    inset: '-7px -7px -7px -4px',
  },
  setrowChkBefore: { inset: '-7px' },
  chkOn: {
    background: 'var(--acc)',
    boxShadow: 'none',
    color: 'var(--on-acc)',
  },
  chkCkActiveActive: { transform: 'scale(var(--press-scale-sm))' },
  ckSvg: {
    width: '16px',
    height: '16px',
    stroke: 'transparent',
    fill: 'none',
    strokeWidth: '2.6',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    transition: 'stroke var(--fast)',
  },
  ckOn: {
    background: 'var(--acc)',
    boxShadow: 'none',
  },
  ckOnSvg: { stroke: 'var(--on-acc)' },
})

export const selectors = [
  [422, ['.chk,.ck', selectorStyles.chkCk, true]],
  [423, ['.chk .icn', selectorStyles.chkIcn]],
  [424, ['.chk::before,.ck::before', selectorStyles.chkCkBeforeBefore]],
  [425, ['.setrow .chk::before', selectorStyles.setrowChkBefore]],
  [426, ['.chk.on', selectorStyles.chkOn]],
  [427, ['.chk:active,.ck:active', selectorStyles.chkCkActiveActive]],
  [428, ['.ck svg', selectorStyles.ckSvg, true]],
  [429, ['.ck.on', selectorStyles.ckOn]],
  [430, ['.ck.on svg', selectorStyles.ckOnSvg]],
]
