/** @jsxImportSource @solidjs/web */
// The inset-grouped list (Solid; the React one is in ui.tsx): a titled section holding rows
// separated by hairlines that stop short of the leading edge, so the icon column reads as a rail.
import { children, Show, type Element as SolidElement } from 'solid-js'
import { dynamic } from '@solidjs/web'
import Icon from '../Icon.solid.tsx'
import { valueGoesUnder } from '../ui-core.ts'

export function Section(props: {
  title?: SolidElement
  footer?: SolidElement
  children?: SolidElement
  class?: string
  tour?: string
}) {
  return (
    <section class={'sect ' + (props.class ?? '')} data-tour={props.tour}>
      <Show when={props.title}>{(v) => <h2 class="sect-t">{v()}</h2>}</Show>
      <div class="sect-b">{props.children}</div>
      <Show when={props.footer}>{(v) => <p class="sect-f">{v()}</p>}</Show>
    </section>
  )
}

export type RowProps = {
  icon?: string
  iconTint?: string
  title?: SolidElement
  subtitle?: SolidElement
  value?: SolidElement
  accessory?: 'none' | 'chevron' | 'check'
  onClick?: () => void
  danger?: boolean
  children?: SolidElement
  class?: string
  tour?: string
}

export function Row(props: RowProps) {
  // A row with an action is a button, otherwise a plain box.
  const Tag = dynamic(() => (props.onClick ? 'button' : 'div'))
  // Resolved once: children are created when read.
  const kids = children(() => props.children)
  // A worded value on a row that also has a subtitle goes under the text on a phone (ui-core.ts).
  const vlong = () =>
    valueGoesUnder({ icon: props.icon, subtitle: props.subtitle, children: kids.toArray().length, value: props.value })
  return (
    <Tag
      class={['lrow', { tap: !!props.onClick, danger: !!props.danger, 'lrow-vlong': vlong() }, props.class]}
      onClick={() => props.onClick?.()}
      data-tour={props.tour}
    >
      <Show when={props.icon}>
        {(name) => (
          <span class="lrow-i" style={props.iconTint ? { '--tint': props.iconTint } : undefined}>
            <Icon name={name()} />
          </span>
        )}
      </Show>
      <span class="lrow-m">
        <span class="lrow-t">{props.title}</span>
        <Show when={props.subtitle}>{(v) => <span class="lrow-s">{v()}</span>}</Show>
      </span>
      {kids()}
      <Show when={props.value != null}>
        <span class="lrow-v">{props.value}</span>
      </Show>
      <Show when={props.accessory === 'chevron'}>
        <Icon name="chevronRight" class="lrow-c" />
      </Show>
      <Show when={props.accessory === 'check'}>
        <Icon name="check" class="lrow-k" />
      </Show>
    </Tag>
  )
}
