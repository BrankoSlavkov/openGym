/** @jsxImportSource @solidjs/web */
// The app's button, in Solid (migration-plan.md, S8): the same `btn <variant> <size>` classes and
// icon slots as the React Button (Button.tsx), so a converted screen looks the same.
//
//   <Button variant="primary" icon="reset" onClick={reload}>Reload</Button>
import { omit, Show, type Element as SolidElement } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import Icon from './Icon.solid.tsx'

export type ButtonProps = ComponentProps<'button'> & {
  variant?: string
  size?: string
  icon?: string
  trailingIcon?: string
  children?: SolidElement
}

export default function Button(props: ButtonProps) {
  const rest = omit(props, 'variant', 'size', 'icon', 'trailingIcon', 'children', 'class')
  return (
    <button {...rest} class={['btn', props.variant ?? 'plain', props.size, props.class]}>
      <Show when={props.icon}>{(name) => <Icon name={name()} />}</Show>
      <Show when={props.children}>
        <span>{props.children}</span>
      </Show>
      <Show when={props.trailingIcon}>{(name) => <Icon name={name()} />}</Show>
    </button>
  )
}
