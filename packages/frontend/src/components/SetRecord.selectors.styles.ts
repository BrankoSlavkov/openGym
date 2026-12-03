import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* Records on the set (lib/set-records.js, components/SetRecord.solid.tsx). The trophy line arrives once,
     the moment the set is ticked: a short rise from just under full size, then it sits still. Rare
     enough to earn a little motion; reduced motion keeps only the fade. The hint before a set is
     quieter still, the same size and colour as the plan line. */
  setrec: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    minHeight: '24px',
    margin: '0 0 2px',
    paddingInline: '32px 4px',
    fontSize: 'var(--fs-caption)',
    lineHeight: '1.3',
    color: 'var(--label-2)',
    animation: 'setrec-in var(--med) var(--ease) both',
  },
  setrecIcn: {
    flex: 'none',
    fontSize: 'var(--fs-footnote)',
    color: 'var(--gold-ink)',
    animation: 'setrec-pop 360ms var(--ease) both',
  },
  setrecB: {
    color: 'var(--gold-ink)',
    fontWeight: '600',
  },
  setrecSpan: { minWidth: '0' },
  setrecHint: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    minHeight: '22px',
    margin: '0 0 2px',
    paddingInline: '32px 4px',
    fontSize: 'var(--fs-caption)',
    lineHeight: '1.3',
    color: 'var(--label-2)',
  },
  setrecHintIcn: {
    flex: 'none',
    fontSize: 'var(--fs-caption)',
    opacity: '.8',
  },
  /* --- PR badge --- */
  pr: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    background: stylex.firstThatWorks('color-mix(in srgb,var(--yellow) 18%,transparent)', 'rgba(255,214,10,0.18)'),
    color: 'var(--gold-ink)',
    borderRadius: '6px',
    padding: '3px 8px',
    fontSize: 'var(--fs-caption)',
    fontWeight: '500',
  },
  prIcn: { fontSize: 'var(--fs-footnote)' },
})

export const selectors = [
  [735, ['.setrec', selectorStyles.setrec, true]],
  [736, ['.setrec .icn', selectorStyles.setrecIcn]],
  [737, ['.setrec b', selectorStyles.setrecB]],
  [738, ['.setrec span', selectorStyles.setrecSpan]],
  [739, ['.setrec-hint', selectorStyles.setrecHint]],
  [740, ['.setrec-hint .icn', selectorStyles.setrecHintIcn]],
  [1223, ['.pr', selectorStyles.pr, true]],
  [1224, ['.pr .icn', selectorStyles.prIcn]],
]
