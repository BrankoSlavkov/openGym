/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'

export default function Notes(props: { notes: string[] | null | undefined }) {
  return (
    <Show when={props.notes?.length}>
      <div {...sx(null, pcard.notes)}>
        <For each={props.notes ?? []} keyed={false}>
          {(n) => (
            <div {...sx(null, pcard.notesRow)}>
              <Icon name="lightbulb" {...sx(null, pcard.notesIcon)} />
              {n()}
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
