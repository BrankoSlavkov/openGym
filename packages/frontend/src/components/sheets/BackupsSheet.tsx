/** @jsxImportSource @solidjs/web */
// The slot's planned substitutes: listed, each removable, and added from the library (the same
// picker a swap uses, opened on the same muscle). A tap on one sets its own plan (#978): sets,
// reps, weight, rest and progression, as for any exercise; until then it takes the slot's.
// (migration-plan.md, B8; was BackupsSheet.tsx.)
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { styles } from '../../sheets.styles.ts'
import { useStore } from '../../store/useStore.ts'
import { exUnitOf, viewTarget } from '../../lib/ex-unit.ts'
import { EXIDX, allExercises } from '../../lib/exercises.ts'
import { exAvailable } from '../../lib/equipment.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exLine } from '../../lib/history.ts'
import { cleanBackups, cleanBackupConfigs, MAX_BACKUPS } from '../../lib/routine-backups.ts'
import { replaceSlotExercise } from '../../lib/routines.ts'
import { backupSuggestions } from '../../lib/backup-suggestions.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import type { Exercise, RoutineSlot, Routine } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { exConfigSheet, exercisePicker } from './solid-sheets-lazy.ts'
import type { Ex } from './shared/store.ts'

type BackupConfigs = NonNullable<RoutineSlot['subCfg']>
export interface BackupsOptions {
  ex: Ex
  slot?: Partial<RoutineSlot> | null
  routine?: Routine | null
  subs?: readonly string[] | null
  configs?: BackupConfigs | null
  onChange: (subs: string[], configs: BackupConfigs) => void
}

const known = (id: string) => !!EXIDX[id]

function BackupsSheet(props: { o: BackupsOptions; close: () => void }) {
  const o = props.o
  const live = useStore.select((s) => s.S)
  const first = untrack(() => cleanBackups(o.subs, o.ex.id, known))
  const [subs, setSubs] = createSignal(first)
  const [configs, setConfigs] = createSignal(untrack(() => cleanBackupConfigs(o.configs, first)))
  // The newest list, for a plan saved from the sheet stacked over this one.
  let latest = { subs: first, configs: untrack(configs) }
  const set = (nextSubs: string[], nextConfigs: BackupConfigs = latest.configs) => {
    const kept = cleanBackupConfigs(nextConfigs, nextSubs)
    latest = { subs: nextSubs, configs: kept }
    setSubs(nextSubs)
    setConfigs(kept)
    o.onChange(nextSubs, kept)
  }
  const add = () => {
    const picker = exercisePicker(
      (pick) => {
        picker.close()
        set(cleanBackups([...latest.subs, pick.id], o.ex.id, known))
      },
      { title: 'Add a backup', like: o.ex.id },
    )
  }
  const listed = createMemo(() =>
    subs()
      .map((id) => EXIDX[id])
      .filter((b): b is Exercise => !!b),
  )
  const suggestions = createMemo(() =>
    subs().length < MAX_BACKUPS
      ? backupSuggestions(allExercises(live()), o.ex, {
          taken: subs(),
          available: (e) => exAvailable(live(), e),
          n: Math.min(3, MAX_BACKUPS - subs().length),
        })
      : [],
  )
  const configure = (b: Exercise) => {
    const own = latest.configs[b.id]
    // Opened on what it would do today: its own plan, else the slot's carried over as a swap would.
    const start = own
      ? { ...own }
      : replaceSlotExercise({ ...(o.slot || {}), id: o.ex.id }, b.id, useStore.getState().S, o.routine?.id)
    exConfigSheet(b, start, (cfg) => set(latest.subs, { ...latest.configs, [b.id]: cfg }), null, o.routine)
  }
  const planLine = (b: Exercise) => {
    const cfg = configs()[b.id]
    return cfg
      ? exLine(viewTarget(live(), b.id, { ...cfg, id: b.id }), exUnitOf(live(), b.id), speedUnitOf(live()))
      : 'Same plan as this exercise. Tap to give it its own.'
  }
  return (
    <>
      <h3>{`Backups for ${exerciseNameText(o.ex)}`}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Machine taken? Pick what you’d do instead, and a swap mid-workout offers these first.
      </div>
      <Show when={subs().length > 0}>
        <div class="sect-b" style={{ 'margin-bottom': '12px' }}>
          <For each={listed()}>
            {(b) => (
              <div class="lrow backup-row">
                <button type="button" {...sx('backup-open', styles.backupOpen)} onClick={() => configure(b)}>
                  <span class="lrow-m">
                    <span class="lrow-t">{exerciseNameText(b)}</span>
                    <span class="lrow-s">{planLine(b)}</span>
                  </span>
                  <Icon name="chevronRight" class="lrow-c" />
                </button>
                <button
                  type="button"
                  class="iconbtn"
                  aria-label={`Remove “${exerciseNameText(b)}”`}
                  onClick={() => set(latest.subs.filter((x) => x !== b.id))}
                >
                  <Icon name="xmark" />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
      {/* A few to add in one tap (#1003): no Coach needed, from what this gym has. */}
      <Show when={suggestions().length > 0}>
        <h4 class="sec">Suggested</h4>
        <div class="sect-b" style={{ 'margin-bottom': '12px' }}>
          <For each={suggestions()}>
            {(b) => (
              <div class="lrow backup-row backup-suggest">
                <span class="lrow-m">
                  <span class="lrow-t">{exerciseNameText(b)}</span>
                  <span class="lrow-s">
                    {[b.eq ? b.eq : '', b.tg ? MUSCLE_NAME[b.tg] || b.tg : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <button
                  type="button"
                  class="iconbtn"
                  aria-label={`Add “${exerciseNameText(b)}” as a backup`}
                  onClick={() => set(cleanBackups([...latest.subs, b.id], o.ex.id, known))}
                >
                  <Icon name="plus" />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={subs().length < MAX_BACKUPS} fallback={<div class="small dim">That’s plenty of backups.</div>}>
        <Button icon="plus" onClick={add}>
          Add a backup
        </Button>
      </Show>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

/** Opens the backups sheet (the routine editor's config sheet, BackupsRow.solid.tsx). */
export const backupsSheet = (o: BackupsOptions) => openSolidSheet((close) => <BackupsSheet o={o} close={close} />)
