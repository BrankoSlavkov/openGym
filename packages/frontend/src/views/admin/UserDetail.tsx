import { useEffect, useState } from 'react'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { fmtDate, fmtVol, fmtDur } from '../../lib/format.ts'
import { workoutVolume, setsDone } from '../../lib/history.ts'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { fmtBytes, rel } from './admin-format.ts'
import { drawable, type Close, type UserDetailAnswer } from './types.ts'
import TrainerRoles from './TrainerRoles.tsx'
import UserActions from './UserActions.tsx'

interface UserDetailProps {
  id: string
  viewerOwner: boolean
  onChanged: () => void
  close: Close
}
export default function UserDetail({ id, viewerOwner, onChanged, close }: UserDetailProps) {
  const [d, setD] = useState<UserDetailAnswer | null>(null)
  const toast = useUI((s) => s.toast)
  useEffect(() => {
    api<UserDetailAnswer>('/api/admin/user?id=' + encodeURIComponent(id))
      .then(setD)
      .catch((e) => toast(e.message))
  }, [id])
  if (!d) return <div className="muted small">Loading…</div>
  const u = d.user || {}
  const uname = u.name || ''
  // The document comes straight off the user's state file. PUT /api/data drops null and
  // shapeless entries now, but a file written before it did still answers with them, and this
  // sheet renders outside the route's ErrorBoundary: one throw here blanked the whole app and
  // left exactly this account un-disableable. setsDone/workoutVolume walk entries and sets, so
  // an entry that lacks either has nothing to show and is skipped rather than drawn.
  const workouts = (d.workouts || []).filter(drawable)
  // Without ADMIN_DATA_VIEW the server sends counts only (data_view false): no history to list or download.
  const view = d.data_view !== false
  const n = d.counts || {
    workouts: workouts.length,
    bodyweight: (d.bodyweight || []).length,
    measurements: (d.measurements || []).length,
    routines: (d.routines || []).length,
  }
  // Their whole record as the admin API already returns it — the export the delete sheet offers.
  const exportUser = () => {
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `opengym-${uname.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase()}-${u.id}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <h3 className="capitalize">{u.name}</h3>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '8px 0 12px' }}>
        {u.owner ? (
          <span {...sx('adm-pill', ...pill('acc'))}>owner</span>
        ) : (
          u.admin && <span {...sx('adm-pill', ...pill('acc'))}>admin</span>
        )}
        {u.disabled && <span {...sx('adm-pill', ...pill('bad'))}>disabled</span>}
        {u.invitedBy && <span {...sx('adm-pill', ...pill())}>invite {u.invitedBy}</span>}
        {u.password && <span {...sx('adm-pill', ...pill())}>password</span>}
        {/* The sign-in e-mail (password instances only): shown to admins and nobody else. */}
        {u.email && (
          <span {...sx('adm-pill', ...pill())} title="sign-in e-mail">
            {u.email}
          </span>
        )}
        {u.resetUntil && (
          <span {...sx('adm-pill', ...pill('acc'))}>reset code until {new Date(u.resetUntil).toLocaleString()}</span>
        )}
        {u.recoveryUntil && (
          <span {...sx('adm-pill', ...pill('acc'))}>
            recovery code until {new Date(u.recoveryUntil).toLocaleString()}
          </span>
        )}
        <span {...sx('adm-pill', ...pill())}>joined {u.created ? fmtDate(u.created.slice(0, 10)) : '–'}</span>
      </div>
      <div className="tiles" style={{ textAlign: 'start' }}>
        <div className="tile">
          <div className="l">Workouts</div>
          <div className="v v-sm">{view ? workouts.length : n.workouts}</div>
        </div>
        <div className="tile">
          <div className="l">Weigh-ins</div>
          <div className="v v-sm">{n.bodyweight}</div>
        </div>
        <div className="tile">
          <div className="l">Measurements</div>
          <div className="v v-sm">{n.measurements}</div>
        </div>
        <div className="tile">
          <div className="l">Routines</div>
          <div className="v v-sm">{n.routines}</div>
        </div>
        <div className="tile">
          <div className="l">Last sync</div>
          <div className="v" style={{ fontSize: 'var(--fs-subhead)' }}>
            {rel(d.lastSync)}
          </div>
        </div>
        {typeof d.bytes === 'number' && (
          <div className="tile">
            <div className="l">On disk</div>
            <div className="v" style={{ fontSize: 'var(--fs-subhead)' }}>
              {fmtBytes(d.bytes)}
            </div>
          </div>
        )}
      </div>
      {d.roles && (
        <TrainerRoles
          id={u.id ?? ''}
          name={uname}
          roles={d.roles}
          grants={d.grants}
          onChanged={onChanged}
          close={close}
        />
      )}
      <UserActions
        u={u}
        view={view}
        viewerOwner={viewerOwner}
        onChanged={onChanged}
        close={close}
        exportUser={exportUser}
      />
      {view && <h4 className="sec">Workout history</h4>}
      {!view ? null : workouts.length ? (
        <div className="list" style={{ gap: 0 }}>
          {workouts.slice(0, 60).map((w) => (
            <div
              key={w.id}
              className="row between"
              style={{ padding: '9px 2px', borderBottom: '1px solid var(--sep)' }}
            >
              <div>
                <div className="small" style={{ fontWeight: 600 }}>
                  {w.name}
                </div>
                <div className="dim" style={{ fontSize: 'var(--fs-caption2)' }}>
                  {fmtDate(w.d, true)} · {fmtDur((w.end || w.start || 0) - (w.start || 0))} · {setsDone(w)} sets
                  {w.prs?.length ? ' · ' + w.prs.length + ' PR' : ''}
                </div>
              </div>
              <span className="small muted">{fmtVol(w.vol ?? workoutVolume(w), d.unit ?? 'kg')}</span>
            </div>
          ))}
        </div>
      ) : (
        <div {...sx(null, adm.empty)}>No workouts logged.</div>
      )}
    </>
  )
}
