/** @jsxImportSource @solidjs/web */
// "Ask the Coach" on an exercise in the middle of a workout (the `adapt` job), in Solid
// (migration-plan.md, D6; was WorkoutCoachSheet.tsx): say what is going on (it hurts, the rack is
// taken, short on time, feeling great, running on empty), and the Coach suggests a few changes to
// what is left of the session, as cards you tick (workout-coach/AdaptProposal). Nothing changes
// until you apply them; logged sets and the routine are never touched (lib/coach-adapt.ts).
//
// It goes through the same door as every Coach job (coach/coach-requests.ts): the data-sharing
// question first, the same polling, the same failures in the app's voice. Opened by the React
// workout screen through the lazy chunk (sheets/solid-sheets-lazy.ts).
import { createEffect, createMemo, createSignal, For, Match, Show, Switch, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { exTitle } from '../lib/coach.ts'
import { adaptFor } from '../lib/coach-adapt.ts'
import { isDeclined, jobErrorText } from '../lib/coach-errors.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { sx } from '../solid/sx.ts'
import { pcard } from '../coach.styles.ts'
import { COACH_FIELDS } from './coach/coach-fields.ts'
import { openCoachSheet } from './coach/coach-sheet.solid.tsx'
import { requestAdapt } from './coach/coach-requests.ts'
import { createCoachStatus } from './coach/create-coach-status.solid.ts'
import TypingDots from './coach/TypingDots.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button, TextField } from './ui.solid.ts'
import { ADAPT_REASONS, adaptErrorText, adaptReasonOf, type AdaptReason } from './workout-coach/adapt-core.ts'
import AdaptProposal from './workout-coach/AdaptProposal.solid.tsx'
import { styles as w } from './WorkoutCoachSheet.styles.ts'

export interface WorkoutCoachSheetProps {
  entryIdx: number
  reason?: string | null
  close: () => void
}

/** The sheet: the question, the wait, the answer. */
export default function WorkoutCoachSheet(props: WorkoutCoachSheetProps) {
  const S = createProfileView(
    useStore.select((s) => s.S),
    COACH_FIELDS.adapt,
  )
  const { job, pending, last, lastError, refresh } = createCoachStatus(() => true)
  const [reason, setReason] = createSignal<AdaptReason | null>(untrack(() => adaptReasonOf(props.reason)))
  const [text, setText] = createSignal('')
  const [sent, setSent] = createSignal<string | null>(null) // the job this sheet started
  const [busy, setBusy] = createSignal(false)
  const [error, setError] = createSignal<string | null>(null)
  const name = createMemo(() => {
    const entry = S().active?.entries?.[props.entryIdx]
    return entry ? exTitle(entry.id) : ''
  })
  const mine = createMemo(() => {
    const p = pending()
    return p?.kind === 'adapt' && adaptFor(S(), p) ? p : null
  })

  // The sheet started a job and it ended without a proposal: say what came back.
  const ended = createMemo(() => {
    const l = last()
    return sent() && !job() && !mine() && l?.id && l.id === sent() ? l : null
  })
  const waitingFor = createMemo(() => (job() ? null : sent()))
  createEffect(waitingFor, (id) => {
    if (id) void refresh()
  })
  const endedText = () => {
    const l = ended()
    if (l?.outcome === 'nochange') return l.reading || 'Nothing to change. Carry on as planned.'
    const e = lastError()
    return jobErrorText(l?.errorClass ?? undefined, typeof e === 'object' ? e?.detail : undefined)
  }

  const send = async () => {
    const why = reason()
    if (!why || busy()) return
    setBusy(true)
    setError(null)
    try {
      const r = await requestAdapt({ entry: props.entryIdx, reason: why, text: text() })
      setSent(r?.job?.id || 'started')
      void refresh()
    } catch (e) {
      if (!isDeclined(e)) setError(adaptErrorText(e))
    } finally {
      setBusy(false)
    }
  }

  const question = () => (
    <>
      <p class="small dim" style={{ 'margin-bottom': '10px' }}>
        What’s up? The Coach suggests a few changes to what is left of this workout. Logged sets stay as they are.
      </p>
      <div {...sx('adapt-reasons', w.reasons)}>
        <For each={ADAPT_REASONS}>
          {([key, icon, label]) => (
            <button
              type="button"
              {...sx(['chip', reason() === key && 'on'], w.reason)}
              aria-pressed={reason() === key ? 'true' : 'false'}
              onClick={() => setReason(key)}
            >
              <Icon name={icon} /> {label}
            </button>
          )}
        </For>
      </div>
      <TextField
        {...sx(null, w.text)}
        value={text()}
        maxlength={400}
        placeholder={reason() === 'pain' ? 'Where, and what movement hurts? (optional)' : 'Anything else? (optional)'}
        onInput={(e) => setText(e.currentTarget.value)}
      />
      <Show when={error()}>
        {(line) => (
          <p class="small" style={{ color: 'var(--red)' }}>
            {line()}
          </p>
        )}
      </Show>
      <div {...sx(null, pcard.ft)} style={{ 'padding-inline': '0' }}>
        <Button
          {...sx(null, pcard.ftBtn)}
          variant="primary"
          icon="sparkles"
          onClick={() => void send()}
          disabled={!reason() || busy()}
        >
          Ask the Coach
        </Button>
        <Button {...sx(null, pcard.ftBtn)} onClick={() => props.close()}>
          Cancel
        </Button>
      </div>
    </>
  )

  return (
    <div {...sx(null, w.sheet)}>
      <Show
        when={mine()}
        fallback={
          <>
            <div {...sx(null, pcard.eyebrow, w.eyebrow)}>
              <Icon name="sparkles" /> Ask the Coach
            </div>
            <h2 {...sx(null, pcard.h)} style={{ margin: '4px 0 12px' }}>
              {name()}
            </h2>
            <Switch fallback={question()}>
              <Match when={job() || (sent() && !ended())}>
                <div {...sx(null, w.wait)} role="status">
                  <TypingDots />
                  <p class="small dim">
                    Looking at your workout… You can keep training, the answer waits here and in the Coach.
                  </p>
                </div>
              </Match>
              <Match when={ended()}>
                <div {...sx(null, w.ended)}>
                  <p {...sx(null, pcard.sum)}>{endedText()}</p>
                  <Button onClick={() => props.close()}>Done</Button>
                </div>
              </Match>
            </Switch>
          </>
        }
      >
        {(p) => <AdaptProposal p={p()} onDone={() => props.close()} />}
      </Show>
    </div>
  )
}

/** Opens the sheet for the exercise at `entryIdx` of the running session, `reason` picked already
 *  when it is known (the swap picker's "Ask the Coach for a swap" opens on "Machine's taken"). */
export function workoutCoachSheet(entryIdx: number, reason: string | null = null) {
  openCoachSheet((close) => <WorkoutCoachSheet entryIdx={entryIdx} reason={reason} close={close} />)
}
