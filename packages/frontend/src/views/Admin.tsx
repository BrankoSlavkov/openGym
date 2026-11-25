import { useEffect, useRef, useState } from 'react'
import type { AdminInvites200, AdminUserRow, AdminUsers200, Invite } from '../generated/models/index.ts'
import { useLocation, useNavigate } from '../router/hooks.tsx'
import { locationStateString } from '../router/location-state.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { api } from '../lib/api.ts'
import { pathBefore, historyIndex } from '../lib/nav.ts'
import Icon from '../components/Icon.tsx'
import { Button } from '../components/ui.tsx'
import AdminCoach from './AdminCoach.tsx'
import AdminCommunity from './AdminCommunity.tsx'
import AdminOidc from '../components/AdminOidc.tsx'
import { sx } from '../lib/sx.ts'
import { styles as adm } from './Admin.styles.ts'
import UserDetail from './admin/UserDetail.tsx'
import GymsCard from './admin/GymsCard.tsx'
import InvitesCard from './admin/InvitesCard.tsx'
import AuditCard from './admin/AuditCard.tsx'
import LiveUsersCard from './admin/LiveUsersCard.tsx'
import UsersCard from './admin/UsersCard.tsx'

// Admin-only operator dashboard (owner passkey + admin flag; guarded again server-side).
// Deliberately English-only — it isn't part of the translated end-user surface, so it stays
// out of the per-language string packs.
//
// One page of cards, each opening with a sentence that says what it is for. An operator who
// looks at this twice a year should not have to remember what "synced 3d ago" or an invite
// code means.
// The cards and sheets live in ./admin/, one per file.

