import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* The Library's one filter row (P7): a chosen chip is a neutral fill, --label on --surface-3, so
     the accent is not spent on chrome three times before the first exercise. */
  libFilters: { marginBottom: '10px' },
  libFiltersChipOn: {
    background: 'var(--surface-3)',
    color: 'var(--label)',
  },
  libFiltersIchipIcn: {
    fontSize: 'var(--fs-caption)',
    '--icon-stroke': '2.2',
  },
  libFiltersOnIcn: { color: 'var(--label-2)' },
  libFbtnIcn: {
    fontSize: 'var(--fs-subhead)!important',
    '--icon-stroke': '1.9!important',
  },
  libFsheetChipOn: {
    background: 'var(--surface-3)',
    color: 'var(--label)',
  },
})

export const selectors = [
  [295, ['.lib-filters', selectorStyles.libFilters]],
  [296, ['.lib-filters .chip.on', selectorStyles.libFiltersChipOn]],
  [297, ['.lib-filters .chip.ichip .icn', selectorStyles.libFiltersIchipIcn]],
  [298, ['.lib-filters .chip.on .icn', selectorStyles.libFiltersOnIcn]],
  [299, ['.lib-fbtn .icn', selectorStyles.libFbtnIcn]],
  [301, ['.lib-fsheet .chip.on', selectorStyles.libFsheetChipOn]],
]
