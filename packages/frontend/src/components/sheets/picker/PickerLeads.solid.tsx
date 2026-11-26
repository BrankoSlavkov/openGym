/** @jsxImportSource @solidjs/web */
// What leads the picker's list while nothing is typed (Solid, migration-plan.md B6): the Coach's
// pick (#1003), the slot's planned backups, the suggested substitutes of a swap (#674), and the
// heading over the rest.
import { For, Show } from 'solid-js'
import { MUSCLE_NAME } from '../../../lib/muscles.ts'
import type { Exercise } from '../../../lib/domain-types.ts'
import { componentStyles } from '../../../sheets.styles.ts'
import { sx } from '../../../solid/sx.ts'
import Button from '../../Button.solid.tsx'
import { SAME } from './create-picker.solid.ts'
import PickRow, { type RowKit } from './PickRow.solid.tsx'

/** The catalogue's exercise type, which only catalogue rows carry. */
const catOf = (e: Exercise | null | undefined) => (e && 'cat' in e ? e.cat : undefined)

export function RowList(props: { list: Exercise[]; kit: RowKit; cards: boolean }) {
  return (
    <div class={['list', { 'ex-grid': props.cards }]}>
      <For each={props.list}>{(e) => <PickRow ex={e} kit={props.kit} />}</For>
    </div>
  )
}

export default function PickerLeads(props: {
  kit: RowKit
  cards: boolean
  askCoach?: (() => void) | null
  close: () => void
}) {
  const p = props.kit.p
  const hint = () => {
    const s = p.suggested()
    const like = p.likeEx()
    if (p.closeMatches().length) return 'Same movement and muscle'
    if (!s.length) return 'No suitable suggestions with these filters. Browse below or change gym.'
    if (s.some((e) => catOf(e) !== catOf(like))) return 'Same muscle, different exercise type. Check suitability.'
    if (s.some((e) => e.tg !== like?.tg)) return 'Related muscles and exercise type. The movement may differ.'
    return 'Same muscle and exercise type. The movement may differ.'
  }
  const heading = () => {
    if (p.searching()) return 'Search results'
    if (p.bp() === SAME) return `Same muscle: ${MUSCLE_NAME[p.likeTg()] || p.likeTg()}`
    return p.suggested().length || p.backupList().length ? 'All other exercises' : 'All exercises'
  }
  return (
    <>
      {/* The Coach's pick, when one is set up (#1003): it answers in the workout's own sheet. */}
      <Show when={props.askCoach && !p.searching()}>
        <Button
          icon="sparkles"
          {...sx('picker-coach', componentStyles.pickerCoach)}
          onClick={() => {
            props.close()
            props.askCoach?.()
          }}
        >
          Ask the Coach for a swap
        </Button>
      </Show>
      {/* The slot's planned substitutes, first, while nothing is typed: the plan already knows. */}
      <Show when={p.backupList().length > 0 && !p.searching()}>
        <h4 class="sec">Your backups</h4>
        <RowList list={p.backupList()} kit={props.kit} cards={props.cards} />
        <Show when={!p.like}>
          <h4 class="sec">Everything else</h4>
        </Show>
      </Show>
      <Show when={p.showSuggestions()}>
        <section aria-label="Suggested substitutes">
          <h4 class="sec">Suggested substitutes</h4>
          <p class="small dim" style={{ margin: '0 0 8px' }}>
            {hint()}
          </p>
          <RowList list={p.suggested()} kit={props.kit} cards={props.cards} />
        </section>
      </Show>
      <Show when={p.like}>
        <h4 class="sec">{heading()}</h4>
      </Show>
    </>
  )
}
