import * as stylex from '@stylexjs/stylex'
import { styles } from './Tempo.styles.ts'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { tempoSteps, tutSec, PHASES, PHASE_LABEL } from '../lib/tempo.ts'
import {
  PRESETS,
  DIGIT_LABEL,
  editorState,
  startState,
  tempoOfDigits,
  clampDigit,
  startReps,
  clampReps,
  startGuide,
  guideView,
  type Digits,
} from './tempo/tempo-core.ts'
import { Section, Row, Switch, Button, Stepper } from './ui.tsx'
import Icon from './Icon.tsx'
import type { ReactNode } from 'react'

/* Tempo (#572): the editor for a tempo like 3-1-1-0 (an exercise's, or one set's) and the guide
   that counts a set through it, with a tone and a buzz at each phase so the phone can sit on the
   floor. lib/tempo.js holds the rules; tempo/tempo-core.ts what both these and the Solid sheets
   (tempo/*.solid.tsx) do with them; this file only draws them. */

/** The tempo picker. `onDone(tempo | null)`: null takes the tempo away. */
export interface TempoSheetOptions {
  title?: string
  value?: string | null
  onDone: (tempo: string | null) => void
  clearLabel?: string
  footer?: ReactNode
}

export function tempoSheet({ title, value, onDone, clearLabel, footer }: TempoSheetOptions) {
  useUI.getState().openSheet((close) => (
    <TempoEditor
      title={title}
      value={value}
      clearLabel={clearLabel}
      footer={footer}
      onDone={(v) => {
        close()
        onDone(v)
      }}
      close={close}
    />
  ))
}

export interface TempoEditorProps extends TempoSheetOptions {
  close: () => void
}

