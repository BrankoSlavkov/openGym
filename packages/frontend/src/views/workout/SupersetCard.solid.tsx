/** @jsxImportSource @solidjs/web */
// A superset's card (the List, Cards and the swipe's preview): its heading with Unpair, and each
// member's block, compact. `slots` binds the members' elements for the superset scroll; the
// preview, which nothing scrolls to, has none.
import { For, Show, onCleanup, untrack } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Workout.styles.ts'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import type { EntrySlots } from './entry-slots.ts'

export interface SupersetCardProps {
  unit: readonly number[]
  title: string
  onUnpair: () => void
  /** The list names which superset each Unpair is for (P4). */
  unpairLabel?: string
  dense?: boolean
  blockProps: (idx: number) => BlockCallbacks
  entries: () => readonly ActiveEntry[]
  slots?: EntrySlots
}

function Member(props: { idx: number; first: boolean; card: SupersetCardProps }) {
  const idx = untrack(() => props.idx)
  const slots = untrack(() => props.card.slots)
  const entry = () => untrack(props.card.entries)[idx]
  if (slots) onCleanup(() => slots.bindEx(idx, entry(), null))
  return (
    <div ref={(el) => slots?.bindEx(idx, entry(), el)} class="ss-ex" data-exidx={idx}>
      <Show when={!props.first}>
        <div {...sx('ss-amp', styles.ssAmp)}>+</div>
      </Show>
      <ExerciseBlock
        {...props.card.blockProps(idx)}
        entryIdx={idx}
        compact
        dense={props.card.dense}
        onSetRowRef={slots ? (setIdx, el) => slots.bindRow(idx, entry(), setIdx, el) : undefined}
      />
    </div>
  )
}

export default function SupersetCard(props: SupersetCardProps) {
  return (
    <div class="ss-card">
      <div {...sx('ss-hd', styles.ssHd)} style={{ 'justify-content': 'space-between' }}>
        <span class="row" style={{ gap: '5px' }}>
          <Icon name="link" />
          {props.title}
        </span>
        <Button
          size="xs"
          variant="ghost"
          icon="link"
          title="Unpair"
          aria-label={props.unpairLabel}
          onClick={() => props.onUnpair()}
        >
          Unpair
        </Button>
      </div>
      <For each={props.unit}>{(idx, k) => <Member idx={idx} first={k() === 0} card={props} />}</For>
    </div>
  )
}
