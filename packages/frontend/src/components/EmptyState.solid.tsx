/** @jsxImportSource @solidjs/web */
// An empty list's place (Solid; the React one is EmptyState.tsx): the sentence and the first action
// together, centred where the list will appear, in a quiet frame the size of a first row or two.
// `children` are the actions (Buttons); the first one is the way in.
import { Show, type Element as SolidElement } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './EmptyState.styles.ts'
import Icon from './Icon.solid.tsx'

export default function EmptyState(props: {
  icon?: string
  title?: SolidElement
  text?: SolidElement
  children?: SolidElement
  inSection?: boolean
  class?: string
  tour?: string
}) {
  return (
    <div
      {...sx(['empty-state', props.class], styles.card, !!props.inSection && styles.inSection)}
      data-tour={props.tour}
    >
      <Show when={props.icon}>
        {(name) => (
          <div {...sx(null, styles.icon)}>
            <Icon name={name()} />
          </div>
        )}
      </Show>
      <Show when={props.title}>{(t) => <div {...sx(null, styles.title)}>{t()}</div>}</Show>
      <Show when={props.text}>{(t) => <div {...sx(null, styles.text)}>{t()}</div>}</Show>
      <Show when={props.children}>{(acts) => <div {...sx('empty-acts', styles.actions)}>{acts()}</div>}</Show>
    </div>
  )
}
