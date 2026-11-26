/** @jsxImportSource @solidjs/web */
// Pyramid sets on the exercise config sheet (migration-plan.md, B7): a row per set, each with its own
// reps or Max, rest and weight. A set left at 0 weight starts from that same set last time (buildSets).
// Rows are kept by position, so a field keeps its focus while it is typed in.
import { For, Show } from 'solid-js'
import { nameIn } from '../../../lib/a11y-name.ts'
import { pyramidLabel, PYRAMID_MAX, MAX_PYRAMID_SETS, PYRAMID_PRESETS } from '../../../lib/pyramid.ts'
import Stepper from '../../Stepper.solid.tsx'
import Button from '../../Button.solid.tsx'
import type { ExConfigModel } from './create-ex-config.solid.ts'
import {
  addPyramidSet,
  pyramidPreset,
  removePyramidSet,
  setPyramidAt,
  setPyramidRestAt,
  setPyramidWeightAt,
} from './pyramid-draft.ts'

function PyramidSet(props: { m: ExConfigModel; p: number | 'max'; i: number }) {
  const m = props.m
  const set = () => `Set ${props.i + 1}`
  const list = () => m.c().pyramid || []
  return (
    <div style={{ 'margin-bottom': '10px' }}>
      <div class="row cfgrow" style={{ 'margin-bottom': '4px' }}>
        <Show
          when={props.p !== PYRAMID_MAX}
          fallback={
            <div class="small">
              <strong>{set()}</strong> · Max: as many reps as you can
            </div>
          }
        >
          <Stepper
            label={set()}
            value={props.p}
            step={m.perSide() ? 2 : 1}
            min={1}
            decimal={false}
            onChange={(v) => m.setC((x) => setPyramidAt(x, props.i, v))}
          />
        </Show>
        <Stepper
          label="Rest (s)"
          of={set()}
          value={(m.c().pyramidRest || [])[props.i] || 0}
          step={15}
          decimal={false}
          onChange={(v) => m.setC((x) => setPyramidRestAt(x, props.i, v))}
        />
      </div>
      {/* Bodyweight work has its one "Added" load below instead. */}
      <Show when={!m.bw()}>
        <div class="row cfgrow" style={{ 'margin-bottom': '4px' }}>
          <Stepper
            label={`Weight (${m.st().unit})`}
            of={set()}
            value={(m.c().pyramidWeight || [])[props.i] || 0}
            step={2.5}
            onChange={(v) => m.setC((x) => setPyramidWeightAt(x, props.i, v))}
          />
        </div>
      </Show>
      <div class="row" style={{ 'justify-content': 'flex-end', gap: '8px' }}>
        <Button
          size="sm"
          variant={props.p === PYRAMID_MAX ? 'primary' : 'plain'}
          aria-pressed={props.p === PYRAMID_MAX ? 'true' : 'false'}
          aria-label={nameIn(set(), 'Max')}
          onClick={() => {
            const max = props.p === PYRAMID_MAX
            const reps = m.c().reps || 10
            m.setC((x) => setPyramidAt(x, props.i, max ? reps : PYRAMID_MAX))
          }}
        >
          Max
        </Button>
        <Show when={list().length > 1}>
          <Button
            size="sm"
            icon="trash"
            aria-label={nameIn(set(), 'Remove set')}
            title="Remove set"
            onClick={() => m.setC((x) => removePyramidSet(x, props.i))}
          />
        </Show>
      </div>
    </div>
  )
}

export default function PyramidFields(props: { m: ExConfigModel }) {
  const m = props.m
  return (
    <div style={{ 'margin-top': '-10px', 'margin-bottom': '18px' }}>
      {/* Presets replace the list (and its rests and weights) in one tap; the sheet is not saved until Save. */}
      <div class="chips" style={{ 'margin-bottom': '10px' }}>
        <For each={PYRAMID_PRESETS}>
          {(preset) => (
            <button type="button" class="chip" onClick={() => m.setC((x) => pyramidPreset(x, preset))}>
              {pyramidLabel(preset)}
            </button>
          )}
        </For>
      </div>
      <For each={m.c().pyramid || []} keyed={false}>
        {(p, i) => <PyramidSet m={m} p={p()} i={i} />}
      </For>
      <Button
        size="sm"
        icon="plus"
        disabled={(m.c().pyramid || []).length >= MAX_PYRAMID_SETS}
        onClick={() => m.setC(addPyramidSet)}
      >
        Add set
      </Button>
      <div class="small dim" style={{ 'margin-top': '8px' }}>
        A set left at 0 rest uses the exercise’s rest.
      </div>
      <Show when={!m.bw()}>
        <div class="small dim" style={{ 'margin-top': '4px' }}>
          A set left at 0 weight starts from that set’s weight last time.
        </div>
      </Show>
    </div>
  )
}