export default function Admin() {
  const nav = useNavigate()
  // Opened from Settings → AI Coach (the hosted app's way to the Coach, which is the server's):
  // straight to the Coach card rather than the top of the page.
  const toCoach = locationStateString(useLocation(), 'section') === 'coach'
  const coachRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!toCoach) return
    const tm = setTimeout(() => coachRef.current?.scrollIntoView({ block: 'start' }), 50)
    return () => clearTimeout(tm)
  }, [toCoach])
  const user = useStore((s) => s.user)
  const openSheet = useUI((s) => s.openSheet)
  const [users, setUsers] = useState<AdminUserRow[] | null>(null)
  const [usersErr, setUsersErr] = useState<string | null>(null) // why the last load failed, until one succeeds
  const [invites, setInvites] = useState<Invite[] | null>(null)
  const [inviteOnly, setInviteOnly] = useState(false)
  const [dataView, setDataView] = useState(false)
  const [trainersOn, setTrainersOn] = useState(false)
  const [tick, setTick] = useState(0) // the ↻ button; the activity log listens to it

  // A failed load, or an answer without a list, used to leave the page on "Loading…" for good —
  // with a toast every 15 seconds from the poll, or with nothing at all when the answer was
  // someone else's page. It says so where the list would be instead, and the poll (or ↻) keeps
  // trying; a list that did load stays up, marked as the last one that came through.
  const loadUsers = () =>
    api<AdminUsers200 | null>('/api/admin/users')
      .then((d) => {
        if (!Array.isArray(d?.users)) throw new Error('The server answered without a list of users.')
        setUsers(d.users)
        setInviteOnly(!!d.invite_only)
        setDataView(!!d.data_view)
        setTrainersOn(!!d.trainers)
        setUsersErr(null)
      })
      .catch((e) => setUsersErr(e.message || 'Failed to load'))
  const loadInvites = () =>
    api<AdminInvites200>('/api/admin/invites')
      .then((d) => setInvites(d.invites ?? null))
      .catch(() => {})
  // poll every 15s so the "training now" section stays live without a manual refresh
  useEffect(() => {
    if (!user?.admin) return
    void loadUsers()
    void loadInvites()
    const iv = setInterval(loadUsers, 15000)
    return () => clearInterval(iv)
  }, [])
  if (!user?.admin) return null

  // From the list rather than the stored session, which may predate a handover.
  const viewerOwner = !!(users || []).find((u) => u.id === user.id)?.owner
  const openUser = (id: string | undefined) =>
    openSheet((close) => <UserDetail id={id ?? ''} viewerOwner={viewerOwner} onChanged={loadUsers} close={close} />)
  const liveUsers = (users || []).flatMap((u) => (u.live ? [{ ...u, live: u.live }] : []))
  const activeCount = (users || []).filter((u) => u.lastSync && Date.now() - u.lastSync < 7 * 86400000).length
  const disabledCount = (users || []).filter((u) => u.disabled).length

  const hasBack = historyIndex() > 0
  return (
    <div className="narrow">
      <div className="hdr">
        {/* Back the way it came, like a Settings page: pushing Settings › Account made that page's own back land here again. */}
        <button
          className="iconbtn"
          data-back={(hasBack ? pathBefore() : null) || '/settings/account'}
          onClick={() => (hasBack ? nav(-1) : nav('/settings/account', { replace: true }))}
          aria-label="Back"
        >
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, marginInlineStart: 12 }}>
          <h1 style={{ margin: 0 }}>Admin</h1>
          <div className="sub">
            {users
              ? users.length + ' users · ' + activeCount + ' active this week'
              : usersErr
                ? 'Could not load'
                : 'Loading…'}
          </div>
        </div>
        <button
          className="iconbtn"
          onClick={() => {
            void loadUsers()
            void loadInvites()
            setTick((n) => n + 1)
          }}
          aria-label="refresh"
        >
          <Icon name="reset" />
        </button>
      </div>
      <div {...sx(null, adm.intro)}>
        Everything about running this instance: who uses it, how they get in, the AI Coach, and what has happened on it.{' '}
        {dataView
          ? 'ADMIN_DATA_VIEW is on, so you can open people’s workouts and weigh-ins. Every look lands in the activity log and in their own sharing log, so be the admin you would want.'
          : 'You run this server. Training data belongs to the people who logged it, so here you see counts, not workouts. It is readable on disk, not in the app.'}
      </div>

      {usersErr && (
        <div className="card" role="alert" style={{ borderColor: 'var(--red)' }}>
          <div className="row between">
            <h2 style={{ margin: 0 }}>{users ? 'The last update failed' : 'Could not load the users'}</h2>
            <Button size="sm" icon="reset" onClick={loadUsers}>
              Try again
            </Button>
          </div>
          <div {...sx(null, adm.lead)} style={{ marginBottom: 0 }}>
            {usersErr} {users ? 'The list below is the last one that loaded.' : 'It tries again every 15 seconds.'}
          </div>
        </div>
      )}

      <div className="tiles" style={{ marginBottom: 12 }}>
        <div className="tile">
          <div className="l">Users</div>
          <div className="v">{users ? users.length : '–'}</div>
        </div>
        <div className="tile">
          <div className="l">Training now</div>
          <div className="v" style={{ color: liveUsers.length ? 'var(--acc-ink)' : undefined }}>
            {users ? liveUsers.length : '–'}
          </div>
        </div>
        <div className="tile">
          <div className="l">Active 7 days</div>
          <div className="v">{users ? activeCount : '–'}</div>
        </div>
        <div className="tile">
          <div className="l">Disabled</div>
          <div className="v">{users ? disabledCount : '–'}</div>
        </div>
      </div>

      {liveUsers.length > 0 && <LiveUsersCard liveUsers={liveUsers} openUser={openUser} />}

      {/* The Coach setup. Renders nothing at all unless the instance offers the Coach, so an admin
        page on a box that never enabled it is byte-for-byte the page it was before. */}
      <div ref={coachRef} className="adm-coach-anchor">
        <AdminCoach />
      </div>

      <InvitesCard invites={invites} reload={loadInvites} inviteOnly={inviteOnly} />

      {/* Sign-in with an identity provider; nothing without OIDC_ISSUER. */}
      <AdminOidc />

      {/* The community library's moderation (AdminCommunity.jsx); nothing without LIBRARY=on. */}
      <AdminCommunity tick={tick} />

      {trainersOn && <GymsCard users={users || []} tick={tick} />}

      <UsersCard users={users} openUser={openUser} />

      <div style={{ marginTop: 14 }}>
        <AuditCard tick={tick} owner={viewerOwner} />
      </div>
    </div>
  )
}
