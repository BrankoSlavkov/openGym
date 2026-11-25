/** @jsxImportSource @solidjs/web */
// Text inputs (Solid; the React ones are in ui.tsx). `ref` passes through to the input, so a caller
// can focus it or read its value.
import { omit, Show } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import Icon from '../Icon.solid.tsx'

type InputProps = Omit<ComponentProps<'input'>, 'class'> & { class?: string }
type AreaProps = Omit<ComponentProps<'textarea'>, 'class'> & { class?: string }

export function TextField(props: InputProps) {
  const rest = omit(props, 'class')
  return <input {...rest} class={'field ' + (props.class ?? '')} />
}

export function TextArea(props: AreaProps) {
  const rest = omit(props, 'class')
  return <textarea {...rest} class={'field area ' + (props.class ?? '')} />
}

export function SearchField(props: InputProps & { onClear?: () => void }) {
  const rest = omit(props, 'onClear', 'class')
  return (
    <div class={'searchf' + (props.class ? ' ' + props.class : '')}>
      <Icon name="magnifier" class="lead" />
      <input {...rest} class="field" />
      <Show when={!!props.value}>
        {/* type="button": inside a form the first button is what Enter presses, and that must be
            the form's own Search, not this (the gym map's search cleared itself on Enter). */}
        <button type="button" class="clear" onClick={() => props.onClear?.()} aria-label="Clear">
          <Icon name="xmark" />
        </button>
      </Show>
    </div>
  )
}
