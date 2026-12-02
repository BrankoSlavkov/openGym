/** @jsxImportSource @solidjs/web */
// The badge row of the Solid Focus card: which set, what is prescribed, the plan it differs from,
// the plates to load, and an exercise kept out of progression.
import { createMemo, For, Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { planBadge, plateBadge, prescriptionBadges } from './focus-text.ts'

export default function Prescription(props: { f: Focus }) {
  const f = props.f
  const badges = createMemo(() => prescriptionBadges(f.entry(), String(f.unit()), f.S().restSec))
  const plan = createMemo(() => planBadge(f.entry(), f.mode()))
  const plates = createMemo(() => plateBadge(f.S(), f.entry(), f.set()))
  return (
    <div {...sx('focus-prescription', x.prescription)}>
      <span {...sx('focus-badge', x.badge, x.progress)}>
        {f.setIdx() + 1}/{f.entry().sets.length}
      </span>
      <For each={badges()}>{(label) => <span {...sx('focus-badge', x.badge)}>{label}</span>}</For>
      <Show when={plan()}>{(text) => <span {...sx('focus-badge plan', x.badge, x.badgePlan)}>{text()}</span>}</Show>
      <Show when={plates()}>
        {(load) => (
          <span {...sx('focus-badge plate', x.badge)}>
            <Icon name="plate" class={sx(null, x.badgeIcon).class} />
            {load().text}
            <Show when={load().short}>
              {(short) => (
                <>
                  {' '}
                  · <span {...sx(null, x.short)}>{short()}</span>
                </>
              )}
            </Show>
          </span>
        )}
      </Show>
      <Show when={f.entry().noProg === true}>
        <span {...sx('focus-badge warning', x.badge, x.badgeWarning)}>
          <Icon name="pause" class={sx(null, x.badgeIcon).class} />
          Not counted for progression
          <Show when={f.props.onNoProg}>
            <button type="button" {...sx(null, x.badgeAction)} onClick={() => f.props.onNoProg?.(false)}>
              Undo
            </button>
          </Show>
        </span>
      </Show>
    </div>
  )
}
