/** @jsxImportSource @solidjs/web */
// One exercise's sets in a past workout's detail: "100 × 8 ↑ 🏆" with its note and colour tag
// (migration-plan.md, B5; the rows from detail-model.ts).
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import type { Workout, WorkoutEntry } from '../../../lib/domain-types.ts'
import { exUnitTag } from '../../../lib/ex-unit.ts'
import { sx } from '../../../solid/sx.ts'
import { componentStyles, styles } from '../../../sheets.styles.ts'
import Icon from '../../Icon.solid.tsx'
import RecordBadge from '../../RecordBadge.solid.tsx'
import { detailSets } from './detail-model.ts'

export default function DetailSets(props: { w: Workout; e: WorkoutEntry }) {
  const st = useStore.select((s) => s.S)
  const sets = createMemo(() => detailSets(st(), props.w, props.e))
  return (
    <span class="ss">
      <Show when={sets().length} fallback="no sets">
        <For each={sets()} keyed={false}>
          {(s, k) => (
            <>
              <Show when={k > 0}>{'  ·  '}</Show>
              <span {...sx('wd-set', componentStyles.wdSet)}>
                {s().text}
                <Show when={s().trend}>
                  {(t) => (
                    <span class={t().cls} role="img" aria-label={t().label} title={t().label}>
                      {t().glyph}
                    </span>
                  )}
                </Show>
                <Show when={s().records}>{(r) => <RecordBadge kinds={r()} assisted={s().assisted} />}</Show>
                <Show when={s().note}>
                  {(note) => (
                    <Icon
                      name="note"
                      class={sx('setnote-mark', styles.setnoteMark).class}
                      role="img"
                      aria-hidden="false"
                      aria-label={`Note: ${note()}`}
                    />
                  )}
                </Show>
                <Show when={s().tag}>
                  {(tag) => (
                    <span
                      class="settag"
                      role="img"
                      style={{ '--tag': tag().color }}
                      aria-label={`Colour tag: ${tag().name}`}
                    >
                      {tag().shape}
                    </span>
                  )}
                </Show>
              </span>
            </>
          )}
        </For>
      </Show>
      {/* An exercise in a unit of its own (#657) reads in it, and says which. */}
      {exUnitTag(st(), props.e.id)}
    </span>
  )
}
