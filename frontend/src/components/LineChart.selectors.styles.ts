import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* --------------------------------------------------------------- charts -- */
  chart: {
    width: '100%',
    overflow: 'hidden',
  },
  chartSvg: {
    display: 'block',
    width: '100%',
    height: 'auto',
  },
  chartI: {
    position: 'relative',
    touchAction: 'pan-y',
  },
})

export const selectors = [
  [928, ['.chart', selectorStyles.chart]],
  [929, ['.chart svg', selectorStyles.chartSvg]],
  [930, ['.chart-i', selectorStyles.chartI]],
]
