/** @jsxImportSource @solidjs/web */
import { For } from 'solid-js'
import type { AdminUserRow } from '../../generated/models/index.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { dur } from './admin-format.ts'

/** A row of the users list with its running session. */
type LiveUser = AdminUserRow & { live: NonNullable<AdminUserRow['live']> }
// Sessions running at this moment, above everything else on the page.
export default function LiveUsersCard(props: { liveUsers: LiveUser[]; openUser: (id: string | undefined) => void }) {
  return (
    <div class="card" style={{ 'border-color': 'var(--acc)' }}>
      <h2 class="row" style={{ margin: '0 0 2px', gap: '6px' }}>
        <Icon name="dot" style={{ 'font-size': '10px', color: 'var(--green)' }} />
        Training now
      </h2>
      <div {...sx(null, adm.lead)}>Sessions running at this moment. Tap a name for details.</div>
      <For each={props.liveUsers} keyed={(u) => u.id}>
        {(u) => (
          <div
            class="row between"
            style={{ padding: '8px 2px', 'border-bottom': 'var(--hair) solid var(--sep)' }}
            onClick={() => props.openUser(u().id)}
          >
            <div>
              <div class="small" style={{ 'font-weight': '600' }}>
                {u().name}
              </div>
              <div class="dim" style={{ 'font-size': 'var(--fs-caption2)' }}>
                {u().live.name
                  ? `${u().live.name} · exercise ${u().live.exIdx} of ${u().live.exTotal} · ${u().live.setsDone}/${u().live.setsTotal} sets`
                  : 'a session is running'}
              </div>
            </div>
            <span {...sx('adm-pill', ...pill('acc'))}>{dur(Date.now() - (u().live.startedAt ?? Date.now()))}</span>
          </div>
        )}
      </For>
    </div>
  )
}
