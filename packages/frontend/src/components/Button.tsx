// The app button uses `btn <variant> <size>` classes and supports leading and trailing icons.
//
//   <Button variant="primary" icon="reset" onClick={reload}>Reload</Button>
import { omit, Show, type Element as JSXElement } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import Icon from './Icon.tsx'

type ButtonProps = ComponentProps<'button'> & {
  variant?: string
  size?: string
  icon?: string
  trailingIcon?: string
  children?: JSXElement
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
