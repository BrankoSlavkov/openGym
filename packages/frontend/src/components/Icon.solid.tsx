/** @jsxImportSource @solidjs/web */
// Icons in Solid (migration-plan.md, S8): Lucide (@lucide/solid) under the app's own icon names
// (icon-lucide.solid.ts), with the app's sizing: `icn` class, 1em square, stroke from --icon-stroke,
// so an icon inherits the text colour and size of whatever it sits in, like the React Icon.
//
//   <Icon name="flame" />            inherits font-size through `1em` sizing
//   <Icon name="flame" size={28} />  an explicit pixel size
//
// A name Lucide has no counterpart for draws openGym's own drawing. No memo needed: a Solid
// component runs once, and only the attributes that read a changed prop update.
import * as stylex from '@stylexjs/stylex'
import { Match, omit, Switch } from 'solid-js'
import { dynamic, type ComponentProps } from '@solidjs/web'
import type { LucideProps } from '@lucide/solid'
import { iconStyles } from './Icon.styles.ts'
import { CUSTOM_ICONS, LUCIDE_ICONS } from './icon-lucide.solid.ts'

export { ICON_NAMES } from './icon-lucide.solid.ts'

export interface IconProps extends Omit<ComponentProps<'svg'>, 'children' | 'class'> {
  name: string
  /** A plain class string: Lucide merges it with its own. */
  class?: string
  size?: number | string
}

const svgClass = stylex.attrs(iconStyles.svg).class ?? ''
// Not in Solid's svg types (an old IE/Edge attribute), kept as the React Icon has it.
const LEGACY = { focusable: 'false' } as Record<string, string>

export default function Icon(props: IconProps) {
  const rest = omit(props, 'name', 'size', 'class', 'style')
  // One stable component that follows the name (Solid 2's dynamic()).
  const Lucide = dynamic(() => LUCIDE_ICONS[props.name])
  const cls = () => 'icn ' + svgClass + (props.class ? ' ' + props.class : '')
  const px = (v: number | string) => (typeof v === 'number' ? v + 'px' : v)
  const style = () =>
    props.size !== undefined
      ? { width: px(props.size), height: px(props.size), ...(typeof props.style === 'object' ? props.style : {}) }
      : props.style
  return (
    <Switch>
      <Match when={LUCIDE_ICONS[props.name]}>
        {() => (
          <Lucide
            {...(rest as LucideProps)}
            {...LEGACY}
            class={cls()}
            data-icon={props.name}
            aria-hidden="true"
            style={style()}
          />
        )}
      </Match>
      <Match when={CUSTOM_ICONS[props.name]}>
        {(markup) => (
          <svg
            {...rest}
            {...LEGACY}
            class={cls()}
            data-icon={props.name}
            viewBox="0 0 24 24"
            aria-hidden="true"
            style={style()}
            // Trusted, static markup from icon-lucide.solid.ts (never user input).
            innerHTML={markup()}
          />
        )}
      </Match>
    </Switch>
  )
}
