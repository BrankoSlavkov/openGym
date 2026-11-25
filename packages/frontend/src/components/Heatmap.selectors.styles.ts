import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* left/top are written by LineChart after measuring the label, so it can never be
     pushed under the `.chart` clip at either edge — hence no offset here. */
  /* --- activity heatmap --- */
  hmWrap: {
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    paddingBottom: '2px',
  },
  hmWrap2: { display: 'none' },
  /* Month names and the legend are read, not decoration: --label-3 was 1.7:1 on a light card (QA 1.4.5). */
  hmMonthsSpan: {
    flex: 'none',
    width: '14px',
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-2)',
    whiteSpace: 'nowrap',
    overflow: 'visible',
  },
  hmDaysSpan: {
    height: '11px',
    fontSize: '.625rem',
    color: 'var(--label-2)',
    lineHeight: '11px',
  },
  hmC: {
    width: '11px',
    height: '11px',
    borderRadius: '3px',
    background: 'var(--surface-2)',
    flex: 'none',
  },
  hmCL1: {
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--acc) 30%,var(--surface-2))',
      'linear-gradient(var(--acc-line),var(--acc-line)),var(--surface-2)',
    ),
  },
  hmCL2: { background: stylex.firstThatWorks('color-mix(in srgb,var(--acc) 55%,var(--surface-2))', 'var(--acc)') },
  hmCL3: { background: stylex.firstThatWorks('color-mix(in srgb,var(--acc) 78%,var(--surface-2))', 'var(--acc)') },
  hmCL4: { background: 'var(--acc)' },
  hmCToday: { boxShadow: '0 0 0 1.5px var(--acc)' },
  hmCFuture: { opacity: '.3' },
  hmCNoted: { boxShadow: 'inset 0 0 0 1.5px var(--indigo)' },
  hmLegend: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    justifyContent: 'flex-end',
    marginTop: '9px',
    fontSize: 'var(--fs-caption2)',
    color: 'var(--label-2)',
  },
  hmLegendHmC: {
    width: '10px',
    height: '10px',
  },
})

export const selectors = [
  [931, ['.hm-wrap', selectorStyles.hmWrap]],
  [932, ['.hm-wrap::-webkit-scrollbar', selectorStyles.hmWrap2]],
  [933, ['.hm-months span', selectorStyles.hmMonthsSpan]],
  [934, ['.hm-days span', selectorStyles.hmDaysSpan]],
  [935, ['.hm-c', selectorStyles.hmC]],
  [936, ['.hm-c.l1', selectorStyles.hmCL1]],
  [937, ['.hm-c.l2', selectorStyles.hmCL2]],
  [938, ['.hm-c.l3', selectorStyles.hmCL3]],
  [939, ['.hm-c.l4', selectorStyles.hmCL4]],
  [940, ['.hm-c.today', selectorStyles.hmCToday]],
  [941, ['.hm-c.future', selectorStyles.hmCFuture]],
  [942, ['.hm-c.noted', selectorStyles.hmCNoted]],
  [943, ['.hm-legend', selectorStyles.hmLegend, true]],
  [944, ['.hm-legend .hm-c', selectorStyles.hmLegendHmC]],
]
