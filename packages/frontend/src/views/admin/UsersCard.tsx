/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import type { AdminUserRow } from '../../generated/models/index.ts'
import { fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { rel } from './admin-format.ts'

// Everyone with a profile on this instance; a tap opens their UserDetail sheet.
export default function UsersCard(props: { users: AdminUserRow[] | null; openUser: (id: string | undefined) => void }) {
  return (
    <div class="card">
      <h2 style={{ margin: '0' }}>Users</h2>
      <div {...sx(null, adm.lead)}>
        Everyone with a profile on this instance. Tap one to see their activity, to disable the account (nothing is
        deleted) or to delete it with all their data for good.
      </div>
      <div class="list">
        <For each={props.users || []} keyed={(u) => u.id}>
          {(u) => (
            <div
              class="item"
              onClick={() => props.openUser(u().id)}
              style={u().disabled ? { opacity: '0.55' } : undefined}
            >
              <div class="grow">
                <div class="tt">
                  <Show when={u().live}>
                    <Icon
                      name="dot"
                      style={{
                        'font-size': '9px',
                        color: 'var(--green)',
                        display: 'inline-block',
                        'margin-inline-end': '5px',
                      }}
                    />
                  </Show>
                  {u().name}{' '}
                  <Show when={u().admin}>
                    <span {...sx('adm-pill', ...pill('acc'))} style={{ 'margin-inline-start': '4px' }}>
                      {u().owner ? 'owner' : 'admin'}
                    </span>
                  </Show>
                  <Show when={u().disabled}>
                    <span {...sx('adm-pill', ...pill('bad'))} style={{ 'margin-inline-start': '4px' }}>
                      disabled
                    </span>
                  </Show>
                </div>
                <div class="ss">
                  {u().live
                    ? 'training now' + (u().live?.name ? ' · ' + u().live?.name : '')
                    : u().workouts +
                      ' workouts' +
                      (u().lastWorkout ? ' · last ' + fmtDate(u().lastWorkout) : '') +
                      ' · last sync ' +
                      rel(u().lastSync)}
                </div>
                <Show when={u().email}>
                  <div class="ss" title="sign-in e-mail">
                    {u().email}
                  </div>
                </Show>
              </div>
              <Show when={u().hasPush}>
                <Icon
                  name="bell"
                  title="push notifications on"
                  style={{ 'font-size': 'var(--fs-subhead)', color: 'var(--label-3)' }}
                />
              </Show>
              <Icon name="chevronRight" class="chev" />
            </div>
          )}
        </For>
        <Show when={props.users && !props.users.length}>
          <div {...sx(null, adm.empty)}>No users yet.</div>
        </Show>
      </div>
    </div>
  )
}
