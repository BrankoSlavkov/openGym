/** @jsxImportSource @solidjs/web */
// Home's header (migration-plan.md, C1): the greeting, today's date and the Settings gear, with a dot
// on the gear when the connection banner is switched off and the sync is stuck.
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { nav } from '../../lib/nav.ts'
import Icon from '../../components/Icon.solid.tsx'
import { createConnectionTrouble } from './create-connection-trouble.solid.ts'

export default function HomeHeader() {
  const name = useStore.select((s) => s.user?.name ?? null)
  const signedIn = useStore.select((s) => !!s.user)
  const trouble = createConnectionTrouble()
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div class="hdr">
      <div>
        <h1>{signedIn() ? `Hi ${name()}` : 'RepLedger'}</h1>
        <div class="sub">{today}</div>
      </div>
      <button
        class="iconbtn"
        data-tour="settings-gear"
        onClick={() => nav('/settings')}
        aria-label={trouble() ? 'Settings' + ', ' + 'Connection problem' : 'Settings'}
      >
        <Icon name="gear" />
        <Show when={trouble()}>
          <span class="tab-dot" aria-hidden="true" />
        </Show>
      </button>
    </div>
  )
}
