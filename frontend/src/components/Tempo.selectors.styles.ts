import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  tempoStage: {
    display: 'grid',
    placeItems: 'center',
    gap: '2px',
    minHeight: '168px',
    margin: '6px 0 14px',
    padding: '18px 12px',
    borderRadius: '18px',
    background: 'var(--surface-2)',
    textAlign: 'center',
    transition: 'background-color .25s ease',
  },
  tempoStagePhDown: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--blue) 18%,var(--surface-2))', 'var(--surface-2)'),
  },
  tempoStagePhUp: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--green) 20%,var(--surface-2))', 'var(--surface-2)'),
  },
  tempoStagePhBottomPhTop: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--orange) 16%,var(--surface-2))', 'var(--surface-2)'),
  },
})

export const selectors = [
  [1747, ['.tempo-stage', selectorStyles.tempoStage, true]],
  [1748, ['.tempo-stage.ph-down', selectorStyles.tempoStagePhDown]],
  [1749, ['.tempo-stage.ph-up', selectorStyles.tempoStagePhUp]],
  [1750, ['.tempo-stage.ph-bottom,.tempo-stage.ph-top', selectorStyles.tempoStagePhBottomPhTop]],
]
