/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerSheets.styles.ts'
import { createSignal, createMemo, For } from 'solid-js'
import { readOps, type ProjectedSet, type ProjectedSide, type ProjectedWorkout } from '../trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate } from '../../lib/format.ts'
import { trainerError, exName } from '../../lib/trainer-core.ts'
import { sendTrainerOps } from '../../data/trainer.solid.ts'
import { Button, TextField, NumberField } from '../ui.solid.ts'
import { sentToast } from './model.ts'
import { landsLine } from './model.ts'
import type { LogSheetProps } from './model.ts'
import type { Field } from './model.ts'
import type { FieldValue } from './model.ts'

const isWarm = (s: ProjectedSet | null | undefined) => s?.phase === 'warmup' || (s?.phase == null && s?.warmup === true)

const SIDES = ['L', 'R'] as const

type SetChange = { e: number; s: number; ex: string | number; side?: 'L' | 'R'; w?: number; r?: number }

export function WorkoutEditSheet(props: LogSheetProps & { workout: ProjectedWorkout }) {
  const toast = useUI.getState().toast
  const [name, setName] = createSignal(() => props.workout.name || '')
  const [vals, setVals] = createSignal<Record<string, Partial<Record<Field, FieldValue>>>>({})
  const [busy, setBusy] = createSignal(false)
  const key = (e: number, s: number, side?: 'L' | 'R' | null) => `${e}.${s}.${side || ''}`
  const val = (k: string, f: Field, was: unknown) => {
    const v = vals()[k]?.[f]
    return v !== undefined ? v : was
  }
  const put = (k: string, f: Field, v: FieldValue) => setVals((x) => ({ ...x, [k]: { ...x[k], [f]: v } }))
  const changes = createMemo(() => {
    const changes: SetChange[] = []
    props.workout.entries.forEach((e, ei) =>
      e.sets.forEach((st, si) => {
        for (const side of st.sides ? SIDES : [null]) {
          const was: ProjectedSide = side ? st.sides?.[side] || {} : st,
            k = key(ei, si, side),
            c: Partial<Record<Field, number>> = {}
          for (const f of ['w', 'r'] as const) {
            const v = vals()[k]?.[f]
            if (v !== undefined && v !== null && v !== '' && +v !== Number(was[f] ?? 0)) c[f] = +v
          }
          if (Object.keys(c).length) changes.push({ e: ei, s: si, ex: e.id, ...(side ? { side } : {}), ...c })
        }
      }),
    )
    return changes
  })
  const renamed = createMemo(() =>
    name().trim() && name().trim() !== (props.workout.name || '') ? name().trim() : null,
  )
  const go = () => {
    setBusy(true)
    sendTrainerOps({
      memberId: props.member.id,
      ops: [{ op: 'workout.edit', id: props.workout.id, ...(renamed() ? { name: renamed() } : {}), sets: changes() }],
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
  const asField = (v: unknown): FieldValue => (typeof v === 'number' || typeof v === 'string' ? v : null)
  const row = (key: () => string, was: ProjectedSide, label: () => string) => (
    <div class="tr-set">
      <span class={sx('tr-set-l', styles.trSetL).class}>{label()}</span>
      <NumberField
        value={asField(val(key(), 'w', was.w ?? 0))}
        onChange={(v) => put(key(), 'w', v)}
        nullable
        class="tr-num"
        aria-label={`${label()}: weight`}
      />
      <span class="muted">{props.unit} ×</span>
      <NumberField
        value={asField(val(key(), 'r', was.r ?? 0))}
        onChange={(v) => put(key(), 'r', v)}
        decimal={false}
        nullable
        class="tr-num"
        aria-label={`${label()}: reps`}
      />
    </div>
  )
  return (
    <>
      <h3>{props.level === 'apply' ? 'Correct this workout' : 'Suggest a correction'}</h3>
      <p class="intg-lead">
        {fmtDate(props.workout.d)}. Fix a typo in what they logged. Nothing gets added or removed.{' '}
        {landsLine(props.level)}
      </p>
      <TextField value={name()} onInput={(e) => setName(e.currentTarget.value)} maxlength={80} aria-label="Name" />
      <For each={props.workout.entries}>
        {(e, ei) => (
          <div class="tr-card tr-edit-ex">
            <div class="tr-card-t">{exName(e.id, props.customEx)}</div>
            <For each={e.sets}>
              {(st, si) => {
                const n = () => (isWarm(st) ? 'Warm-up' : `Set ${si() + 1}`)
                const sides = st.sides
                return sides
                  ? SIDES.map((side) =>
                      row(
                        () => key(ei(), si(), side),
                        sides[side] || {},
                        () => `${n()} ${side === 'L' ? 'Left' : 'Right'}`,
                      ),
                    )
                  : row(() => key(ei(), si()), st, n)
              }}
            </For>
          </div>
        )}
      </For>
      <div style={{ height: '12px' }} />
      <Button variant="primary" icon="pencil" disabled={busy() || (!changes().length && !renamed())} onClick={go}>
        {props.level === 'apply' ? 'Save' : 'Send'}
      </Button>
    </>
  )
}
