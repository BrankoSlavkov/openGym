/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, For, Show } from 'solid-js'
import { readAssign, type AssignResult, type Levels, type Person } from '../trainer-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { weekOrder, weekStartOf } from '../../lib/format.ts'
import { assignOutcome, assignResult, trainerError, weekdayName } from '../../lib/trainer-core.ts'
import { assignRoutine } from '../../data/trainer.solid.ts'
import { Section, Row, SelectRow, Button, TextArea } from '../ui.solid.ts'

/** Assign one of my routines to `members` ({ member, levels }[]), optionally onto a weekday. */
/** A member an assignment goes to, with what they let this trainer do. */
interface AssignTarget {
  member: Person
  levels: Levels
}

export function AssignSheet(props: { members: AssignTarget[]; close: () => void; done?: (r: AssignResult) => void }) {
  const toast = useUI.getState().toast
  const ownRoutines = useStore.select((s) => s.S.routines)
  const weekStart = useStore.select((s) => weekStartOf(s.S))
  const routines = createMemo(() => (ownRoutines() || []).filter((r) => r && r.ex?.length))
  const [rid, setRid] = createSignal<string | null>(() => routines()[0]?.id ?? null)
  const [day, setDay] = createSignal('')
  const [msg, setMsg] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const order = createMemo(() => weekOrder(weekStart()))
  const plan = createMemo(() => props.members.map((m) => ({ ...m, outcome: assignOutcome(m.levels) })))
  const n = createMemo(() => plan().filter((p) => p.outcome !== 'skipped').length)
  const go = () => {
    setBusy(true)
    assignRoutine({
      memberIds: props.members.map((m) => m.member.id),
      routineId: rid() ?? undefined,
      day: day() === '' ? undefined : +day(),
      message: msg().trim() || undefined,
    })
      .then((raw) => {
        const r = readAssign(raw)
        toast(assignResult(r))
        props.close()
        props.done?.(r)
      })
      .catch((e) => {
        setBusy(false)
        toast(trainerError(e))
      })
  }
  return (
    <Show
      when={routines().length}
      fallback={
        <>
          <h3>Assign a routine</h3>
          <p class="intg-lead">
            Build the routine in your own Plan tab first. It goes out as a copy, yours stays yours.
          </p>
          <Button onClick={props.close}>Close</Button>
        </>
      }
    >
      <>
        <h3>Assign a routine</h3>
        <Section>
          <SelectRow
            icon="dumbbell"
            iconTint="var(--acc)"
            title="Routine"
            value={rid()}
            options={routines().map((r): { value: string | null; label: string } => ({ value: r.id, label: r.name }))}
            onChange={setRid}
          />
          <SelectRow
            icon="calendar"
            iconTint="var(--orange)"
            title="On their week"
            value={day()}
            options={[
              { value: '', label: 'Not on a day' },
              ...order().map((d) => ({ value: String(d), label: `Every ${weekdayName(d)}` })),
            ]}
            onChange={setDay}
          />
        </Section>
        <div class="intg-field" style={{ margin: '0 0 14px' }}>
          <label class="intg-label" for="tr-msg">
            A word with it (optional)
          </label>
          <TextArea
            id="tr-msg"
            rows={2}
            maxlength={300}
            value={msg()}
            onInput={(e) => setMsg(e.currentTarget.value)}
            placeholder="Focus on form, the weight can wait."
          />
        </div>
        <Section title="Who gets it" footer="They decide how far you may go. Suggestions wait for their yes.">
          <For each={plan()}>
            {(p) => (
              <Row
                title={p.member.name}
                value={
                  {
                    applied: 'Added directly',
                    suggested: 'As a suggestion',
                    skipped: 'Skipped, plans not shared',
                  }[p.outcome]
                }
                icon={p.outcome === 'applied' ? 'checkCircle' : p.outcome === 'suggested' ? 'lightbulb' : 'xmark'}
                iconTint={
                  p.outcome === 'applied' ? 'var(--green)' : p.outcome === 'suggested' ? 'var(--orange)' : 'var(--grey)'
                }
              />
            )}
          </For>
        </Section>
        <Button variant="primary" disabled={busy() || !n() || rid() == null} onClick={go}>
          {n() ? `Send to ${n()}` : 'Nobody can take it'}
        </Button>
        <div style={{ height: '8px' }} />
        <Button onClick={props.close}>Cancel</Button>
      </>
    </Show>
  )
}
