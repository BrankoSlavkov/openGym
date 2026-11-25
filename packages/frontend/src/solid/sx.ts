// The Solid side of lib/sx.ts (migration-plan.md). `sx(legacy, ...styles)` gives the attributes of
// StyleX styles, `class` and `style`, with plain class names in front: for elements that still wear
// a shared index.css class (or one a test or a selector elsewhere looks for) while their look is
// StyleX. Spread it: <div {...sx('card', styles.root)} />.
import * as stylex from '@stylexjs/stylex'
import type { StyleXStyles } from '@stylexjs/stylex'

type Legacy = string | false | null | undefined
type Style = StyleXStyles | false | null | undefined

export function sx(legacy: Legacy | Legacy[], ...styles: Style[]): { class: string; style?: string } {
  const attrs = stylex.attrs(...styles)
  const names = (Array.isArray(legacy) ? legacy : [legacy]).filter(Boolean)
  if (attrs.class) names.push(attrs.class)
  return attrs.style ? { class: names.join(' '), style: attrs.style } : { class: names.join(' ') }
}
