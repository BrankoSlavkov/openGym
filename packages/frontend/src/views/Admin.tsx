/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, createEffect, onSettled, untrack, Show } from 'solid-js'
import { openSolidSheet } from '../shell/solid-sheet.ts'

import type { AdminUserRow, Invite } from '../generated/models/index.ts'
import { useAppLocation } from '../router/solid-location.solid.ts'
import { locationStateString } from '../router/location-state.ts'
import { useStore } from '../store/useStore.ts'
import { getAdminUsers, getAdminInvites } from '../data/admin.solid.ts'
import { readFresh, sessionSignal } from '../data/session.solid.ts'
import { nav, pathBefore, historyIndex } from '../lib/nav.ts'
import Icon from '../components/Icon.solid.tsx'
import { Button } from '../components/ui.solid.ts'
import AdminCoach from './AdminCoach.solid.tsx'
import AdminCommunity from './AdminCommunity.solid.tsx'
import AdminOidc from '../components/AdminOidc.solid.tsx'
import { sx } from '../solid/sx.ts'
import { styles as adm } from './Admin.styles.ts'
import UserDetail from './admin/UserDetail.solid.tsx'
import GymsCard from './admin/GymsCard.solid.tsx'
import InvitesCard from './admin/InvitesCard.solid.tsx'
import AuditCard from './admin/AuditCard.solid.tsx'
import LiveUsersCard from './admin/LiveUsersCard.solid.tsx'
import UsersCard from './admin/UsersCard.solid.tsx'

// Admin-only operator dashboard (owner passkey + admin flag; guarded again server-side).
// Deliberately English-only — it isn't part of the translated end-user surface, so it stays
// out of the per-language string packs.
//
// One page of cards, each opening with a sentence that says what it is for. An operator who
// looks at this twice a year should not have to remember what "synced 3d ago" or an invite
// code means.
// The cards and sheets live in ./admin/, one per file.

export default function Admin() {
  const adminId = useStore.select((s) => (s.user?.admin ? s.user.id : undefined))
  return (
    <Show when={adminId()} keyed>
      {(id) => <AdminDashboard adminId={id} />}
    </Show>
  )
}

