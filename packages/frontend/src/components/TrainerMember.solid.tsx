/** @jsxImportSource @solidjs/web */
import { componentStyles } from './TrainerMember.styles.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './TrainerMember.styles.ts'
import { createSignal, createMemo, createEffect, Show, untrack } from 'solid-js'
import { CATEGORY_IDS } from '../lib/sharing-scopes.ts'
import { categoryLabel } from '../lib/sharing-labels.ts'
import { Segmented, Button } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import TrainerPhotos from './TrainerPhotos.solid.tsx'
import { Avatar } from './trainer-member/Avatar.solid.tsx'
import { Overview } from './trainer-member/Overview.solid.tsx'
import { Workouts } from './trainer-member/Workouts.solid.tsx'
import { Plan } from './trainer-member/Plan.solid.tsx'
import { Body } from './trainer-member/Body.solid.tsx'
import { Notes } from './trainer-member/Notes.solid.tsx'
import { Activity } from './trainer-member/Activity.solid.tsx'
import type { TrainerMemberProps } from './trainer-member/types.ts'

export default function TrainerMember(props: TrainerMemberProps) {
  const shared = createMemo(() => new Set<string>(props.d.shared || []))
  const tabs = createMemo(() =>
    [
      { value: 'overview', label: 'Overview' },
      shared().has('workouts') && { value: 'workouts', label: 'Workouts' },
      shared().has('plans') && { value: 'plan', label: 'Plan' },
      (shared().has('bodyweight') || shared().has('measurements')) && { value: 'body', label: 'Body' },
      shared().has('notes') && { value: 'notes', label: 'Notes' },
      !(props.preview ?? false) && { value: 'activity', label: 'You' },
    ].filter((t): t is { value: string; label: string } => !!t),
  )
  const [tab, setTab] = createSignal('overview')
  createEffect(tabs, (options) => {
    if (!options.some((x) => x.value === untrack(tab))) setTab('overview')
  })
  const activeTab = createMemo(() => (tabs().some((option) => option.value === tab()) ? tab() : 'overview'))
  const notShared = createMemo(() => CATEGORY_IDS.filter((c) => !shared().has(c)))
  const levels = createMemo(() => props.d.levels || {})
  const gym = createMemo(() => (props.d.grants || []).find((g) => g.gym)?.gym)
  return (
    <div class="tr-detail">
      <div class={sx('tr-dh', componentStyles.trDh).class}>
        <Show when={props.onBack}>
          <button class="iconbtn tr-back" onClick={() => props.onBack?.()} aria-label="Back">
            <Icon name="chevronLeft" />
          </button>
        </Show>
        <Avatar id={props.d.member?.id} name={props.d.member?.name} size={52} />
        <div class={sx('tr-dh-t', styles.trDhT).class}>
          <h2>{props.d.member?.name}</h2>
          <div class="sub">
            {(props.preview ?? false)
              ? 'This is exactly what they see.'
              : gym()
                ? `At ${gym()?.name}`
                : 'Private client'}
          </div>
        </div>
      </div>
      <Show when={tabs().length > 1}>
        <Segmented
          class={sx('tr-tabs', componentStyles.trTabs).class}
          options={tabs()}
          value={activeTab()}
          onChange={setTab}
        />
      </Show>
      <div class={sx('tr-pane', componentStyles.trPane).class}>
        <Show when={activeTab() === 'overview'}>
          <Overview d={props.d} />
        </Show>
        <Show when={activeTab() === 'workouts'}>
          <Workouts
            d={props.d}
            onComment={props.onComment}
            onEdit={props.onEdit}
            onLog={props.onLog}
            onMore={props.onMore}
            more={props.more}
            levels={levels()}
          />
        </Show>
        <Show when={activeTab() === 'plan' && props.d.plans}>
          {(plan) => (
            <Plan plan={plan()} onAssign={props.onAssign} onRemove={props.onRemoveRoutine} levels={levels()} />
          )}
        </Show>
        <Show when={activeTab() === 'body'}>
          <Body d={props.d} onWeigh={props.onWeigh} onMeasure={props.onMeasure} levels={levels()} />
        </Show>
        <Show when={activeTab() === 'notes'}>
          <Notes d={props.d} />
        </Show>
        <Show when={activeTab() === 'activity'}>
          <Activity d={props.d} />
        </Show>
        <Show when={activeTab() === 'overview' && shared().has('photos')}>
          <TrainerPhotos photos={props.d.photos} memberId={(props.preview ?? false) ? null : props.d.member?.id} />
        </Show>
      </div>
      <Show when={notShared().length > 0}>
        <p class={sx('tr-foot', styles.trFoot).class}>
          {`Not shared: ${notShared().map(categoryLabel).join(', ')}. ${props.d.member?.name || ''} decides.`}
        </p>
      </Show>
      <Show when={props.onDisconnect}>
        <div class={sx('tr-foot-a', styles.trFootA).class}>
          <Button variant="plain" size="sm" icon="signOut" class="tr-danger" onClick={() => props.onDisconnect?.()}>
            Disconnect
          </Button>
        </div>
      </Show>
    </div>
  )
}
