import type { AdminUserRow } from '../../generated/models/index.ts'
import { fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { rel } from './admin-format.ts'

// Everyone with a profile on this instance; a tap opens their UserDetail sheet.
export default function UsersCard({
  users,
  openUser,
}: {
  users: AdminUserRow[] | null
  openUser: (id: string | undefined) => void
}) {
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Users</h2>
      <div {...sx(null, adm.lead)}>
        Everyone with a profile on this instance. Tap one to see their activity, to disable the account (nothing is
        deleted) or to delete it with all their data for good.
      </div>
      <div className="list">
        {(users || []).map((u) => (
          <div
            key={u.id}
            className="item"
            onClick={() => openUser(u.id)}
            style={u.disabled ? { opacity: 0.55 } : undefined}
          >
            <div className="grow">
              <div className="tt">
                {u.live && (
                  <Icon
                    name="dot"
                    style={{ fontSize: 9, color: 'var(--green)', display: 'inline-block', marginInlineEnd: 5 }}
                  />
                )}
                {u.name}{' '}
                {u.admin && (
                  <span {...sx('adm-pill', ...pill('acc'))} style={{ marginInlineStart: 4 }}>
                    {u.owner ? 'owner' : 'admin'}
                  </span>
                )}
                {u.disabled && (
                  <span {...sx('adm-pill', ...pill('bad'))} style={{ marginInlineStart: 4 }}>
                    disabled
                  </span>
                )}
              </div>
              <div className="ss">
                {u.live
                  ? 'training now' + (u.live.name ? ' · ' + u.live.name : '')
                  : u.workouts +
                    ' workouts' +
                    (u.lastWorkout ? ' · last ' + fmtDate(u.lastWorkout) : '') +
                    ' · last sync ' +
                    rel(u.lastSync)}
              </div>
              {u.email && (
                <div className="ss" title="sign-in e-mail">
                  {u.email}
                </div>
              )}
            </div>
            {u.hasPush && (
              <Icon
                name="bell"
                title="push notifications on"
                style={{ fontSize: 'var(--fs-subhead)', color: 'var(--label-3)' }}
              />
            )}
            <Icon name="chevronRight" className="chev" />
          </div>
        ))}
        {users && !users.length && <div {...sx(null, adm.empty)}>No users yet.</div>}
      </div>
    </div>
  )
}
