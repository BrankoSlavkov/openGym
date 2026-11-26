import * as stylex from '@stylexjs/stylex'
import { styles } from '../../sheets.styles.ts'
import { useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { exUnitOf, viewTarget } from '../../lib/ex-unit.ts'
import { EXIDX, allExercises } from '../../lib/exercises.ts'
import { exAvailable } from '../../lib/equipment.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exLine } from '../../lib/history.ts'
import { cleanBackups, cleanBackupConfigs, MAX_BACKUPS } from '../../lib/routine-backups.ts'
import { replaceSlotExercise } from '../../lib/routines.ts'
import Icon from '../Icon.tsx'
import { Button } from '../ui.tsx'
import { backupSuggestions } from '../../lib/backup-suggestions.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import type { Exercise, RoutineSlot, Routine } from '../../lib/domain-types.ts'
import { exConfigSheet, exercisePicker } from './solid-sheets-lazy.ts'
import { useUI } from '../../store/useUI.ts'
import type { Ex } from './shared/store.ts'

// The slot's planned substitutes: listed, each removable, and added from the library (the same
// picker a swap uses, opened on the same muscle). A tap on one sets its own plan (#978): sets,
// reps, weight, rest and progression, as for any exercise; until then it takes the slot's.
type BackupConfigs = NonNullable<RoutineSlot['subCfg']>
interface BackupsSheetProps {
  ex: Ex
  slot?: Partial<RoutineSlot> | null
  routine?: Routine | null
  subs?: readonly string[] | null
  configs?: BackupConfigs | null
  onChange: (subs: string[], configs: BackupConfigs) => void
  close: () => void
}
export function BackupsSheet({
  ex,
  slot,
  routine,
  subs: initial,
  configs: initialConfigs,
  onChange,
  close,
}: BackupsSheetProps) {
  const live = useStore((s) => s.S)
  const [subs, setSubs] = useState(() => cleanBackups(initial, ex.id, (id) => !!EXIDX[id]))
  const [configs, setConfigs] = useState(() => cleanBackupConfigs(initialConfigs, subs))
  // The newest list, for a plan saved from the sheet stacked over this one.
  const latest = useRef({ subs, configs })
  const set = (nextSubs: string[], nextConfigs: BackupConfigs = latest.current.configs) => {
    const kept = cleanBackupConfigs(nextConfigs, nextSubs)
    latest.current = { subs: nextSubs, configs: kept }
    setSubs(nextSubs)
    setConfigs(kept)
    onChange(nextSubs, kept)
  }
  const add = () => {
    const picker = exercisePicker(
      (pick) => {
        picker.close()
        set(cleanBackups([...latest.current.subs, pick.id], ex.id, (id) => !!EXIDX[id]))
      },
      { title: 'Add a backup', like: ex.id },
    )
  }
  const suggestions =
    subs.length < MAX_BACKUPS
      ? backupSuggestions(allExercises(live), ex, {
          taken: subs,
          available: (e) => exAvailable(live, e),
          n: Math.min(3, MAX_BACKUPS - subs.length),
        })
      : []
  const configure = (b: Exercise) => {
    const own = latest.current.configs[b.id]
    // Opened on what it would do today: its own plan, else the slot's carried over as a swap would.
    const start = own
      ? { ...own }
      : replaceSlotExercise({ ...(slot || {}), id: ex.id }, b.id, useStore.getState().S, routine?.id)
    exConfigSheet(
      b,
      start,
      (cfg) => set(latest.current.subs, { ...latest.current.configs, [b.id]: cfg }),
      null,
      routine,
    )
  }
  return (
    <>
      <h3>{`Backups for ${exerciseNameText(ex)}`}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Machine taken? Pick what you’d do instead, and a swap mid-workout offers these first.
      </div>
      {subs.length > 0 && (
        <div className="sect-b" style={{ marginBottom: 12 }}>
          {subs
            .map((id) => EXIDX[id])
            .filter((b): b is Exercise => !!b)
            .map((b) => (
              <div key={b.id} className="lrow backup-row">
                <button
                  type="button"
                  className={'backup-open ' + stylex.props(styles.backupOpen).className}
                  onClick={() => configure(b)}
                >
                  <span className="lrow-m">
                    <span className="lrow-t">{exerciseNameText(b)}</span>
                    <span className="lrow-s">
                      {configs[b.id]
                        ? exLine(
                            viewTarget(live, b.id, { ...configs[b.id], id: b.id }),
                            exUnitOf(live, b.id),
                            speedUnitOf(live),
                          )
                        : 'Same plan as this exercise. Tap to give it its own.'}
                    </span>
                  </span>
                  <Icon name="chevronRight" className="lrow-c" />
                </button>
                <button
                  type="button"
                  className="iconbtn"
                  aria-label={`Remove “${exerciseNameText(b)}”`}
                  onClick={() => set(latest.current.subs.filter((x) => x !== b.id))}
                >
                  <Icon name="xmark" />
                </button>
              </div>
            ))}
        </div>
      )}
      {/* A few to add in one tap (#1003): no Coach needed, from what this gym has. */}
      {suggestions.length > 0 && (
        <>
          <h4 className="sec">Suggested</h4>
          <div className="sect-b" style={{ marginBottom: 12 }}>
            {suggestions.map((b) => (
              <div key={b.id} className="lrow backup-row backup-suggest">
                <span className="lrow-m">
                  <span className="lrow-t">{exerciseNameText(b)}</span>
                  <span className="lrow-s">
                    {[b.eq ? b.eq : '', b.tg ? MUSCLE_NAME[b.tg] || b.tg : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <button
                  type="button"
                  className="iconbtn"
                  aria-label={`Add “${exerciseNameText(b)}” as a backup`}
                  onClick={() => set(cleanBackups([...latest.current.subs, b.id], ex.id, (id) => !!EXIDX[id]))}
                >
                  <Icon name="plus" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {subs.length < MAX_BACKUPS ? (
        <Button icon="plus" onClick={add}>
          Add a backup
        </Button>
      ) : (
        <div className="small dim">That’s plenty of backups.</div>
      )}
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Done
      </Button>
    </>
  )
}

/** Opens the backups sheet; for the Solid config sheet (migration-plan.md, B7), which cannot draw it. */
export const backupsSheet = (props: Omit<BackupsSheetProps, 'close'>) =>
  useUI.getState().openSheet((close) => <BackupsSheet {...props} close={close} />)
