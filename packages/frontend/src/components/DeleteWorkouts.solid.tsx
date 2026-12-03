/** @jsxImportSource @solidjs/web */
// Settings → Data → Delete workouts only (gm-journal), in Solid (migration-plan.md, F-prep; was
// DeleteWorkouts.tsx): a clean slate for the log without losing the plan. What goes and what stays
// is said in plain words, a backup is offered first (and is the button you meet first), and an Undo
// stays on screen for a while after. The deleting itself is an ordinary change through the store
// (lib/delete-workouts.ts), so the sync records every removal and the other devices drop the same workouts.
import { createMemo, createSignal, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { workoutsToDelete, deleteWorkoutsOnly, restoreWorkouts } from '../lib/delete-workouts.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import DateField from './DateField.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button, Row, Switch } from './ui.solid.ts'
import { styles } from './DeleteWorkouts.styles.ts'
import type { Workout } from '../lib/domain-types.ts'

export interface DeleteWorkoutsOptions {
  onBackup: () => void | Promise<void>
  signedIn?: boolean
}

function DeleteWorkouts(props: DeleteWorkoutsOptions & { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const [onlyBefore, setOnlyBefore] = createSignal(false)
  const [before, setBefore] = createSignal(todayISO())
  const [backedUp, setBackedUp] = createSignal(false)
  const opts = () => (onlyBefore() ? { before: before() } : {})
  const going = createMemo(() => workoutsToDelete(S(), opts()))
  const n = () => going().length
  const backup = async () => {
    try {
      await props.onBackup()
      setBackedUp(true)
    } catch {
      /* share sheet dismissed */
    }
  }
  const go = () => {
    const { getState } = useStore
    const toast = useUI.getState().toast
    const o = opts()
    let removed: Workout[] = []
    getState().update((s) => {
      removed = deleteWorkoutsOnly(s, o)
    })
    props.close()
    toast(
      removed.length === 1
        ? `${removed.length} workout deleted. Fresh start!`
        : `${removed.length} workouts deleted. Fresh start!`,
      {
        action: 'Undo',
        ms: 12000,
        onAction: () => {
          getState().update((s) => {
            restoreWorkouts(s, removed)
          })
          toast('Workouts are back')
        },
      },
    )
  }
  return (
    <>
      <h3>Delete workouts only</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px', 'line-height': '1.5' }}>
        Clears your training log and keeps the rest: routines, plan, settings, gyms, body weight, measurements,
        activities like runs or rides, recovery sessions and progress photos filed under a day.
      </div>
      <div class="sect-b" style={{ 'margin-bottom': '12px' }}>
        <Row icon="calendar" iconTint="var(--blue)" title="Only workouts before a date">
          <Switch checked={onlyBefore()} onChange={setOnlyBefore} aria-label="Only workouts before a date" />
        </Row>
        <Show when={onlyBefore()}>
          <div style={{ padding: '4px 16px 12px' }}>
            <DateField value={before()} max={todayISO()} onChange={setBefore} label="Before" />
          </div>
        </Show>
      </div>
      <div {...sx('del-wk-count', styles.delWkCount)} role="status">
        <b>{n() === 1 ? `${n()} workout goes` : `${n()} workouts go`}</b>
        <span class="muted small">
          {n()
            ? `With their sets, notes, photos and videos. ${fmtDate(going()[0]?.d, true)} to ${fmtDate(going().at(-1)?.d, true)}.`
            : 'Nothing to delete here.'}
        </span>
        <Show when={props.signedIn && n() > 0}>
          <span class="muted small">From this server and every signed-in device too.</span>
        </Show>
      </div>
      <div style={{ height: '14px' }} />
      <Button
        variant={backedUp() ? 'tinted' : 'primary'}
        icon={backedUp() ? 'check' : 'download'}
        onClick={() => void backup()}
      >
        {backedUp() ? 'Backup saved' : 'Back up first'}
      </Button>
      <div style={{ height: '8px' }} />
      <button type="button" class="btn danger" disabled={!n()} onClick={go}>
        <Icon name="trash" />
        {n() === 1 ? `Delete ${n()} workout` : `Delete ${n()} workouts`}
      </button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export const deleteWorkoutsSheet = ({ onBackup, signedIn = false }: DeleteWorkoutsOptions) =>
  openSolidSheet((close) => <DeleteWorkouts close={close} onBackup={onBackup} signedIn={signedIn} />)
