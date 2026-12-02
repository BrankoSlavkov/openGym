/** @jsxImportSource @solidjs/web */
// A plan of more than one routine is paged through with these (the plan card and the kept proposal).
import { For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { BundleRoutine } from '../../lib/coach.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'

export default function RoutineTabs(props: {
  routines: BundleRoutine[]
  tab: number
  onTab: (i: number) => void
  style?: JSX.CSSProperties
}) {
  return (
    <Show when={props.routines.length > 1}>
      <div {...sx(null, pcard.tabs)} style={props.style}>
        <For each={props.routines} keyed={false}>
          {(r, i) => (
            <button
              {...sx(['pcard-tab', i === props.tab && 'on'], pcard.tab, i === props.tab && pcard.tabOn)}
              onClick={() => props.onTab(i)}
            >
              <Icon name={glyphOf(r().emoji)} />
              {r().name}
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}
