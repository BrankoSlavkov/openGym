/** @jsxImportSource @solidjs/web */
// The planned intensifier on the exercise config sheet (migration-plan.md, B7): a drop-set, a
// rest-pause or a cluster, with its own numbers and a line saying what every set becomes. Not
// offered on a pyramid, which already shapes every set.
import { createMemo, Match, Show, Switch } from 'solid-js'
import type { Intensifier } from '../../../lib/domain-types.ts'
import Stepper from '../../Stepper.solid.tsx'
import Segmented from '../../ui/Segmented.solid.tsx'
import { SelectRow } from '../../ui/select.solid.tsx'
import { intensifierFor, patchIntensifier } from './config-draft.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

type Kind = Intensifier['type']
type Of<T extends Kind> = Extract<Intensifier, { type: T }>

function Pair(props: {
  m: ExConfigModel
  a: [label: string, value: number | null, step: number, min: number, set: (v: number) => void]
  b: [label: string, value: number | null, step: number, min: number, set: (v: number) => void]
  style?: Record<string, string>
}) {
  return (
    <div class="row cfgrow" style={props.style ?? { 'margin-bottom': '8px' }}>
      <Stepper
        label={props.a[0]}
        value={props.a[1]}
        step={props.a[2]}
        min={props.a[3]}
        decimal={false}
        onChange={(v) => props.a[4](v)}
      />
      <Stepper
        label={props.b[0]}
        value={props.b[1]}
        step={props.b[2]}
        min={props.b[3]}
        decimal={false}
        onChange={(v) => props.b[4](v)}
      />
    </div>
  )
}

/** What every set becomes. */
function note(i: Intensifier, reps: number) {
  if (i.type === 'dropset')
    return i.on === 'last'
      ? `Your last set becomes a drop-set: after it, ${i.count} drop(s) with no rest, each about ${i.pct}% lighter. The other sets stay straight.`
      : `Every set becomes a drop-set: after the main set, ${i.count} drop(s) with no rest, each about ${i.pct}% lighter.`
  if (i.type === 'cluster')
    return `Every set becomes a cluster: ${reps} reps in mini-sets of ${i.size}, ${i.restSec}s to breathe between them, same weight throughout. Heavy work with fewer ugly last reps.`
  return `Every set becomes rest-pause: ${reps} reps to start, then ${i.totalReps} more split into short bursts, ${i.restSec}s rest before each, roughly halving each time.`
}

export default function SetTypeFields(props: { m: ExConfigModel }) {
  const m = props.m
  const int = createMemo(() => m.c().intensifier)
  const of = <T extends Kind>(t: T) => {
    const i = int()
    return i?.type === t ? (i as Of<T>) : undefined
  }
  const patch = <T extends Kind>(t: T, p: Partial<Of<T>>) => m.setC((x) => patchIntensifier(x, t, p))
  return (
    <>
      <h4 class="sec">Set type</h4>
      <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
        <SelectRow
          title="Intensifier"
          sheetTitle="Intensifier"
          value={int()?.type || ''}
          onChange={(v) => {
            const pause = m.st().restPauseSec
            m.setC((x) => ({ ...x, intensifier: intensifierFor(x, v, pause) }))
          }}
          options={[
            { value: '', label: 'None' },
            { value: 'dropset', label: 'Drop-set' },
            { value: 'restpause', label: 'Rest-pause' },
            { value: 'cluster', label: 'Cluster' },
          ]}
        />
      </div>
      <Switch>
        <Match when={of('dropset')}>
          {(d) => (
            <>
              {/* Reddit: drops on the last set only, planned once instead of added every session. */}
              <Segmented
                class="seg-drops"
                value={d().on === 'last' ? 'last' : 'all'}
                onChange={(v: string) => patch('dropset', { on: v === 'last' ? 'last' : undefined })}
                options={[
                  { value: 'all', label: 'Every set' },
                  { value: 'last', label: 'Last set only' },
                ]}
              />
              <Pair
                m={m}
                style={{ 'margin-bottom': '8px', 'margin-top': '8px' }}
                a={['Drops', d().count ?? null, 1, 1, (v) => patch('dropset', { count: v })]}
                b={['Weight drop (%)', d().pct ?? null, 5, 5, (v) => patch('dropset', { pct: v })]}
              />
            </>
          )}
        </Match>
        <Match when={of('restpause')}>
          {(r) => (
            <Pair
              m={m}
              a={['Rest-pause reps', r().totalReps ?? null, 1, 1, (v) => patch('restpause', { totalReps: v })]}
              b={['Rest (s)', r().restSec ?? null, 5, 5, (v) => patch('restpause', { restSec: v })]}
            />
          )}
        </Match>
        <Match when={of('cluster')}>
          {(k) => (
            <Pair
              m={m}
              a={['Reps per mini-set', k().size ?? null, 1, 1, (v) => patch('cluster', { size: v })]}
              b={['Rest (s)', k().restSec ?? null, 5, 5, (v) => patch('cluster', { restSec: v })]}
            />
          )}
        </Match>
      </Switch>
      <Show when={int()?.type ? int() : null}>
        {(i) => (
          <div class="small dim" style={{ 'margin-top': '-2px', 'margin-bottom': '18px' }}>
            {note(i(), m.c().reps || 0)}
          </div>
        )}
      </Show>
    </>
  )
}
