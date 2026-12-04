/** @jsxImportSource @solidjs/web */
import { createMemo, createEffect, Show } from 'solid-js'
import type { ScreenProps } from '../shell/solid-views.ts'
import { useSearchParam } from '../router/solid-location.solid.ts'
import { nav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { trainerRoles, showsDashboard } from '../lib/trainer-core.ts'
import { Dashboard } from './trainer/Dashboard.solid.tsx'

export default function TrainerPage(props: ScreenProps) {
  const config = useStore.select((s) => s.config)
  const user = useStore.select((s) => s.user?.id)
  const gym = useSearchParam('gym')
  const role = createMemo(() => {
    const roles = trainerRoles(config())
    return (roles.trainer ? 1 : 0) | (roles.lead ? 2 : 0)
  })
  createEffect(
    () => !!config() && !showsDashboard(config()),
    (redirect) => {
      if (redirect) nav('/home', { replace: true })
    },
  )
  return (
    <Show when={config()} fallback={<p class="muted small tr-pad">Loading…</p>}>
      <Show when={showsDashboard(config()) && user()} keyed>
        <Show when={role()} keyed>
          {(role) => <Dashboard trainer={!!(role & 1)} id={props.params.id} gym={gym()} />}
        </Show>
      </Show>
    </Show>
  )
}
