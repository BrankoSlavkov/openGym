import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  /* NOTE on every backdrop-filter pair in this file: the -webkit- line comes first and the
     standard property last, which is the order a prefixed/standard pair wants — whichever is
     written last wins in the cascade, and that should be the standard name.
  
     Where backdrop-filter is genuinely unsupported there is no glass either — only the alpha,
     and the page shows through unblurred, which is the worst of both. Older Android WebViews
     never had it, and "reduce transparency" accessibility settings drop it. Those surfaces go
     fully opaque instead. Keep this in sync with the rules above. */
  tabbar: { background: 'var(--bg-el)' },
  tabbarLight: { background: '#f9f9fb' },
  timer: { background: 'var(--surface-raised)' },
  toast: { background: 'var(--surface-2)' },
  /* The setting itself, read directly. The @supports fallback above only fires where backdrop-filter
     is missing; a browser that has it keeps the bars see-through even with Reduce Transparency on.
     Same opaque fills, on every translucent surface. */
  tabbarTrBulkGlStickyReducedTransparency: {
    WebkitBackdropFilter: 'none',
    backdropFilter: 'none',
  },
  ppPillReducedTransparency: {
    WebkitBackdropFilter: 'none',
    backdropFilter: 'none',
    background: 'rgba(0,0,0,.78)',
  },
  trBulkReducedTransparency: { background: 'var(--bg-el)' },
  tabbarReducedTransparency: { background: 'var(--bg-el)' },
  tabbarLightReducedTransparency: { background: '#f9f9fb' },
  timerReducedTransparency: { background: 'var(--surface-raised)' },
  toastReducedTransparency: { background: 'var(--surface-2)' },
  whdrStatsIndexGlStickyReducedTransparency: { background: 'var(--bg)' },
  exmediaGiftoggleMbackReducedTransparency: {
    WebkitBackdropFilter: 'none',
    backdropFilter: 'none',
  },
  exmediaGifhintGiftoggleReducedTransparency: { background: 'rgba(0,0,0,.8)' },
})

export const selectors = [
  [
    197,
    [
      '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px)))',
      [
        ['#tabbar', selectorStyles.tabbar],
        [':root[data-theme="light"] #tabbar', selectorStyles.tabbarLight],
        ['#timer', selectorStyles.timer],
        ['#toast', selectorStyles.toast],
      ],
      true,
    ],
  ],
  [
    198,
    [
      '@media (prefers-reduced-transparency: reduce)',
      [
        [
          '#tabbar,#timer,#toast,.whdr.stick,.stats-index,.tr-bulk,.gl-sticky',
          selectorStyles.tabbarTrBulkGlStickyReducedTransparency,
        ],
        ['.pp-pill', selectorStyles.ppPillReducedTransparency],
        ['.tr-bulk', selectorStyles.trBulkReducedTransparency],
        ['#tabbar', selectorStyles.tabbarReducedTransparency],
        [':root[data-theme="light"] #tabbar', selectorStyles.tabbarLightReducedTransparency],
        ['#timer', selectorStyles.timerReducedTransparency],
        ['#toast', selectorStyles.toastReducedTransparency],
        ['.whdr.stick,.stats-index,.gl-sticky', selectorStyles.whdrStatsIndexGlStickyReducedTransparency],
        ['.exmedia .gifhint,.exmedia .giftoggle,.mback', selectorStyles.exmediaGiftoggleMbackReducedTransparency],
        ['.exmedia .gifhint,.exmedia .giftoggle', selectorStyles.exmediaGifhintGiftoggleReducedTransparency],
      ],
      true,
    ],
  ],
]
