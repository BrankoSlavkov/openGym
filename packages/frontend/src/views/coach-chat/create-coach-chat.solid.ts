// What the Coach chat does (migration-plan.md, D6; was in CoachChat.tsx): sending a message, the
// quick actions and the sheets behind them. The screen is CoachChat.solid.tsx.
import { createMemo, createSignal, type Accessor } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { appendChat, revertLast } from '../../lib/coach.ts'
import { JOB_ERRORS, isDeclined } from '../../lib/coach-errors.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import {
  askCoach,
  refinePlan,
  requestDebrief,
  requestPlan,
  requestReview,
} from '../../components/coach/coach-requests.ts'
import { sameSession } from '../../data/index.solid.ts'
import type { CoachStatusView } from '../../components/coach/create-coach-status.solid.ts'
import { coachConfirm } from '../../components/coach/coach-sheet.solid.tsx'
import { intakeOf } from './proposal-data.ts'

const S = () => useStore.getState().S
const toast = (msg: string) => useUI.getState().toast(msg)
const say = (text: string) => useStore.getState().update((s) => appendChat(s, { role: 'user', kind: 'text', text }))

const doRevert = () =>
  coachConfirm({
    title: 'Undo the last Coach changes?',
    message:
      'Your plan goes back to how it was before you accepted them. Workouts you have logged since are untouched.',
    confirmText: 'Undo',
    onConfirm: () => {
      let ok = false
      useStore.getState().update((s) => {
        ok = revertLast(s)
        if (ok)
          appendChat(s, {
            role: 'coach',
            kind: 'reverted',
            text: 'Done! Your plan is back to how it was before my last changes.',
          })
      })
      toast(ok ? 'Plan restored' : 'Nothing to undo')
    },
  })

export function createCoachChat(status: CoachStatusView) {
  const { job, pending, refresh } = status
  const [text, setText] = createSignal('')
  // The message box opened into a tall editor (components/ChatInput.solid.tsx); closed again on send.
  const [expanded, setExpanded] = createSignal(false)
  const [busy, setBusy] = createSignal(false)
  const workouts = useStore.select((s) => s.S.workouts)
  const lastWorkout = createMemo(() => (workouts() || []).filter((w) => w && w.d).at(-1) || null)
  const idle: Accessor<boolean> = createMemo(() => !job() && !pending())

  // Starts a job, and writes what was asked into the thread once the server took it. Whoever is
  // signed in by then must be who asked: neither the line nor an error is another account's.
  const start = async (run: () => Promise<unknown>, line: string, taken?: () => void) => {
    const mine = sameSession()
    setBusy(true)
    try {
      await run()
      if (mine()) {
        say(line)
        taken?.()
        void refresh()
      }
    } catch (e) {
      // A server that refuses the job says so in English, with its class beside it: the class
      // picks the app's line. One with no line here ('shared') keeps the server's words.
      // "Not now" on the data-sharing question is an answer, not a failure: the text stays put.
      if (mine() && !isDeclined(e)) toast(requestErrorText(e, JOB_ERRORS, 'Could not ask the Coach'))
    }
    setBusy(false)
  }

  const send = async () => {
    const msg = text().trim()
    if (!msg || busy()) return
    // A message about a proposed plan refines it. With no plan at all (the first attempt failed, or
    // nothing was ever built) the message asks for one; a review would only answer that there is no
    // workout to look at, which is how people got stuck. Anything else is a question, answered in
    // words (`ask`): "how long should I rest?" is not a request to review the whole plan. A review
    // is the chip and the menu's, as it always was.
    const aboutPlan = pending()?.kind === 'create' || !(S().routines || []).length
    await start(
      () => (aboutPlan ? refinePlan(msg) : askCoach(msg)),
      msg,
      () => {
        setText('')
        setExpanded(false)
      },
    )
  }

  return {
    text,
    setText,
    expanded,
    setExpanded,
    busy,
    idle,
    lastWorkout,
    send,
    doRevert,
    askReview: () => start(() => requestReview(''), 'Have a look at my training and tell me what you would change.'),
    askDebrief: () => {
      const w = lastWorkout()
      return start(
        () => requestDebrief(w?.id || null),
        w?.name ? `How did my ${w.name} session go?` : 'How did my last workout go?',
      )
    },
    askNewPlan: () => start(() => requestPlan(intakeOf(S().coach?.profile)), 'Build me a fresh plan from my answers.'),
    askImprove: (r: Routine) =>
      start(
        () =>
          requestReview(
            `Focus only on my routine “${r.name}”. Improve it: exercise choice, order, sets and reps, rep ranges, progression. Leave the other routines alone.`,
          ),
        `Improve my routine “${r.name}”.`,
      ),
  }
}

export type CoachChatActions = ReturnType<typeof createCoachChat>
