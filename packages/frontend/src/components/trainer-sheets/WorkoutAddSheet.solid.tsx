/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../TrainerSheets.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerSheets.styles.ts'
import { createSignal, createStore, createMemo, For, Show } from 'solid-js'
import { readOps } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { trainerError, exName } from '../../lib/trainer-core.ts'
import { sendTrainerOps } from '../../data/trainer.solid.ts'
import { CATALOGUE, searchExercises } from '../../lib/exercises.ts'
import { Button, TextField, NumberField, SearchField } from '../ui.solid.ts'
import DateField from '../DateField.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { sentToast } from './model.ts'
import { landsLine } from './model.ts'
import type { LogSheetProps } from './model.ts'
import type { Field } from './model.ts'
import type { FieldValue } from './model.ts'

/** A workout the member did with the trainer, logged for them: a date, a name, exercises and sets. */
type DraftSet = { w: FieldValue; r: FieldValue }

type DraftEntry = { id: string; sets: DraftSet[] }

export function WorkoutAddSheet(props: LogSheetProps & { recent?: string[] }) {
  const toast = useUI.getState().toast
  const [d, setD] = createSignal(todayISO())
  const [name, setName] = createSignal('')
  const [q, setQ] = createSignal('')
  const [draft, setDraft] = createStore({ list: [] as DraftEntry[] })
  const [busy, setBusy] = createSignal(false)
  const hits = createMemo(() => (q().trim() ? searchExercises(CATALOGUE, q()).slice(0, 6) : []))
  const add = (id: string) => {
    setDraft((state) => {
      state.list.push({
        id,
        sets: [
          { w: '', r: '' },
          { w: '', r: '' },
          { w: '', r: '' },
        ],
      })
    })
    setQ('')
  }
  const setOf = (i: number, j: number, f: Field, v: FieldValue) =>
    setDraft((state) => {
      const set = state.list[i]?.sets[j]
      if (set) set[f] = v
    })
  const entries = createMemo(() =>
    draft.list
      .map((x) => ({
        id: x.id,
        sets: x.sets.filter((s) => Number(s.r) > 0).map((s) => ({ w: Number(s.w) || 0, r: Number(s.r) })),
      }))
      .filter((x) => x.sets.length),
  )
  const go = () => {
    setBusy(true)
    sendTrainerOps({
      memberId: props.member.id,
      ops: [{ op: 'workout.add', workout: { d: d(), name: name().trim() || 'Workout', entries: entries() } }],
    })
      .then((r) => {
        toast(sentToast(readOps(r), props.member))
        props.close()
        props.done?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  const quick = createMemo(() => (props.recent ?? []).filter((id) => !draft.list.some((x) => x.id === id)).slice(0, 8))
  const picks = createMemo(() => (hits().length ? hits().map((e) => e.id) : quick()))
  return (
    <>
      <h3>{props.level === 'apply' ? 'Log a workout' : 'Suggest a workout'}</h3>
      <p class="intg-lead">For a session you ran together. {landsLine(props.level)}</p>
      <DateField value={d()} max={todayISO()} onChange={setD} label="Date" />
      <div style={{ height: '8px' }} />
      <TextField
        value={name()}
        onInput={(e) => setName(e.currentTarget.value)}
        maxlength={80}
        placeholder="Workout"
        aria-label="Name"
      />
      <For each={draft.list}>
        {(x, i) => (
          <div class="tr-card tr-edit-ex">
            <div class="tr-card-t tr-edit-h">
              <span>{exName(x.id, props.customEx)}</span>
              <button
                class="tr-x"
                onClick={() =>
                  setDraft((state) => {
                    state.list.splice(i(), 1)
                  })
                }
                aria-label={`Remove ${exName(x.id, props.customEx)}`}
              >
                <Icon name="xmark" />
              </button>
            </div>
            <For each={x.sets}>
              {(s, j) => (
                <div class="tr-set">
                  <span class={sx('tr-set-l', styles.trSetL).class}>{`Set ${j() + 1}`}</span>
                  <NumberField
                    value={s.w}
                    onChange={(v) => setOf(i(), j(), 'w', v)}
                    nullable
                    class="tr-num"
                    aria-label={`${`Set ${j() + 1}`}: weight`}
                  />
                  <span class="muted">{props.unit} ×</span>
                  <NumberField
                    value={s.r}
                    onChange={(v) => setOf(i(), j(), 'r', v)}
                    decimal={false}
                    nullable
                    class="tr-num"
                    aria-label={`${`Set ${j() + 1}`}: reps`}
                  />
                </div>
              )}
            </For>
            <Show when={x.sets.length < 30}>
              <Button
                size="xs"
                variant="plain"
                icon="plus"
                onClick={() =>
                  setDraft((state) => {
                    const sets = state.list[i()]?.sets
                    const lastSet = sets?.at(-1)
                    if (sets && lastSet) sets.push({ ...lastSet })
                  })
                }
              >
                Add set
              </Button>
            </Show>
          </div>
        )}
      </For>
      <Show when={draft.list.length < 40}>
        <>
          <div style={{ height: '10px' }} />
          <SearchField
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
            onClear={() => setQ('')}
            placeholder="Add an exercise"
            aria-label="Add an exercise"
          />
          <Show when={picks().length > 0}>
            <div class={sx('tr-pick', styles.trPick).class}>
              <For each={picks()}>
                {(id) => (
                  <button class={sx('tr-pick-i', componentStyles.trPickI).class} onClick={() => add(id)}>
                    <Icon name="plus" />
                    {exName(id, props.customEx)}
                  </button>
                )}
              </For>
            </div>
          </Show>
        </>
      </Show>
      <div style={{ height: '12px' }} />
      <Button variant="primary" icon="check" disabled={busy() || !entries().length} onClick={go}>
        {props.level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}
