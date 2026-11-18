import * as stylex from '@stylexjs/stylex'

const solid = '@media (prefers-reduced-transparency: reduce)'
const noBlur = '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'

export const bannerStyles = stylex.create({
  bar: {
    position: 'fixed',
    insetInline: 0,
    top: 0,
    zIndex: 45,
    padding: 'var(--sat) var(--pad) 0',
    background: {
      default: stylex.firstThatWorks('color-mix(in srgb,var(--bg) 94%,transparent)', 'var(--bg)'),
      [solid]: 'var(--bg)',
      [noBlur]: 'var(--bg)',
    },
    backdropFilter: { default: 'saturate(180%) blur(10px)', [solid]: 'none' },
    WebkitBackdropFilter: { default: 'saturate(180%) blur(10px)', [solid]: 'none' },
  },
  row: {
    maxWidth: { default: 560, '@media (min-width: 1000px)': 640 },
    margin: '0 auto',
    padding: '6px 0',
  },
  quietRow: { padding: '2px 0 4px', display: 'flex', alignItems: 'center', gap: 2 },
  line: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: '100%',
    textAlign: 'start',
    minHeight: 34,
    paddingBlock: 6,
    paddingInline: '12px 8px',
    borderRadius: 'var(--r)',
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--yellow) 16%,var(--surface))',
      'linear-gradient(rgba(255,214,10,.16),rgba(255,214,10,.16)),var(--surface)',
    ),
    color: 'var(--label)',
    fontSize: 'var(--fs-footnote)',
    lineHeight: 1.3,
  },
  offlineLine: {
    background: stylex.firstThatWorks('color-mix(in srgb,var(--label-3) 18%,var(--surface))', 'var(--surface)'),
  },
  errorLine: {
    background: stylex.firstThatWorks(
      'color-mix(in srgb,var(--red) 16%,var(--surface))',
      'linear-gradient(rgba(255,69,58,.16),rgba(255,69,58,.16)),var(--surface)',
    ),
  },
  quietLine: {
    minHeight: 26,
    paddingBlock: 2,
    paddingInline: '4px 2px',
    background: 'none',
    color: 'var(--label-2)',
    fontSize: 'var(--fs-caption)',
    gap: 6,
  },
  actionLine: {
    position: { default: 'relative', '::before': 'absolute' },
    content: { default: null, '::before': '""' },
    inset: { default: null, '::before': '-5px 0' },
    filter: { default: null, ':active': 'brightness(1.12)' },
  },
  icon: { fontSize: 'var(--fs-callout)', color: 'var(--label-2)' },
  errorIcon: { color: 'var(--red)' },
  quietIcon: { fontSize: 'var(--fs-footnote)', color: 'var(--label-3)' },
  label: {
    flex: 'none',
    padding: '4px 10px',
    borderRadius: 99,
    background: { default: 'var(--surface-3)', [stylex.when.ancestor(':root[data-theme="light"]')]: 'var(--surface)' },
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  quietLabel: {
    padding: '2px 9px',
    fontSize: 'var(--fs-caption)',
    color: {
      default: 'var(--acc-ink)',
      [stylex.when.ancestor(':root[data-theme="light"]')]: stylex.firstThatWorks(
        'color-mix(in srgb,var(--acc-ink) 80%,#000)',
        'var(--acc-ink)',
      ),
    },
    background: 'var(--acc-soft)',
  },
  close: {
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: 26,
    height: 26,
    borderRadius: 99,
    color: 'var(--label-3)',
    fontSize: 'var(--fs-caption)',
    background: { default: null, ':active': 'var(--surface-2)' },
    position: { default: 'relative', '::before': 'absolute' },
    content: { default: null, '::before': '""' },
    insetBlock: { default: null, '::before': '-9px' },
    insetInline: { default: null, '::before': '-2px calc(-1 * var(--pad))' },
  },
  message: { flex: 1, minWidth: 0, overflowWrap: 'break-word' },
})
