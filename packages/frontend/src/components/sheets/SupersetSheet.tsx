/** @jsxImportSource @solidjs/web */
// A group's settings (Solid, migration-plan.md B6; was SupersetSheet.tsx): its name (#292), and how
// it is done (lib/circuit.ts). A superset at your own pace, or on the clock: a circuit, an AMRAP, an
// EMOM, intervals or the run/walk program. Each type shows only what it needs.
import { createMemo, createSignal, Match, Show, Switch as Pick, untrack } from 'solid-js'
import { durationSheet } from '../DurationWheel.solid.tsx'
import { SG_NAME_MAX } from '../../lib/superset-meta.ts'
import { cleanCircuit, defaultCircuit, RUNWALK, RUNWALK_WARM } from '../../lib/circuit.ts'
import { modeName, MODE_HINT } from '../../lib/circuit-copy.ts'
import { REST_MAX, fmtRest, fmtDuration } from '../../lib/duration.ts'
import type { CircuitConfig } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import { Button, Row, SelectRow, Stepper } from '../ui.solid.ts'

const CIRCUIT_TYPES = ['superset', 'circuit', 'amrap', 'emom', 'intervals', 'runwalk'] as const
type CircuitType = (typeof CIRCUIT_TYPES)[number]
/** The numbers a group's clock is set by. */
type CircuitField = 'rounds' | 'gap' | 'cap' | 'every' | 'count' | 'work' | 'rest' | 'level'
const typeOf = (c: CircuitConfig | null): CircuitType =>
  !c ? 'superset' : c.program === 'runwalk' ? 'runwalk' : c.mode
const typeName = (v: CircuitType) =>
  v === 'superset' ? 'Superset' : modeName(v === 'runwalk' ? { program: 'runwalk' } : { mode: v })

/** A group's name, rest between rounds and clock (lib/circuit.ts). */
export interface SupersetMeta {
  name?: string
  rest?: number
  circuit?: CircuitConfig | null
}
type SaveMeta = (meta: { name: string; rest: number; circuit: CircuitConfig | null }) => void

