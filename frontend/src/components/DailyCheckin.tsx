// The daily-form check-in before a workout (lib/daily-form.js): four quick 1-to-5 answers, all
// optional, then Start. On a rough day it offers to go lighter, never picks it for you. Opened by
// sheets.tsx startFlow; switched in Settings → Workout → Before and during.
import { componentStyles } from './DailyCheckin.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './DailyCheckin.styles.ts'
import { useState } from 'react'
import { Button, Segmented } from './ui.tsx'
import Icon from './Icon.tsx'
import { FORM_KEYS, isRough, type FormKey } from '../lib/daily-form.ts'
import type { DailyFormLighter } from '../lib/domain-types.ts'

// Each row: its icon, its question, and the words at both ends of the scale.
const FORM_ROWS = {
  sleep: () => ({ icon: 'moon', label: 'Sleep', lo: 'Barely slept', hi: 'Slept like a log' }),
  energy: () => ({ icon: 'bolt', label: 'Energy', lo: 'Running on fumes', hi: 'Full of beans' }),
  sore: () => ({ icon: 'figureStrength', label: 'Soreness', lo: 'Nothing aches', hi: 'Everything aches' }),
  stress: () => ({ icon: 'cloud', label: 'Stress', lo: 'Calm', hi: 'Frazzled' }),
}

type Answers = Record<FormKey, number | null>
type LighterChoice = 'planned' | DailyFormLighter

function Scale({ k, value, onChange }: { k: FormKey; value: number | null; onChange: (value: number | null) => void }) {
  const row = FORM_ROWS[k]()
  const id = 'dfc-' + k
  return (
    <div className={'dfc-row ' + stylex.props(styles.dfcRow).className}>
      <div className={'dfc-q ' + stylex.props(componentStyles.dfcQ).className} id={id}>
        <Icon name={row.icon} />
        <span>{row.label}</span>
      </div>
      <div className={'dfc-scale ' + stylex.props(styles.dfcScale).className} role="radiogroup" aria-labelledby={id}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={n === 1 ? `1, ${row.lo}` : n === 5 ? `5, ${row.hi}` : String(n)}
            className={'dfc-pip' + (value === n ? ' on' : '')}
            onClick={() => onChange(value === n ? null : n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className={'dfc-ends ' + stylex.props(componentStyles.dfcEnds).className} aria-hidden="true">
        <span>{row.lo}</span>
        <span>{row.hi}</span>
      </div>
    </div>
  )
}

/**
 * `lighter`: which ways of going lighter this
 * session can take (['load', 'sets'], from lib/daily-form.js canGoLighter).
 * `onDone({ form, lighter })` starts the workout; `onSkip()` starts it as planned.
 */
export default function DailyCheckin({ lighter = [], onDone, onSkip }: {
  lighter?: readonly DailyFormLighter[]
  onDone: (result: { form: Answers; lighter: DailyFormLighter | null }) => void
  onSkip: () => void
}) {
  const [f, setF] = useState<Answers>({ sleep: null, energy: null, sore: null, stress: null })
  const [pick, setPick] = useState<LighterChoice>('planned')
  const set = (k: FormKey) => (v: number | null) => setF((x) => ({ ...x, [k]: v }))
  const rough = isRough(f) && lighter.length > 0
  const options: { value: LighterChoice; label: string }[] = [
    { value: 'planned', label: 'As planned' },
  ]
  if (lighter.includes('load')) options.push({ value: 'load', label: '10% lighter' })
  if (lighter.includes('sets')) options.push({ value: 'sets', label: 'One set fewer' })
  const answered = FORM_KEYS.some((k) => f[k] != null)
  const start = () => onDone({ form: f, lighter: rough && pick !== 'planned' ? pick : null })
  return (
    <div className="dfc">
      <h3>How are you today?</h3>
      <div className="muted small dfc-sub">Tap what fits, skip what does not.</div>
      {FORM_KEYS.map((k) => (
        <div key={k}>
          <Scale k={k} value={f[k]} onChange={set(k)} />
        </div>
      ))}
      {rough && (
        <div
          className={'dfc-light ' + stylex.props(componentStyles.dfcLight).className}
          role="group"
          aria-label="Take it easier today?"
        >
          <div className={'dfc-light-t ' + stylex.props(styles.dfcLightT).className}>
            Rough one. Take it easier today?
          </div>
          <Segmented className="seg-inline" options={options} value={pick} onChange={setPick} />
          <div className="small muted">
            {pick === 'planned'
              ? 'Your call. Nothing changes unless you pick it.'
              : 'Just today. This session sits out of progression, so your next targets stay put.'}
          </div>
        </div>
      )}
      <Button variant="primary" icon="play" onClick={start}>
        {answered ? 'Start workout' : 'Start without answering'}
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={onSkip}>
        Skip for today
      </Button>
    </div>
  )
}
