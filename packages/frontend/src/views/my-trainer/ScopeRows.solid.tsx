/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { CATEGORY_IDS } from '../../lib/sharing-scopes.ts'
import { levelsFor } from '../../lib/sharing-core.ts'
import { Row, SelectRow } from '../../components/ui.solid.ts'
import { categoryLabel, levelLabel } from '../../lib/sharing-labels.ts'
import type { ScopeMap } from './model.ts'

const ICON: Record<string, string> = {
  metrics: 'gauge',
  workouts: 'dumbbell',
  plans: 'calendar',
  bodyweight: 'scale',
  measurements: 'ruler',
  photos: 'image',
  notes: 'pencil',
}

const TINT: Record<string, string> = {
  metrics: 'var(--blue)',
  workouts: 'var(--green)',
  plans: 'var(--orange)',
  bodyweight: 'var(--teal)',
  measurements: 'var(--indigo)',
  photos: 'var(--pink)',
  notes: 'var(--yellow)',
}

// One row per category. `cap` keeps the gym lead row at See; `ceiling` keeps it under the trainer's.
export function ScopeRows(props: {
  scopes: ScopeMap
  onChange: (scopes: ScopeMap) => void
  cap?: string
  ceiling?: ScopeMap
}) {
  return (
    <For each={CATEGORY_IDS} keyed={false}>
      {(cat) => {
        const opts = createMemo(() =>
          levelsFor(cat(), props.cap ?? 'apply').filter((lv) => lv === 'off' || props.ceiling?.[cat()] !== 'off'),
        )
        return (
          <Show
            when={opts().length >= 2}
            fallback={
              <Row icon={ICON[cat()]} iconTint={TINT[cat()]} title={categoryLabel(cat())} value={levelLabel('off')} />
            }
          >
            <SelectRow
              icon={ICON[cat()]}
              iconTint={TINT[cat()]}
              title={categoryLabel(cat())}
              value={props.scopes[cat()] || 'off'}
              options={opts().map((lv) => ({ value: lv, label: levelLabel(lv) }))}
              onChange={(v) => props.onChange({ ...props.scopes, [cat()]: v })}
            />
          </Show>
        )
      }}
    </For>
  )
}
