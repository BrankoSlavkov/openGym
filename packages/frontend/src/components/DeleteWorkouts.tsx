import * as stylex from '@stylexjs/stylex'
import { styles } from './DeleteWorkouts.styles.ts'
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { workoutsToDelete, deleteWorkoutsOnly, restoreWorkouts } from '../lib/delete-workouts.ts'
import DateField from './DateField.tsx'
import Icon from './Icon.tsx'
import { Button, Row, Switch } from './ui.tsx'
import type { Workout } from '../lib/domain-types.ts'

// Settings → Data → Delete workouts only (gm-journal): a clean slate for the log without losing the
// plan. What goes and what stays is said in plain words, a backup is offered first (and is the
// button you meet first), and an Undo stays on screen for a while after. The deleting itself is an
// ordinary change through the store (lib/delete-workouts.js), so the sync records every removal
// and the other devices drop the same workouts.

interface DeleteWorkoutsOptions {
  onBackup: () => void | Promise<void>
  signedIn?: boolean
}

function DeleteWorkouts({ close, onBackup, signedIn }: DeleteWorkoutsOptions & { close: () => void }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  const [onlyBefore, setOnlyBefore] = useState(false)
  const [before, setBefore] = useState(todayISO())
  const [backedUp, setBackedUp] = useState(false)
  const going = workoutsToDelete(S, onlyBefore ? { before } : {})
  const n = going.length
  const backup = async () => {
    try {
      await onBackup()
      setBackedUp(true)
    } catch {
      /* share sheet dismissed */
    }
  }
  const go = () => {
    let removed: Workout[] = []
    update((s) => {
      removed = deleteWorkoutsOnly(s, onlyBefore ? { before } : {})
    })
    close()
    toast(
      removed.length === 1
        ? `${removed.length} workout deleted. Fresh start!`
        : `${removed.length} workouts deleted. Fresh start!`,
      {
        action: 'Undo',
        ms: 12000,
        onAction: () => {
          update((s) => {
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
      <div className="muted small" style={{ marginBottom: 12, lineHeight: 1.5 }}>
        Clears your training log and keeps the rest: routines, plan, settings, gyms, body weight, measurements,
        activities like runs or rides, recovery sessions and progress photos filed under a day.
      </div>
      <div className="sect-b" style={{ marginBottom: 12 }}>
        <Row icon="calendar" iconTint="var(--blue)" title="Only workouts before a date">
          <Switch checked={onlyBefore} onChange={setOnlyBefore} aria-label="Only workouts before a date" />
        </Row>
        {onlyBefore && (
          <div style={{ padding: '4px 16px 12px' }}>
            <DateField value={before} max={todayISO()} onChange={setBefore} label="Before" />
          </div>
        )}
      </div>
      <div className={'del-wk-count ' + stylex.props(styles.delWkCount).className} role="status">
        <b>{n === 1 ? `${n} workout goes` : `${n} workouts go`}</b>
        <span className="muted small">
          {n
            ? `With their sets, notes, photos and videos. ${fmtDate(going[0]?.d, true)} to ${fmtDate(going.at(-1)?.d, true)}.`
            : 'Nothing to delete here.'}
        </span>
        {signedIn && n > 0 && <span className="muted small">From this server and every signed-in device too.</span>}
      </div>
      <div style={{ height: 14 }} />
      <Button variant={backedUp ? 'tinted' : 'primary'} icon={backedUp ? 'check' : 'download'} onClick={backup}>
        {backedUp ? 'Backup saved' : 'Back up first'}
      </Button>
      <div style={{ height: 8 }} />
      <button type="button" className="btn danger" disabled={!n} onClick={go}>
        <Icon name="trash" />
        {n === 1 ? `Delete ${n} workout` : `Delete ${n} workouts`}
      </button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

export const deleteWorkoutsSheet = ({ onBackup, signedIn = false }: DeleteWorkoutsOptions) =>
  useUI.getState().openSheet((close) => <DeleteWorkouts close={close} onBackup={onBackup} signedIn={signedIn} />)
