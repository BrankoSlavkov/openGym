// The intake's flow (migration-plan.md, C6; was the state in CoachIntake.tsx): which screens run,
// where Back and Continue go, the answers, agreeing to the disclosure and the last button.
import { createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import { DEMO } from '../../lib/demo.ts'
import { activeProfile } from '../../lib/equipment.ts'
import { emptyCoach, hasConsent, CONSENT_VERSION, appendChat, defaultTrainingDays } from '../../lib/coach.ts'
import { consentTarget, allowAi } from '../../lib/coach-consent.ts'
import { JOB_ERRORS, isDeclined } from '../../lib/coach-errors.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { useSearchParam } from '../../router/solid-location.solid.ts'
import { EQUIPMENT, OPTIONAL_STEPS, QUESTIONS, canContinue, type Answers, type DisclosureInfo } from './intake-model.ts'
import { sendPlan } from './plan-request.ts'

export function createIntake() {
  const edit = useSearchParam('edit')
  const editing = createMemo(() => edit() === '1')
  const update = (fn: Parameters<ReturnType<typeof useStore.getState>['update']>[0]) => useStore.getState().update(fn)
  // Decided once, when the screen opens. An athlete who already answered the intake and only lacks
  // the CURRENT consent (the wording changed and CONSENT_VERSION moved) reads the new terms and goes
  // back to the Coach. Without this the redirect from the chat replayed all seven questions and
  // ended in a new plan request.
  const start = untrack(() => {
    const S = useStore.getState().S
    const needConsent = !editing() && !hasConsent(S)
    const reconsentOnly = needConsent && !!S.coach?.profile
    const answers: Answers = {
      goal: null,
      experience: null,
      daysPerWeek: 3,
      preferredDays: defaultTrainingDays(3),
      // A home gym already set up under Settings → Equipment is the best first guess here.
      sessionMin: 60,
      equipment: (activeProfile(S)?.equipment || []).filter((e) => EQUIPMENT.includes(e)),
      limitations: '',
      likes: '',
      dislikes: '',
      notes: '',
      ...(S.coach?.profile || {}),
    }
    return { needConsent, reconsentOnly, answers }
  })
  const steps = start.reconsentOnly ? ['consent'] : [...(start.needConsent ? ['consent'] : []), ...QUESTIONS]
  const dots = steps.filter((s) => s !== 'consent')

  const [step, setStep] = createSignal(0)
  const [busy, setBusy] = createSignal(false)
  const [p, setP] = createSignal<Answers>(start.answers)
  const set = (patch: Partial<Answers>) => setP((v) => ({ ...v, ...patch }))

  const key = createMemo(() => steps[step()] ?? '')
  const last = createMemo(() => step() === steps.length - 1)
  const canNext = createMemo(() => canContinue(key(), p()))
  const optional = createMemo(() => OPTIONAL_STEPS.includes(key()))
  const dotIndex = createMemo(() => dots.indexOf(key()))
  const backTo = () => (step() ? '' : editing() ? '/coach' : '/plan')

  const next = () => (last() ? void finish() : setStep(step() + 1))
  const back = () => (step() ? setStep(step() - 1) : nav(editing() ? '/coach' : '/plan'))

  const agree = (info: DisclosureInfo | null) => {
    // This screen just named the provider and listed what goes there, which is the question the
    // data-sharing sheet asks before the first request (data/coach.solid.ts coachJob). The yes
    // counts for that provider and host too, so a first-timer is asked once, not twice. Only when
    // the disclosure arrived: a screen that could not say where to is not a yes to it.
    const target = !DEMO && consentTarget(info, 'server')
    if (target && !target.local) allowAi(target).catch(() => {})
    update((s) => {
      s.coach = {
        ...(s.coach || emptyCoach()),
        consent: { agreedAt: new Date().toISOString(), version: CONSENT_VERSION },
      }
    })
    if (start.reconsentOnly) nav('/coach', { replace: true })
    else setStep(step() + 1)
  }

  const finish = async () => {
    const toast = useUI.getState().toast
    const answers = p()
    // `??`, not `||`: only a missing answer takes the default. Nought is an answer, and the clamp
    // turns it into one day like every other count below the floor.
    const profile = { ...answers, daysPerWeek: Math.min(7, Math.max(1, answers.daysPerWeek ?? 3)) }
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      c.profile = profile
      // The conversation opens with the answers, rendered from the profile, so an edit later is
      // reflected rather than duplicated. One intake line whoever is writing it: a first-timer whose
      // plan request failed presses the button again, and must not open the thread twice.
      if (!(c.chat || []).some((m) => m.kind === 'intake')) appendChat(s, { role: 'user', kind: 'intake' })
    })
    if (editing()) {
      toast('Saved')
      nav('/coach')
      return
    }
    setBusy(true)
    try {
      // The server takes a missing answer, not a null one; goal and experience are set by now.
      await sendPlan({ ...profile, goal: profile.goal ?? undefined, experience: profile.experience ?? undefined })
      nav('/coach', { replace: true })
    } catch (e) {
      // The server's refusal is English with its class beside it; the class picks the line.
      // "Not now" on the data-sharing question sends nothing and says nothing; the answers are saved.
      if (!isDeclined(e)) toast(requestErrorText(e, JOB_ERRORS, 'Could not ask the Coach'))
      setBusy(false)
    }
  }

  return { editing, p, set, key, last, canNext, optional, dots, dotIndex, busy, backTo, next, back, agree }
}
