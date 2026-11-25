import type { AdminUserRow } from '../../generated/models/index.ts'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { dur } from './admin-format.ts'

/** A row of the users list with its running session. */
type LiveUser = AdminUserRow & { live: NonNullable<AdminUserRow['live']> }
// Sessions running at this moment, above everything else on the page.
export default function LiveUsersCard({
  liveUsers,
  openUser,
}: {
  liveUsers: LiveUser[]
  openUser: (id: string | undefined) => void
}) {
  return (
    <div className="card" style={{ borderColor: 'var(--acc)' }}>
      <h2 className="row" style={{ margin: '0 0 2px', gap: 6 }}>
        <Icon name="dot" style={{ fontSize: 10, color: 'var(--green)' }} />
        Training now
      </h2>
      <div {...sx(null, adm.lead)}>Sessions running at this moment. Tap a name for details.</div>
      {liveUsers.map((u) => (
        <div
          key={u.id}
          className="row between"
          style={{ padding: '8px 2px', borderBottom: 'var(--hair) solid var(--sep)' }}
          onClick={() => openUser(u.id)}
        >
          <div>
            <div className="small" style={{ fontWeight: 600 }}>
              {u.name}
            </div>
            <div className="dim" style={{ fontSize: 'var(--fs-caption2)' }}>
              {u.live.name
                ? `${u.live.name} · exercise ${u.live.exIdx} of ${u.live.exTotal} · ${u.live.setsDone}/${u.live.setsTotal} sets`
                : 'a session is running'}
            </div>
          </div>
          <span {...sx('adm-pill', ...pill('acc'))}>{dur(Date.now() - (u.live.startedAt ?? Date.now()))}</span>
        </div>
      ))}
    </div>
  )
}
