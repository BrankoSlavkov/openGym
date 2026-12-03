/** @jsxImportSource @solidjs/web */
// The tempo guide for one set (#572), in Solid (migration-plan.md, E1; the React one is in Tempo.tsx,
// kept for the React workout until E3): it counts a set through the tempo, with a tone and a buzz at
// each phase so the phone can sit on the floor. The tones, buzzes and clock are tempo-core.ts.
import { createEffect, createMemo, createSignal, onCleanup, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { tempoSteps, tutSec, PHASE_LABEL } from '../../lib/tempo.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Tempo.styles.ts'
import { Button, Row, Section, Stepper, Switch } from '../ui.solid.ts'
import { clampReps, guideView, startGuide, startReps } from './tempo-core.ts'

/** The guide for one set: `reps` reps at `tempo`. `onTick` ticks the set off when it is done. */
export interface TempoGuideOptions {
  tempo: string | null
  reps: number
  name?: string
  onTick?: (() => void) | null
}

const setTempoSound = (v: boolean) =>
  useStore.getState().update((s) => {
    s.tempoSound = v
  })
const setTempoVibrate = (v: boolean) =>
  useStore.getState().update((s) => {
    s.tempoVibrate = v
  })

export function TempoGuide(props: TempoGuideOptions & { close: () => void }) {
  const soundOn = useStore.select((s) => s.S.tempoSound !== false)
  const buzzOn = useStore.select((s) => s.S.tempoVibrate !== false)
  const [reps, setReps] = createSignal(untrack(() => startReps(props.reps)))
  const [t0, setT0] = createSignal<number | null>(null) // ms when the first rep starts (after the count-in)
  const [now, setNow] = createSignal(Date.now())
  let silence = () => {}
  const clear = () => {
    silence()
    silence = () => {}
  }
  onCleanup(clear)
  const steps = createMemo(() => tempoSteps(props.tempo, reps()))
  // The clock ticks only while the guide runs.
  createEffect(t0, (start) => {
    if (start == null) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  })
  const start = () => {
    clear()
    const run = startGuide(steps(), soundOn(), buzzOn())
    silence = run.stop
    setT0(run.at0)
    setNow(Date.now())
  }
  const stop = () => {
    clear()
    setT0(null)
  }
  const view = createMemo(() => guideView(t0(), now(), steps()))
  const tut = createMemo(() => tutSec(props.tempo, reps()))
  const running = () => t0() != null && !view().done
  return (
    <>
      <h3>{`Tempo ${props.tempo}`}</h3>
      <Show when={props.name}>
        <div class="muted small" style={{ 'margin-bottom': '10px' }}>
          {props.name}
        </div>
      </Show>
      <div class={'tempo-stage' + (view().at ? ' ph-' + view().at?.step.phase : '')} role="timer" aria-live="polite">
        <Show when={t0() == null}>
          <div {...sx('tempo-phase', styles.tempoPhase)}>{`${reps()} reps`}</div>
          <div {...sx('tempo-sub', styles.tempoSub)}>{`${tut()} s under tension`}</div>
        </Show>
        <Show when={view().countIn}>
          {(n) => (
            <>
              <div {...sx('tempo-count', styles.tempoCount)}>{n()}</div>
              <div {...sx('tempo-sub', styles.tempoSub)}>Get set</div>
            </>
          )}
        </Show>
        <Show when={view().at}>
          {(at) => (
            <>
              <div {...sx('tempo-phase', styles.tempoPhase)}>{PHASE_LABEL[at().step.phase]}</div>
              <div {...sx('tempo-count', styles.tempoCount)}>{at().left}</div>
              <div {...sx('tempo-sub', styles.tempoSub)}>{`Rep ${at().step.rep} of ${reps()}`}</div>
            </>
          )}
        </Show>
        <Show when={view().done}>
          <div {...sx('tempo-phase', styles.tempoPhase)}>Done</div>
          <div {...sx('tempo-sub', styles.tempoSub)}>{`${tut()} s under tension. Lovely and slow.`}</div>
        </Show>
      </div>
      <Show when={t0() == null}>
        <div class="row cfgrow" style={{ 'margin-bottom': '8px' }}>
          <Stepper
            label="Reps"
            value={reps()}
            step={1}
            min={1}
            max={50}
            decimal={false}
            onChange={(v) => setReps(clampReps(v))}
          />
        </div>
      </Show>
      <Section>
        <Row icon="speaker" iconTint="var(--pink)" title="A tone for each phase">
          <Switch
            aria-label="A tone for each phase"
            checked={soundOn()}
            disabled={running()}
            onChange={setTempoSound}
          />
        </Row>
        <Row icon="vibrate" iconTint="var(--orange)" title="A buzz for each phase">
          <Switch
            aria-label="A buzz for each phase"
            checked={buzzOn()}
            disabled={running()}
            onChange={setTempoVibrate}
          />
        </Row>
      </Section>
      <Show
        when={!running()}
        fallback={
          <Button variant="tinted" icon="pause" onClick={stop}>
            Stop
          </Button>
        }
      >
        <Button variant="primary" icon={view().done ? 'reset' : 'play'} onClick={start}>
          {view().done ? 'Again' : 'Start'}
        </Button>
      </Show>
      <Show when={view().done && props.onTick}>
        <div style={{ height: '8px' }} />
        <Button icon="check" onClick={() => props.onTick?.()}>
          Tick the set
        </Button>
      </Show>
      <div style={{ height: '8px' }} />
      <Button
        variant="ghost"
        class="dim"
        onClick={() => {
          stop()
          props.close()
        }}
      >
        Close
      </Button>
    </>
  )
}

export function tempoGuideSheet(opts: TempoGuideOptions) {
  openSolidSheet((close) => (
    <TempoGuide
      {...opts}
      close={close}
      onTick={
        opts.onTick
          ? () => {
              close()
              opts.onTick?.()
            }
          : null
      }
    />
  ))
}
