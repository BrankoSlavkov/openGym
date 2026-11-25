import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  cardioBars: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(8,minmax(0,1fr))',
    alignItems: 'end',
    gap: '6px',
    height: '64px',
    marginTop: '12px',
  },
  cardioGoal: {
    position: 'absolute',
    insetInline: '0',
    bottom: 'calc(var(--g,0) * 100%)',
    borderTop: stylex.firstThatWorks(
      '1.5px dashed color-mix(in srgb,var(--label) 35%,transparent)',
      '1.5px dashed var(--sep)',
    ),
    pointerEvents: 'none',
  },
})
