/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, Errored, onSettled, untrack, Show, For } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { getAdminUser } from '../../data/admin.solid.ts'
import { fmtDate, fmtVol, fmtDur } from '../../lib/format.ts'
import { workoutVolume, setsDone } from '../../lib/history.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import { fmtBytes, rel } from './admin-format.ts'
import { drawable, type Close, type UserDetailAnswer } from './types.ts'
import TrainerRoles from './TrainerRoles.solid.tsx'
import UserActions from './UserActions.solid.tsx'

interface UserDetailProps {
  id: string
  viewerOwner: boolean
  onChanged: () => void
  close: Close
  isCurrent?: () => boolean
}
export default function UserDetail(props: UserDetailProps) {
  return (
    <Show when={props.id} keyed>
      {(id) => (
        <Errored fallback={<div class="muted small">Failed to load</div>}>
          <UserDetailRequest {...props} id={id} />
        </Errored>
      )}
    </Show>
  )
}

function UserDetailRequest(props: UserDetailProps) {
  let active = true
  const isCurrent = () => active && (props.isCurrent?.() ?? true)
  const [answer, setAnswer] = createSignal<UserDetailAnswer | null>(null)
  const id = untrack(() => props.id)
  onSettled(() => {
    const ctl = new AbortController()
    void getAdminUser(id, ctl.signal).then(
      (value) => {
        if (ctl.signal.aborted) return
        if (value.user?.id !== id) {
          useUI.getState().toast('Failed to load')
          return
        }
        setAnswer(value)
      },
      (e) => {
        if (!ctl.signal.aborted) useUI.getState().toast(e.message)
      },
    )
    return () => {
      active = false
      ctl.abort()
    }
  })
  return (
    <Show when={answer()} keyed fallback={<div class="muted small">Loading…</div>}>
      {(d) => <UserRecord {...props} id={id} answer={d} isCurrent={isCurrent} />}
    </Show>
  )
}

function UserRecord(props: UserDetailProps & { answer: UserDetailAnswer; isCurrent: () => boolean }) {
  const d = () => props.answer
  const u = () => d().user!
  const uname = () => u().name || ''
  // The document comes straight off the user's state file. PUT /api/data drops null and
  // shapeless entries now, but a file written before it did still answers with them, and this
  // sheet renders outside the route's ErrorBoundary: one throw here blanked the whole app and
  // left exactly this account un-disableable. setsDone/workoutVolume walk entries and sets, so
  // an entry that lacks either has nothing to show and is skipped rather than drawn.
  const workouts = createMemo(() => (d().workouts || []).filter(drawable))
  // Without ADMIN_DATA_VIEW the server sends counts only (data_view false): no history to list or download.
  const view = createMemo(() => d().data_view !== false)
  const n = createMemo(
    () =>
      d().counts || {
        workouts: workouts().length,
        bodyweight: (d().bodyweight || []).length,
        measurements: (d().measurements || []).length,
        routines: (d().routines || []).length,
      },
  )
  // Their whole record as the admin API already returns it — the export the delete sheet offers.
  const exportUser = () => {
    const blob = new Blob([JSON.stringify(d(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `opengym-${uname()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .toLowerCase()}-${u().id}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <h3 class="capitalize">{u().name}</h3>
      <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', margin: '8px 0 12px' }}>
        {u().owner ? (
          <span {...sx('adm-pill', ...pill('acc'))}>owner</span>
        ) : (
          <Show when={u().admin}>
            <span {...sx('adm-pill', ...pill('acc'))}>admin</span>
          </Show>
        )}
        <Show when={u().disabled}>
          <span {...sx('adm-pill', ...pill('bad'))}>disabled</span>
        </Show>
        <Show when={u().invitedBy}>
          <span {...sx('adm-pill', ...pill())}>invite {u().invitedBy}</span>
        </Show>
        <Show when={u().password}>
          <span {...sx('adm-pill', ...pill())}>password</span>
        </Show>
        {/* The sign-in e-mail (password instances only): shown to admins and nobody else. */}
        <Show when={u().email}>
          <span {...sx('adm-pill', ...pill())} title="sign-in e-mail">
            {u().email}
          </span>
        </Show>
        <Show when={u().resetUntil}>
          <span {...sx('adm-pill', ...pill('acc'))}>reset code until {new Date(u().resetUntil!).toLocaleString()}</span>
        </Show>
        <Show when={u().recoveryUntil}>
          <span {...sx('adm-pill', ...pill('acc'))}>
            recovery code until {new Date(u().recoveryUntil!).toLocaleString()}
          </span>
        </Show>
        <span {...sx('adm-pill', ...pill())}>joined {u().created ? fmtDate(u().created!.slice(0, 10)) : '–'}</span>
      </div>
      <div class="tiles" style={{ 'text-align': 'start' }}>
        <div class="tile">
          <div class="l">Workouts</div>
          <div class="v v-sm">{view() ? workouts().length : n().workouts}</div>
        </div>
        <div class="tile">
          <div class="l">Weigh-ins</div>
          <div class="v v-sm">{n().bodyweight}</div>
        </div>
        <div class="tile">
          <div class="l">Measurements</div>
          <div class="v v-sm">{n().measurements}</div>
        </div>
        <div class="tile">
          <div class="l">Routines</div>
          <div class="v v-sm">{n().routines}</div>
        </div>
        <div class="tile">
          <div class="l">Last sync</div>
          <div class="v" style={{ 'font-size': 'var(--fs-subhead)' }}>
            {rel(d().lastSync)}
          </div>
        </div>
        <Show when={typeof d().bytes === 'number'}>
          <div class="tile">
            <div class="l">On disk</div>
            <div class="v" style={{ 'font-size': 'var(--fs-subhead)' }}>
              {fmtBytes(d().bytes!)}
            </div>
          </div>
        </Show>
      </div>
      <Show when={d().roles}>
        <TrainerRoles
          id={props.id}
          name={uname()}
          roles={d().roles!}
          grants={d().grants}
          isCurrent={props.isCurrent}
          onChanged={props.onChanged}
          close={props.close}
        />
      </Show>
      <UserActions
        u={u()}
        isCurrent={props.isCurrent}
        id={props.id}
        view={view()}
        viewerOwner={props.viewerOwner}
        onChanged={props.onChanged}
        close={props.close}
        exportUser={exportUser}
      />
      <Show when={view()}>
        <h4 class="sec">Workout history</h4>
      </Show>
      {!view() ? null : workouts().length ? (
        <div class="list" style={{ gap: '0' }}>
          <For each={workouts().slice(0, 60)} keyed={(w) => w.id}>
            {(w) => (
              <div class="row between" style={{ padding: '9px 2px', 'border-bottom': '1px solid var(--sep)' }}>
                <div>
                  <div class="small" style={{ 'font-weight': '600' }}>
                    {w().name}
                  </div>
                  <div class="dim" style={{ 'font-size': 'var(--fs-caption2)' }}>
                    {fmtDate(w().d, true)} · {fmtDur((w().end || w().start || 0) - (w().start || 0))} · {setsDone(w())}{' '}
                    sets
                    {w().prs?.length ? ' · ' + w().prs!.length + ' PR' : ''}
                  </div>
                </div>
                <span class="small muted">{fmtVol(w().vol ?? workoutVolume(w()), d().unit ?? 'kg')}</span>
              </div>
            )}
          </For>
        </div>
      ) : (
        <div {...sx(null, adm.empty)}>No workouts logged.</div>
      )}
    </>
  )
}
