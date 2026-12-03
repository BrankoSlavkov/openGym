/** @jsxImportSource @solidjs/web */
// The tempo picker (#572), in Solid (migration-plan.md, E1; the React one is in Tempo.tsx, kept for
// the React workout until E3): a tempo like 3-1-1-0 for an exercise or one set. The digits and
// presets are tempo-core.ts.
import { createMemo, createSignal, For, Show, untrack, type Element as SolidElement } from 'solid-js'
import { PHASES } from '../../lib/tempo.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Tempo.styles.ts'
import { Button, Row, Section, Stepper, Switch } from '../ui.solid.ts'
import { clampDigit, DIGIT_LABEL, editorState, PRESETS, startState, tempoOfDigits, type Digits } from './tempo-core.ts'

/** The tempo picker. `onDone(tempo | null)`: null takes the tempo away. */
export interface TempoSheetOptions {
  title?: string
  value?: string | null
  onDone: (tempo: string | null) => void
  clearLabel?: string
  footer?: SolidElement
}

export function TempoEditor(props: TempoSheetOptions & { close: () => void }) {
  const start = untrack(() => startState(props.value))
  const [p, setP] = createSignal<Digits>(start.p)
  const [explosive, setExplosive] = createSignal(start.explosive)
  const tempo = createMemo(() => tempoOfDigits(p(), explosive()))
  const pick = (s: string) => {
    const q = editorState(s)
    if (!q) return
    setExplosive(q.explosive)
    setP(q.p)
  }
  return (
    <>
      <h3>{props.title || 'Tempo'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Seconds for each part of a rep: lower, pause, lift, squeeze. 3-1-1-0 is three down, one at the bottom, one up,
        straight into the next.
      </div>
      <div {...sx('tempo-big', styles.tempoBig)} aria-live="polite">
        {tempo() || '0-0-0-0'}
      </div>
      <div class="intg-chips" style={{ 'margin-bottom': '14px' }}>
        <For each={PRESETS} keyed={false}>
          {(s) => (
            <button
              type="button"
              class={['btn xs intg-chip', { tinted: s() === tempo() }]}
              aria-pressed={s() === tempo() ? 'true' : 'false'}
              onClick={() => pick(s())}
            >
              {s()}
            </button>
          )}
        </For>
      </div>
      <For each={PHASES} keyed={false}>
        {(ph) => (
          <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
            <Stepper
              label={DIGIT_LABEL[ph()]}
              value={p()[ph()]}
              step={1}
              min={0}
              max={9}
              decimal={false}
              disabled={ph() === 'up' && explosive()}
              display={ph() === 'up' && explosive() ? 'X' : undefined}
              onChange={(v) => setP((x) => ({ ...x, [ph()]: clampDigit(v) }))}
            />
          </div>
        )}
      </For>
      <Section>
        <Row
          icon="bolt"
          iconTint="var(--orange)"
          title="Explosive lift (X)"
          subtitle="Up as fast as you can. The guide gives it one quick second."
        >
          <Switch aria-label="Explosive lift (X)" checked={explosive()} onChange={setExplosive} />
        </Row>
      </Section>
      <Show when={props.footer}>
        <p class="sect-f" style={{ 'margin-top': '-8px' }}>
          {props.footer}
        </p>
      </Show>
      <Button variant="primary" disabled={!tempo()} onClick={() => props.onDone(tempo())}>
        Save
      </Button>
      <Show when={props.value}>
        <div style={{ height: '8px' }} />
        <Button variant="plain" onClick={() => props.onDone(null)}>
          {props.clearLabel || 'No tempo'}
        </Button>
      </Show>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

export function tempoSheet(opts: TempoSheetOptions) {
  openSolidSheet((close) => (
    <TempoEditor
      {...opts}
      onDone={(v) => {
        close()
        opts.onDone(v)
      }}
      close={close}
    />
  ))
}
