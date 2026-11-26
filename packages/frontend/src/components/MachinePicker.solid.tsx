/** @jsxImportSource @solidjs/web */
// "Which machines does your gym have?" (#923): the machine cards of an equipment profile, in Solid
// (migration-plan.md, B3; the React "Not at my gym" button stays in MachinePicker.tsx). The rules
// live in lib/machine-kinds.ts; this is only how they are shown.
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { MACHINE_GROUPS, MACHINE_KINDS, KIND_IDS, KIND_COUNT, searchKinds } from '../lib/machine-kinds.ts'
import type { MachineKind } from '../lib/machine-kinds.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { componentStyles, styles } from './MachinePicker.styles.ts'
import Icon from './Icon.solid.tsx'
import Button from './Button.solid.tsx'
import { SearchField } from './ui/fields.solid.tsx'

export interface MachinePickerOptions {
  gymName?: string
  /** The kind ids ticked when the sheet opens. */
  initial: readonly string[]
  onDone: (kinds: string[]) => void
}

const countText = (id: string) => {
  const n = KIND_COUNT[id] || 0
  return n === 1 ? `${n} exercise` : `${n} exercises`
}

function KindCard(props: { kind: MachineKind; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      class={['mk-card', { on: props.on }]}
      aria-pressed={props.on ? 'true' : 'false'}
      onClick={() => props.onToggle()}
    >
      <span class="mk-ic" aria-hidden="true">
        <Icon name={props.kind.icon} />
      </span>
      <span {...sx('mk-tx', styles.mkTx)}>
        <span {...sx('mk-n', styles.mkN)}>{props.kind.label()}</span>
        <span {...sx('mk-c', styles.mkC)}>{countText(props.kind.id)}</span>
      </span>
      <span class="mk-ck" aria-hidden="true">
        <Show when={props.on}>
          <Icon name="check" />
        </Show>
      </span>
    </button>
  )
}

function MachinePicker(props: MachinePickerOptions & { close: () => void }) {
  const [on, setOn] = createSignal(new Set<string>(untrack(() => props.initial)))
  const [q, setQ] = createSignal('')
  const shown = createMemo(() => new Set(searchKinds(q()).map((k) => k.id)))
  const edit = (fn: (n: Set<string>) => void) =>
    setOn((s) => {
      const n = new Set(s)
      fn(n)
      return n
    })
  const toggle = (id: string) => edit((n) => (n.has(id) ? n.delete(id) : n.add(id)))
  const setGroup = (ids: readonly string[], v: boolean) =>
    edit((n) => ids.forEach((id) => (v ? n.add(id) : n.delete(id))))
  const everything = createMemo(() => on().size === KIND_IDS.length)
  const save = () => {
    props.onDone(KIND_IDS.filter((id) => on().has(id)))
    props.close()
  }
  return (
    <>
      <h3>{props.gymName ? `Which machines does ${props.gymName} have?` : 'Which machines does your gym have?'}</h3>
      <p class="small dim" style={{ margin: '0 0 12px' }}>
        Tap the ones that are there. The rest stop turning up in the picker, swaps, plans and the Coach.
      </p>
      <div class="picker-search mk-search">
        <SearchField
          value={q()}
          onInput={(e) => setQ(e.currentTarget.value)}
          onClear={() => setQ('')}
          placeholder="Search machines, like leg press or LP"
          aria-label="Search machines"
        />
      </div>
      <div class="row" style={{ gap: '8px', margin: '10px 0 2px' }}>
        <span class="small dim" role="status" style={{ flex: '1' }}>
          {`${on().size} of ${KIND_IDS.length} picked`}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setOn(new Set(everything() ? [] : KIND_IDS))}>
          {everything() ? 'Clear all' : 'Pick all'}
        </Button>
      </div>
      <For each={MACHINE_GROUPS}>
        {(g) => {
          const kinds = createMemo(() => MACHINE_KINDS.filter((k) => k.group === g.id && shown().has(k.id)))
          const ids = createMemo(() => kinds().map((k) => k.id))
          const all = createMemo(() => ids().every((id) => on().has(id)))
          const none = createMemo(() => !ids().some((id) => on().has(id)))
          return (
            <Show when={kinds().length > 0}>
              <section aria-label={g.label()}>
                <div {...sx('mk-gh', componentStyles.mkGh)}>
                  <h4 class="sec">{g.label()}</h4>
                  <button
                    type="button"
                    {...sx('mk-gb', styles.mkGb)}
                    disabled={all()}
                    onClick={() => setGroup(ids(), true)}
                    aria-label={`All of ${g.label()}`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    {...sx('mk-gb', styles.mkGb)}
                    disabled={none()}
                    onClick={() => setGroup(ids(), false)}
                    aria-label={`None of ${g.label()}`}
                  >
                    None
                  </button>
                </div>
                <div {...sx('mk-grid', styles.mkGrid)}>
                  <For each={kinds()}>
                    {(k) => <KindCard kind={k} on={on().has(k.id)} onToggle={() => toggle(k.id)} />}
                  </For>
                </div>
              </section>
            </Show>
          )
        }}
      </For>
      <Show when={!shown().size}>
        <div class="empty">No machine by that name. “All other machines” has the odd ones.</div>
      </Show>
      <div class="mk-foot">
        <Button variant="primary" onClick={save}>
          Save
        </Button>
      </div>
    </>
  )
}

/** Opens the machine cards. `onDone(kinds)` gets the ticked kind ids (none ticked = no machines). */
export const machinePickerSheet = (opts: MachinePickerOptions) =>
  openSolidSheet((close) => (
    <MachinePicker gymName={opts.gymName} initial={opts.initial} onDone={opts.onDone} close={close} />
  ))