export function TempoEditor({ title, value, onDone, clearLabel, footer, close }: TempoEditorProps) {
  const [start] = useState(() => startState(value))
  const [p, setP] = useState<Digits>(start.p)
  const [explosive, setExplosive] = useState(start.explosive)
  const tempo = tempoOfDigits(p, explosive)
  const pick = (s: string) => {
    const q = editorState(s)
    if (!q) return
    setExplosive(q.explosive)
    setP(q.p)
  }
  return (
    <>
      <h3>{title || 'Tempo'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Seconds for each part of a rep: lower, pause, lift, squeeze. 3-1-1-0 is three down, one at the bottom, one up,
        straight into the next.
      </div>
      <div className={'tempo-big ' + stylex.props(styles.tempoBig).className} aria-live="polite">
        {tempo || '0-0-0-0'}
      </div>
      <div className="intg-chips" style={{ marginBottom: 14 }}>
        {PRESETS.map((s) => (
          <button
            key={s}
            type="button"
            className={'btn xs intg-chip' + (s === tempo ? ' tinted' : '')}
            aria-pressed={s === tempo}
            onClick={() => pick(s)}
          >
            {s}
          </button>
        ))}
      </div>
      {PHASES.map((ph) => (
        <div key={ph} className="row cfgrow" style={{ marginBottom: 8 }}>
          <Stepper
            label={DIGIT_LABEL[ph]}
            value={p[ph]}
            step={1}
            min={0}
            max={9}
            decimal={false}
            disabled={ph === 'up' && explosive}
            display={ph === 'up' && explosive ? 'X' : null}
            onChange={(v) => setP((x) => ({ ...x, [ph]: clampDigit(v) }))}
          />
        </div>
      ))}
      <Section>
        <Row
          icon="bolt"
          iconTint="var(--orange)"
          title="Explosive lift (X)"
          subtitle="Up as fast as you can. The guide gives it one quick second."
        >
          <Switch aria-label="Explosive lift (X)" checked={explosive} onChange={setExplosive} />
        </Row>
      </Section>
      {footer && (
        <p className="sect-f" style={{ marginTop: -8 }}>
          {footer}
        </p>
      )}
      <Button variant="primary" disabled={!tempo} onClick={() => onDone(tempo)}>
        Save
      </Button>
      {value && (
        <>
          <div style={{ height: 8 }} />
          <Button variant="plain" onClick={() => onDone(null)}>
            {clearLabel || 'No tempo'}
          </Button>
        </>
      )}
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

/** The guide for one set: `reps` reps at `tempo`. `onTick` ticks the set off when it is done. */
export interface TempoGuideOptions {
  tempo: string | null
  reps: number
  name?: string
  onTick?: (() => void) | null
}

export function tempoGuideSheet({ tempo, reps, name, onTick }: TempoGuideOptions) {
  useUI.getState().openSheet((close) => (
    <TempoGuide
      tempo={tempo}
      reps={reps}
      name={name}
      close={close}
      onTick={
        onTick
          ? () => {
              close()
              onTick()
            }
          : null
      }
    />
  ))
}

export interface TempoGuideProps extends TempoGuideOptions {
  close: () => void
}

export function TempoGuide({ tempo, reps: planned, name, close, onTick }: TempoGuideProps) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const soundOn = S.tempoSound !== false
  const buzzOn = S.tempoVibrate !== false
  const [reps, setReps] = useState(startReps(planned))
  const [t0, setT0] = useState<number | null>(null) // ms when the first rep starts (after the count-in)
  const [now, setNow] = useState(Date.now())
  const silence = useRef(() => {})
  const steps = tempoSteps(tempo, reps)
  const clear = () => {
    silence.current()
    silence.current = () => {}
  }
  useEffect(() => clear, [])
  useEffect(() => {
    if (t0 == null) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [t0])

  const start = () => {
    clear()
    const run = startGuide(steps, soundOn, buzzOn)
    silence.current = run.stop
    setT0(run.at0)
    setNow(Date.now())
  }
  const stop = () => {
    clear()
    setT0(null)
  }

  const { countIn, at, done } = guideView(t0, now, steps)
  const tut = tutSec(tempo, reps)
  return (
    <>
      <h3>{`Tempo ${tempo}`}</h3>
      {name && (
        <div className="muted small" style={{ marginBottom: 10 }}>
          {name}
        </div>
      )}
      <div className={'tempo-stage' + (at ? ' ph-' + at.step.phase : '')} role="timer" aria-live="polite">
        {t0 == null && (
          <>
            <div className={'tempo-phase ' + stylex.props(styles.tempoPhase).className}>{`${reps} reps`}</div>
            <div className={'tempo-sub ' + stylex.props(styles.tempoSub).className}>{`${tut} s under tension`}</div>
          </>
        )}
        {countIn != null && (
          <>
            <div className={'tempo-count ' + stylex.props(styles.tempoCount).className}>{countIn}</div>
            <div className={'tempo-sub ' + stylex.props(styles.tempoSub).className}>Get set</div>
          </>
        )}
        {at && (
          <>
            <div className={'tempo-phase ' + stylex.props(styles.tempoPhase).className}>
              {PHASE_LABEL[at.step.phase]}
            </div>
            <div className={'tempo-count ' + stylex.props(styles.tempoCount).className}>{at.left}</div>
            <div className={'tempo-sub ' + stylex.props(styles.tempoSub).className}>
              {`Rep ${at.step.rep} of ${reps}`}
            </div>
          </>
        )}
        {done && (
          <>
            <div className={'tempo-phase ' + stylex.props(styles.tempoPhase).className}>Done</div>
            <div className={'tempo-sub ' + stylex.props(styles.tempoSub).className}>
              {`${tut} s under tension. Lovely and slow.`}
            </div>
          </>
        )}
      </div>
      {t0 == null && (
        <div className="row cfgrow" style={{ marginBottom: 8 }}>
          <Stepper
            label="Reps"
            value={reps}
            step={1}
            min={1}
            max={50}
            decimal={false}
            onChange={(v) => setReps(clampReps(v))}
          />
        </div>
      )}
      <Section>
        <Row icon="speaker" iconTint="var(--pink)" title="A tone for each phase">
          <Switch
            aria-label="A tone for each phase"
            checked={soundOn}
            disabled={t0 != null && !done}
            onChange={(v) =>
              update((s) => {
                s.tempoSound = v
              })
            }
          />
        </Row>
        <Row icon="vibrate" iconTint="var(--orange)" title="A buzz for each phase">
          <Switch
            aria-label="A buzz for each phase"
            checked={buzzOn}
            disabled={t0 != null && !done}
            onChange={(v) =>
              update((s) => {
                s.tempoVibrate = v
              })
            }
          />
        </Row>
      </Section>
      {t0 == null || done ? (
        <Button variant="primary" icon={done ? 'reset' : 'play'} onClick={start}>
          {done ? 'Again' : 'Start'}
        </Button>
      ) : (
        <Button variant="tinted" icon="pause" onClick={stop}>
          Stop
        </Button>
      )}
      {done && onTick && (
        <>
          <div style={{ height: 8 }} />
          <Button icon="check" onClick={onTick}>
            Tick the set
          </Button>
        </>
      )}
      <div style={{ height: 8 }} />
      <Button
        variant="ghost"
        className="dim"
        onClick={() => {
          stop()
          close()
        }}
      >
        Close
      </Button>
    </>
  )
}

/** The tag on an exercise in a workout: the tempo, one tap from its guide. */
export function TempoTag({ tempo, onClick }: { tempo: string | null | undefined; onClick: () => void }) {
  if (!tempo) return null
  return (
    <button
      type="button"
      className="tag acc nocap tempo-tag"
      onClick={onClick}
      aria-label={`Tempo ${tempo}, start the guide`}
    >
      <Icon name="stopwatch" />
      {`Tempo ${tempo}`}
    </button>
  )
}
