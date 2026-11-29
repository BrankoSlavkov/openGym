/** @jsxImportSource @solidjs/web */
// Draws an icon from a given set (migration-plan.md, S8, A3): Icon.solid.tsx with every icon the app
// names, and shell-icon.solid.tsx with the few the shell bar draws on the first load, so the full
// Lucide name map is not in the initial bundle. The app's sizing: `icn` class, 1em square, stroke
// from --icon-stroke, so an icon inherits the text colour and size of whatever it sits in.
import * as stylex from '@stylexjs/stylex'
import { Match, omit, Switch, type Component } from 'solid-js'
import { dynamic, type ComponentProps } from '@solidjs/web'
import type { LucideProps } from '@lucide/solid'
import { iconStyles } from './Icon.styles.ts'

export interface IconProps extends Omit<ComponentProps<'svg'>, 'children' | 'class'> {
  name: string
  title?: string
  /** A plain class string: Lucide merges it with its own. */
  class?: string
  size?: number | string
}

const svgClass = stylex.attrs(iconStyles.svg).class ?? ''
// Not in Solid's svg types (an old IE/Edge attribute), kept as the React Icon has it.
const LEGACY = { focusable: 'false' } as Record<string, string>

/** An icon component over `lucide` (Lucide components) and `custom` (openGym's own drawings). */
export function iconFrom(lucide: Record<string, Component<LucideProps>>, custom: Record<string, string>) {
  return function Icon(props: IconProps) {
    const rest = omit(props, 'name', 'size', 'class', 'style')
    // One stable component that follows the name (Solid 2's dynamic()).
    const Lucide = dynamic(() => lucide[props.name])
    const cls = () => 'icn ' + svgClass + (props.class ? ' ' + props.class : '')
    const px = (v: number | string) => (typeof v === 'number' ? v + 'px' : v)
    const style = () =>
      props.size !== undefined
        ? { width: px(props.size), height: px(props.size), ...(typeof props.style === 'object' ? props.style : {}) }
        : props.style
    return (
      <Switch>
        <Match when={lucide[props.name]}>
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
        <Match when={custom[props.name]}>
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
}
