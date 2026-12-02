/** @jsxImportSource @solidjs/web */
// The RepLedger logo in Solid (the React one went with Login, A5): the mark (five plain rectangles on a
// 352×174 grid, square corners, brand green) and the lockup (mark, then "Rep" plus "Ledger" in brand
// green). Brand colours, not the accent: the accent is the user's, the logo is not. Never mirrored in RTL.
import * as stylex from '@stylexjs/stylex'
import { For, merge } from 'solid-js'
import { dynamic, type JSX } from '@solidjs/web'
import { RECTS, styles } from './brand-logo.styles.ts'

const markClass = stylex.attrs(styles.mark).class ?? ''
const lockupClass = stylex.attrs(styles.lockup).class ?? ''

const Rects = () => <For each={RECTS}>{([x, y, w, h]) => <rect x={x} y={y} width={w} height={h} />}</For>

/** The mark alone, `height` px high (width follows, 352:174). `color` only for a one-colour use. */
export function BrandMark(props: { height?: number; color?: string; class?: string; style?: JSX.CSSProperties }) {
  const p = merge({ height: 24, color: '#a3e635' }, props)
  return (
    <svg
      class={[markClass, p.class]}
      viewBox="80 169 352 174"
      width={(p.height * 352) / 174}
      height={p.height}
      fill={p.color}
      aria-hidden="true"
      {...({ focusable: 'false' } as Record<string, string>)}
      style={p.style}
    >
      <Rects />
    </svg>
  )
}

/**
 * The lockup at `size` px type: mark 1.07× the type high, a gap of 0.2×, the mark's middle at
 * 0.36× above the baseline (opengym-logo-dark.svg). "Rep" follows the theme.
 */
export default function BrandLogo(props: { size?: number; as?: string; class?: string; style?: JSX.CSSProperties }) {
  const p = merge({ size: 34, as: 'span' }, props)
  const Tag = dynamic(() => p.as)
  return (
    <Tag class={[lockupClass, p.class]} dir="ltr" style={{ 'font-size': p.size + 'px', ...p.style }}>
      <svg
        {...stylex.attrs(styles.lockupMark)}
        viewBox="80 169 352 174"
        aria-hidden="true"
        {...({ focusable: 'false' } as Record<string, string>)}
      >
        <Rects />
      </svg>
      <span {...stylex.attrs(styles.open)}>Rep</span>
      <span {...stylex.attrs(styles.gym)}>Ledger</span>
    </Tag>
  )
}