function SupersetSettings(props: { meta: SupersetMeta; onSave: SaveMeta; close: () => void; single: boolean }) {
  const meta = untrack(() => props.meta)
  let input: HTMLInputElement | undefined
  const onFocus = createSheetKeyboard(() => input)
  const [name, setName] = createSignal(meta.name || '')
  const [rest, setRest] = createSignal(meta.rest || 0)
  const [circuit, setCircuitCfg] = createSignal<CircuitConfig | null>(cleanCircuit(meta.circuit))
  const type = createMemo(() => typeOf(circuit()))
  const patch = (field: CircuitField, v: number) => setCircuitCfg((c) => cleanCircuit({ ...c, [field]: v }))
  const save = () => {
    props.onSave({ name: name().trim().slice(0, SG_NAME_MAX), rest: rest(), circuit: circuit() })
    props.close()
  }
  const pick = (v: CircuitType) => setCircuitCfg(v === 'superset' ? null : defaultCircuit(v))
  const options = CIRCUIT_TYPES.filter((v) => !(untrack(() => props.single) && v === 'superset')).map((v) => ({
    value: v,
    label: typeName(v),
    subtitle: MODE_HINT[v],
  }))
  const TimeRow = (p: {
    icon: string
    title: string
    field: CircuitField
    min?: number
    max?: number
    off?: string
  }) => (
    <Row
      icon={p.icon}
      iconTint="var(--orange)"
      title={p.title}
      value={fmtDuration(circuit()?.[p.field], p.off ? { off: p.off } : {})}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: p.title,
          value: circuit()?.[p.field],
          min: p.min ?? 0,
          max: p.max ?? REST_MAX,
          off: p.off ?? null,
          onDone: (v) => patch(p.field, v),
        })
      }
    />
  )
  const CountRow = (p: { icon: string; title: string; field: CircuitField; min: number; max: number }) => (
    <Row icon={p.icon} title={p.title}>
      <Stepper
        value={circuit()?.[p.field] ?? null}
        min={p.min}
        max={p.max}
        decimal={false}
        ariaLabel={p.title}
        onChange={(v) => patch(p.field, v)}
      />
    </Row>
  )
  const RoundRest = () => {
    const off = () => (type() === 'superset' ? 'Longest exercise rest' : 'Off')
    return (
      <Row
        icon="timer"
        iconTint="var(--orange)"
        title="Rest after each round"
        value={rest() > 0 ? fmtRest(rest()) : off()}
        accessory="chevron"
        onClick={() =>
          durationSheet({
            title: 'Rest after each round',
            value: rest(),
            max: REST_MAX,
            off: off(),
            footer:
              type() === 'superset' ? 'Without one, the superset rests as long as its longest exercise rest.' : null,
            onDone: setRest,
          })
        }
      />
    )
  }
  return (
    <>
      <h3>{type() === 'superset' ? 'Superset' : typeName(type())}</h3>
      <input
        ref={(n) => (input = n)}
        class="input"
        type="text"
        maxlength={SG_NAME_MAX}
        value={name()}
        placeholder="Name, e.g. Arm finisher"
        onFocus={onFocus}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
        }}
      />
      <div style={{ height: '12px' }} />
      <div class="list">
        <SelectRow
          icon="stopwatch"
          title="How it runs"
          sheetTitle="How it runs"
          value={type()}
          onChange={pick}
          options={options}
        />
      </div>
      <Show when={circuit()}>
        <div class="small dim" style={{ margin: '6px 2px 0' }}>
          {MODE_HINT[type()]}
        </div>
      </Show>
      <div style={{ height: '12px' }} />
      <div class="list">
        <Pick>
          <Match when={type() === 'superset'}>
            <RoundRest />
          </Match>
          <Match when={type() === 'circuit'}>
            <CountRow icon="repeat" title="Rounds" field="rounds" min={1} max={50} />
            <TimeRow icon="timer" title="Rest between stations" field="gap" max={300} off="Off" />
            <RoundRest />
          </Match>
          <Match when={type() === 'amrap'}>
            <TimeRow icon="stopwatch" title="Time cap" field="cap" min={60} max={3600} />
          </Match>
          <Match when={type() === 'emom'}>
            <TimeRow icon="stopwatch" title="A new interval every" field="every" min={10} max={600} />
            <CountRow icon="repeat" title="Intervals" field="count" min={1} max={99} />
          </Match>
          <Match when={type() === 'intervals'}>
            <TimeRow icon="bolt" title="Work" field="work" min={5} max={3600} />
            <TimeRow icon="timer" title="Rest" field="rest" max={600} off="Off" />
            <CountRow icon="repeat" title="Rounds" field="rounds" min={1} max={50} />
            <RoundRest />
          </Match>
          <Match when={type() === 'runwalk'}>
            <CountRow icon="figureRun" title="Level" field="level" min={1} max={RUNWALK.length} />
            <Row
              icon="info"
              title={`Run ${fmtDuration(circuit()?.work)}, walk ${fmtDuration(circuit()?.rest)}, ${circuit()?.rounds} times`}
              subtitle={`After a ${fmtDuration(RUNWALK_WARM)} warm-up walk.`}
            />
          </Match>
        </Pick>
      </div>
      <Show when={circuit()}>
        <div class="small dim" style={{ margin: '6px 2px 0' }}>
          Each exercise is a station. Its own reps and weight are what one round asks for.
        </div>
      </Show>
      <div style={{ height: '18px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}

export const supersetSheet = (meta: SupersetMeta, onSave: SaveMeta, opts: { single?: boolean } = {}) =>
  openSolidSheet((close) => <SupersetSettings meta={meta} onSave={onSave} close={close} single={!!opts.single} />)