function AdminDashboard(props: { adminId: string }) {
  // Opened from Settings → AI Coach (the hosted app's way to the Coach, which is the server's):
  // straight to the Coach card rather than the top of the page.
  const location = useAppLocation()
  let coachRef: HTMLDivElement | undefined
  createEffect(
    () => locationStateString(location(), 'section') === 'coach',
    (toCoach) => {
      if (!toCoach) return
      const tm = setTimeout(() => coachRef?.scrollIntoView({ block: 'start' }), 50)
      return () => clearTimeout(tm)
    },
  )
  const [users, setUsers] = createSignal<AdminUserRow[] | null>(null)
  const [usersErr, setUsersErr] = createSignal<string | null>(null) // why the last load failed, until one succeeds
  const [invites, setInvites] = createSignal<Invite[] | null>(null)
  const [inviteOnly, setInviteOnly] = createSignal(false)
  const [dataView, setDataView] = createSignal(false)
  const [trainersOn, setTrainersOn] = createSignal(false)
  const [tick, setTick] = createSignal(0) // the ↻ button; the activity log listens to it

  // A failed load, or an answer without a list, used to leave the page on "Loading…" for good —
  // with a toast every 15 seconds from the poll, or with nothing at all when the answer was
  // someone else's page. It says so where the list would be instead, and the poll (or ↻) keeps
  // trying; a list that did load stays up, marked as the last one that came through.
  const loadUsers = () =>
    readFresh(getAdminUsers)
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
    readFresh(getAdminInvites)
      .then((d) => setInvites(d.invites ?? null))
      .catch(() => {})
  // poll every 15s so the "training now" section stays live without a manual refresh
  onSettled(() => {
    void loadUsers()
    void loadInvites()
    const iv = setInterval(loadUsers, 15000)
    return () => clearInterval(iv)
  })

  // From the list rather than the stored session, which may predate a handover.
  const viewerOwner = createMemo(() => !!(users() || []).find((u) => u.id === props.adminId)?.owner)
  let userSheet: ReturnType<typeof openSolidSheet> | undefined
  const openUser = (id: string | undefined) => {
    if (!id) return
    const owner = viewerOwner()
    const account = sessionSignal()
    userSheet?.close()
    const opened = openSolidSheet((close) => (
      <UserDetail
        id={id}
        viewerOwner={owner}
        onChanged={loadUsers}
        close={close}
        isCurrent={() => userSheet === opened && !account.aborted}
      />
    ))
    userSheet = opened
  }
  const liveUsers = createMemo(() => (users() || []).flatMap((u) => (u.live ? [{ ...u, live: u.live }] : [])))
  const activeCount = createMemo(
    () => (users() || []).filter((u) => u.lastSync && Date.now() - u.lastSync < 7 * 86400000).length,
  )
  const disabledCount = createMemo(() => (users() || []).filter((u) => u.disabled).length)

  const hasBack = untrack(() => historyIndex() > 0)
  return (
    <div class="narrow">
      <div class="hdr">
        {/* Back the way it came, like a Settings page: pushing Settings › Account made that page's own back land here again. */}
        <button
          class="iconbtn"
          data-back={(hasBack ? pathBefore() : null) || '/settings/account'}
          onClick={() => (hasBack ? nav(-1) : nav('/settings/account', { replace: true }))}
          aria-label="Back"
        >
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1 style={{ margin: '0' }}>Admin</h1>
          <div class="sub">
            {users()
              ? users()?.length + ' users · ' + activeCount() + ' active this week'
              : usersErr()
                ? 'Could not load'
                : 'Loading…'}
          </div>
        </div>
        <button
          class="iconbtn"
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
        {dataView()
          ? 'ADMIN_DATA_VIEW is on, so you can open people’s workouts and weigh-ins. Every look lands in the activity log and in their own sharing log, so be the admin you would want.'
          : 'You run this server. Training data belongs to the people who logged it, so here you see counts, not workouts. It is readable on disk, not in the app.'}
      </div>

      <Show when={usersErr()}>
        <div class="card" role="alert" style={{ 'border-color': 'var(--red)' }}>
          <div class="row between">
            <h2 style={{ margin: '0' }}>{users() ? 'The last update failed' : 'Could not load the users'}</h2>
            <Button size="sm" icon="reset" onClick={loadUsers}>
              Try again
            </Button>
          </div>
          <div {...sx(null, adm.lead)} style={{ 'margin-bottom': '0' }}>
            {usersErr()} {users() ? 'The list below is the last one that loaded.' : 'It tries again every 15 seconds.'}
          </div>
        </div>
      </Show>

      <div class="tiles" style={{ 'margin-bottom': '12px' }}>
        <div class="tile">
          <div class="l">Users</div>
          <div class="v">{users() ? users()?.length : '–'}</div>
        </div>
        <div class="tile">
          <div class="l">Training now</div>
          <div class="v" style={{ color: liveUsers().length ? 'var(--acc-ink)' : undefined }}>
            {users() ? liveUsers().length : '–'}
          </div>
        </div>
        <div class="tile">
          <div class="l">Active 7 days</div>
          <div class="v">{users() ? activeCount() : '–'}</div>
        </div>
        <div class="tile">
          <div class="l">Disabled</div>
          <div class="v">{users() ? disabledCount() : '–'}</div>
        </div>
      </div>

      <Show when={liveUsers().length > 0}>
        <LiveUsersCard liveUsers={liveUsers()} openUser={openUser} />
      </Show>

      {/* The Coach setup. Renders nothing at all unless the instance offers the Coach, so an admin
        page on a box that never enabled it is byte-for-byte the page it was before. */}
      <div ref={(el) => (coachRef = el)} class="adm-coach-anchor">
        <AdminCoach />
      </div>

      <InvitesCard invites={invites()} reload={loadInvites} inviteOnly={inviteOnly()} />

      {/* Sign-in with an identity provider; nothing without OIDC_ISSUER. */}
      <AdminOidc />

      {/* The community library's moderation (AdminCommunity.jsx); nothing without LIBRARY=on. */}
      <AdminCommunity tick={tick()} />

      <Show when={trainersOn()}>
        <GymsCard users={users() || []} tick={tick()} />
      </Show>

      <UsersCard users={users()} openUser={openUser} />

      <div style={{ 'margin-top': '14px' }}>
        <AuditCard tick={tick()} owner={viewerOwner()} />
      </div>
    </div>
  )
}
