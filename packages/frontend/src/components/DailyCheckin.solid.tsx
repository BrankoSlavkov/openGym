/** @jsxImportSource @solidjs/web */
// The daily-form check-in before a workout (lib/daily-form.js), in Solid (migration-plan.md, C1),
// beside the React one (DailyCheckin.tsx) until the start flow converts: four quick 1-to-5 answers,
// all optional, then Start. On a rough day it offers to go lighter, never picks it for you.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { componentStyles, styles } from './DailyCheckin.styles.ts'
import { sx } from '../solid/sx.ts'
import Button from './Button.solid.tsx'
import Segmented from './ui/Segmented.solid.tsx'
import Icon from './Icon.solid.tsx'
import { FORM_KEYS, isRough, type FormKey } from '../lib/daily-form.ts'
import type { DailyFormLighter } from '../lib/domain-types.ts'
import { FORM_ROWS, lighterOptions, pipLabel, type Answers, type LighterChoice } from './daily-checkin-core.ts'

function Scale(props: { k: FormKey; value: number | null; onChange: (value: number | null) => void }) {
  const row = () => FORM_ROWS[props.k]()
  const id = () => 'dfc-' + props.k
  return (
    <div {...sx('dfc-row', styles.dfcRow)}>
      <div {...sx('dfc-q', componentStyles.dfcQ)} id={id()}>
        <Icon name={row().icon} />
        <span>{row().label}</span>
      </div>
      <div {...sx('dfc-scale', styles.dfcScale)} role="radiogroup" aria-labelledby={id()}>
        <For each={[1, 2, 3, 4, 5]}>
          {(n) => (
            <button
              type="button"
              role="radio"
              aria-checked={props.value === n ? 'true' : 'false'}
              aria-label={pipLabel(n, row())}
              class={'dfc-pip' + (props.value === n ? ' on' : '')}
              onClick={() => props.onChange(props.value === n ? null : n)}
            >
              {n}
            </button>
          )}
        </For>
      </div>
      <div {...sx('dfc-ends', componentStyles.dfcEnds)} aria-hidden="true">
        <span>{row().lo}</span>
        <span>{row().hi}</span>
      </div>
    </div>
  )
}

/**
 * `lighter`: which ways of going lighter this session can take (['load', 'sets'], from
 * lib/daily-form.js canGoLighter). `onDone({ form, lighter })` starts the workout; `onSkip()`
 * starts it as planned.
 */
export default function DailyCheckin(props: {
  lighter?: readonly DailyFormLighter[]
  onDone: (result: { form: Answers; lighter: DailyFormLighter | null }) => void
  onSkip: () => void
}) {
  const [f, setF] = createSignal<Answers>({ sleep: null, energy: null, sore: null, stress: null })
  const [pick, setPick] = createSignal<LighterChoice>('planned')
  const lighter = () => props.lighter ?? []
  const set = (k: FormKey) => (v: number | null) => setF((x) => ({ ...x, [k]: v }))
  const rough = createMemo(() => isRough(f()) && lighter().length > 0)
  const answered = createMemo(() => FORM_KEYS.some((k) => f()[k] != null))
  const start = () =>
    props.onDone({ form: f(), lighter: rough() && pick() !== 'planned' ? (pick() as DailyFormLighter) : null })
  return (
    <div class="dfc">
      <h3>How are you today?</h3>
      <div class="muted small dfc-sub">Tap what fits, skip what does not.</div>
      <For each={FORM_KEYS}>
        {(k) => (
          <div>
            <Scale k={k} value={f()[k]} onChange={set(k)} />
          </div>
        )}
      </For>
      <Show when={rough()}>
        <div {...sx('dfc-light', componentStyles.dfcLight)} role="group" aria-label="Take it easier today?">
          <div {...sx('dfc-light-t', styles.dfcLightT)}>Rough one. Take it easier today?</div>
          <Segmented
            class="seg-inline"
            options={lighterOptions(lighter())}
            value={pick()}
            onChange={(v) => setPick(() => v)}
          />
          <div class="small muted">
            {pick() === 'planned'
              ? 'Your call. Nothing changes unless you pick it.'
              : 'Just today. This session sits out of progression, so your next targets stay put.'}
          </div>
        </div>
      </Show>
      <Button variant="primary" icon="play" onClick={start}>
        {answered() ? 'Start workout' : 'Start without answering'}
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.onSkip()}>
        Skip for today
      </Button>
    </div>
  )
}
