import { useRef, useState } from 'react'
import Stepper from '../Stepper.tsx'
import { durationSheet } from '../DurationWheel.tsx'
import { SG_NAME_MAX } from '../../lib/superset-meta.ts'
import { cleanCircuit, defaultCircuit, RUNWALK, RUNWALK_WARM } from '../../lib/circuit.ts'
import { modeName, MODE_HINT } from '../../lib/circuit-copy.ts'
import { REST_MAX, fmtRest, fmtDuration } from '../../lib/duration.ts'
import { Button, SelectRow, Row } from '../ui.tsx'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import type { CircuitConfig } from '../../lib/domain-types.ts'
import { ui } from './shared/store.ts'

// A superset's own name and rest between rounds (#292), from the routine editor.
// A group's settings: its name, and how it is done (lib/circuit.ts). A superset at your own pace,
// or on the clock: a circuit, an AMRAP, an EMOM, intervals or the run/walk program. Each type shows
// only what it needs, so an EMOM asks for two numbers and nothing else.
const CIRCUIT_TYPES = ['superset', 'circuit', 'amrap', 'emom', 'intervals', 'runwalk'] as const
type CircuitType = (typeof CIRCUIT_TYPES)[number]
/** The numbers a group's clock is set by. */
type CircuitField = 'rounds' | 'gap' | 'cap' | 'every' | 'count' | 'work' | 'rest' | 'level'
const typeOf = (c: CircuitConfig | null): CircuitType =>
  !c ? 'superset' : c.program === 'runwalk' ? 'runwalk' : c.mode
/** A group's name, rest between rounds and clock (lib/circuit.ts). */
export interface SupersetMeta {
  name?: string
  rest?: number
  circuit?: CircuitConfig | null
}
interface SupersetSettingsProps {
  meta: SupersetMeta
  onSave: (meta: { name: string; rest: number; circuit: CircuitConfig | null }) => void
  close: () => void
  single?: boolean
}
function SupersetSettings({ meta, onSave, close, single = false }: SupersetSettingsProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const onFocus = useSheetKeyboard(inputRef)
  const [name, setName] = useState(meta.name || '')
  const [rest, setRest] = useState(meta.rest || 0)
  const [circuit, setCircuitCfg] = useState<CircuitConfig | null>(cleanCircuit(meta.circuit))
  const type = typeOf(circuit)
  const patch = (field: CircuitField, v: number) => setCircuitCfg((c) => cleanCircuit({ ...c, [field]: v }))
  const save = () => {
    onSave({ name: name.trim().slice(0, SG_NAME_MAX), rest, circuit })
    close()
  }
  const pick = (v: CircuitType) => setCircuitCfg(v === 'superset' ? null : defaultCircuit(v))
  const typeName = (v: CircuitType) =>
    v === 'superset' ? 'Superset' : modeName(v === 'runwalk' ? { program: 'runwalk' } : { mode: v })
  const timeRow = (
    icon: string,
    title: string,
    field: CircuitField,
    { min = 0, max = REST_MAX, off = null }: { min?: number; max?: number; off?: string | null } = {},
  ) => (
    <Row
      icon={icon}
      iconTint="var(--orange)"
      title={title}
      value={fmtDuration(circuit?.[field], off ? { off } : {})}
      accessory="chevron"
      onClick={() => durationSheet({ title, value: circuit?.[field], min, max, off, onDone: (v) => patch(field, v) })}
    />
  )
  const countRow = (icon: string, title: string, field: CircuitField, min: number, max: number) => (
    <Row icon={icon} title={title}>
      <Stepper
        value={circuit?.[field] ?? null}
        min={min}
        max={max}
        decimal={false}
        ariaLabel={title}
        onChange={(v) => patch(field, v)}
      />
    </Row>
  )
  const roundRest = (
    <Row
      icon="timer"
      iconTint="var(--orange)"
      title="Rest after each round"
      value={rest > 0 ? fmtRest(rest) : type === 'superset' ? 'Longest exercise rest' : 'Off'}
      accessory="chevron"
      onClick={() =>
        durationSheet({
          title: 'Rest after each round',
          value: rest,
          max: REST_MAX,
          off: type === 'superset' ? 'Longest exercise rest' : 'Off',
          footer: type === 'superset' ? 'Without one, the superset rests as long as its longest exercise rest.' : null,
          onDone: setRest,
        })
      }
    />
  )
  return (
    <>
      <h3>{type === 'superset' ? 'Superset' : typeName(type)}</h3>
      <input
        ref={inputRef}
        className="input"
        type="text"
        maxLength={SG_NAME_MAX}
        value={name}
        placeholder="Name, e.g. Arm finisher"
        onFocus={onFocus}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
        }}
      />
      <div style={{ height: 12 }} />
      <div className="list">
        <SelectRow
          icon="stopwatch"
          title="How it runs"
          sheetTitle="How it runs"
          value={type}
          onChange={pick}
          options={CIRCUIT_TYPES.filter((v) => !(single && v === 'superset')).map((v) => ({
            value: v,
            label: typeName(v),
            subtitle: MODE_HINT[v],
          }))}
        />
      </div>
      {circuit && (
        <div className="small dim" style={{ margin: '6px 2px 0' }}>
          {MODE_HINT[type]}
        </div>
      )}
      <div style={{ height: 12 }} />
      <div className="list">
        {type === 'superset' && roundRest}
        {type === 'circuit' && (
          <>
            {countRow('repeat', 'Rounds', 'rounds', 1, 50)}
            {timeRow('timer', 'Rest between stations', 'gap', { max: 300, off: 'Off' })}
            {roundRest}
          </>
        )}
        {type === 'amrap' && timeRow('stopwatch', 'Time cap', 'cap', { min: 60, max: 3600 })}
        {type === 'emom' && (
          <>
            {timeRow('stopwatch', 'A new interval every', 'every', { min: 10, max: 600 })}
            {countRow('repeat', 'Intervals', 'count', 1, 99)}
          </>
        )}
        {type === 'intervals' && (
          <>
            {timeRow('bolt', 'Work', 'work', { min: 5, max: 3600 })}
            {timeRow('timer', 'Rest', 'rest', { max: 600, off: 'Off' })}
            {countRow('repeat', 'Rounds', 'rounds', 1, 50)}
            {roundRest}
          </>
        )}
        {type === 'runwalk' && (
          <>
            {countRow('figureRun', 'Level', 'level', 1, RUNWALK.length)}
            <Row
              icon="info"
              title={`Run ${fmtDuration(circuit?.work)}, walk ${fmtDuration(circuit?.rest)}, ${circuit?.rounds} times`}
              subtitle={`After a ${fmtDuration(RUNWALK_WARM)} warm-up walk.`}
            />
          </>
        )}
      </div>
      {circuit && (
        <div className="small dim" style={{ margin: '6px 2px 0' }}>
          Each exercise is a station. Its own reps and weight are what one round asks for.
        </div>
      )}
      <div style={{ height: 18 }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}
export const supersetSheet = (
  meta: SupersetMeta,
  onSave: SupersetSettingsProps['onSave'],
  opts: { single?: boolean } = {},
) => ui().openSheet((close) => <SupersetSettings meta={meta} onSave={onSave} close={close} single={!!opts.single} />)
