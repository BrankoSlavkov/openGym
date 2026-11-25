// The questionnaire — the first thing the Coach asks, the moment somebody first opens it.
//
// One question per screen, big targets, as little copy as the question allows. Only goal and
// experience are required; everything after them makes the plan better without gating it,
// and someone who wants to just get training can skip through. The consent disclosure is the
// first screen of this flow rather than a separate card, because "what leaves the server" is
// the first thing to know, not a setting to find later.
//
// `?edit=1` reuses every screen as the profile editor: consent is skipped, answers are
// prefilled, and the last button saves instead of building.
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { DAYN } from '../lib/format.ts'
import { EXDB } from '../lib/exercises.ts'
import {
  emptyCoach,
  hasConsent,
  CONSENT_VERSION,
  CATEGORY_TEXT,
  appendChat,
  defaultTrainingDays,
} from '../lib/coach.ts'
import { requestPlan, disclosure, JOB_ERRORS, isDeclined, coachVia } from '../lib/coach-api.ts'
import { requestErrorText } from '../lib/request-error.ts'
import { consentTarget, allowAi } from '../lib/coach-consent.ts'
import { OptionalRows } from '../components/CoachSees.tsx'
import { DEMO } from '../lib/demo.ts'
import { useCoachGate } from '../lib/use-coach-gate.ts'

import { activeProfile } from '../lib/equipment.ts'
import Icon from '../components/Icon.tsx'
import { Button, TextArea } from '../components/ui.tsx'
import { HourMinuteWheel } from '../components/DurationWheel.tsx'
import * as stylex from '@stylexjs/stylex'
import { sx } from '../lib/sx.ts'
import { ob } from '../coach.styles.ts'
import { styles as x } from './CoachIntake.styles.ts'
import type { CoachProfile } from '../lib/domain-types.ts'

/** A choice on the goal or experience screen: its value, its [title, detail] and its icon. */
type ChoiceDef = readonly [value: string, text: () => [string, string], icon: string]
/** The answers while the questionnaire runs: every field present. */
type Answers = Required<CoachProfile>
/** What the disclosure endpoint says (an older server also said who pays). */
interface DisclosureInfo {
  provider?: string
  providerLabel?: string
  host?: string | null
  categories?: string[]
  payer?: string
}

// Each choice's text returns [title, detail], as CATEGORY_TEXT in lib/coach.ts does.
const GOALS: readonly ChoiceDef[] = [
  ['strength', () => ['Get stronger', 'Heavier lifts, lower reps.'], 'barbell'],
  ['muscle', () => ['Build muscle', 'Volume and progression.'], 'arm'],
  ['general', () => ['General fitness', 'Balanced, sustainable training.'], 'heart'],
  ['fatloss', () => ['Lose fat', 'Keep strength while leaning out.'], 'flame'],
  ['endurance', () => ['Endurance', 'Higher reps, less rest, cardio.'], 'figureRun'],
]
const EXPERIENCE: readonly ChoiceDef[] = [
  ['new', () => ['New to lifting', 'First months in the gym.'], 'sparkles'],
  ['returning', () => ['Coming back after a break', 'You know the movements; the numbers need rebuilding.'], 'reset'],
  ['regular', () => ['Training regularly', 'Consistent for a while now.'], 'trophy'],
]

// Equipment options come from the library's own taxonomy, most common first, so every choice
// on screen has exercises behind it.
const EQUIPMENT = (() => {
  const count: Record<string, number> = {}
  EXDB.forEach((e) => {
    if (e.eq) count[e.eq] = (count[e.eq] || 0) + 1
  })
  return Object.keys(count)
    .sort((a, b) => (count[b] ?? 0) - (count[a] ?? 0))
    .slice(0, 14)
})()

const QUICK_MIN = [30, 45, 60, 90]
const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && b.every((d) => a.includes(d))
const toHHMM = (min: number) => Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0')

export default function CoachIntake() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const editing = params.get('edit') === '1'
  const S = useStore((s) => s.S)

  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  const [needConsent] = useState(() => !editing && !hasConsent(S))
  // An athlete who already answered the intake and only lacks the CURRENT consent (the wording
  // changed and CONSENT_VERSION moved) reads the new terms and goes back to the Coach. Without
  // this the redirect from the chat replayed all seven questions and ended in a new plan request.
  const [reconsentOnly] = useState(() => !editing && !hasConsent(S) && !!S.coach?.profile)
  const STEPS = reconsentOnly
    ? ['consent']
    : [...(needConsent ? ['consent'] : []), 'goal', 'experience', 'days', 'length', 'equipment', 'limits', 'extras']
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [p, setP] = useState<Answers>(() => ({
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
  }))
  const set = (patch: Partial<Answers>) => setP((v) => ({ ...v, ...patch }))

  const gate = useCoachGate()
  useEffect(() => {
    if (gate.known && !gate.ok) nav('/home', { replace: true })
  }, [gate.known, gate.ok])
  if (!gate.ok) return null

  const key = STEPS[step] ?? ''
  const last = step === STEPS.length - 1
  const canNext =
    key === 'goal' ? !!p.goal : key === 'experience' ? !!p.experience : key === 'length' ? p.sessionMin >= 10 : true
  const optional = ['equipment', 'limits', 'extras'].includes(key)

  const next = () => (last ? finish() : setStep(step + 1))
  const back = () => (step ? setStep(step - 1) : nav(editing ? '/coach' : '/plan'))

  const agree = (info: DisclosureInfo | null) => {
    // This screen just named the provider and listed what goes there, which is the question the
    // data-sharing sheet asks before the first request (lib/coach-api.ts ensureAiConsent). The
    // yes counts for that provider and host too, so a first-timer is asked once, not twice.
    // Only when the disclosure arrived: a screen that could not say where to is not a yes to it.
    const target = !DEMO && consentTarget(info, coachVia())
    if (target && !target.local) allowAi(target).catch(() => {})
    update((s) => {
      s.coach = {
        ...(s.coach || emptyCoach()),
        consent: { agreedAt: new Date().toISOString(), version: CONSENT_VERSION },
      }
    })
    if (reconsentOnly) nav('/coach', { replace: true })
    else setStep(step + 1)
  }

  const finish = async () => {
    // `??`, not `||`: only a missing answer takes the default. Nought is an answer, and the clamp
    // turns it into one day like every other count below the floor.
    const profile = { ...p, daysPerWeek: Math.min(7, Math.max(1, p.daysPerWeek ?? 3)) }
    update((s) => {
      const c = (s.coach = s.coach || emptyCoach())
      c.profile = profile
      // The conversation opens with the answers — rendered from the profile, so an edit later
      // is reflected rather than duplicated. One intake line whoever is writing it: a first-timer
      // whose plan request failed presses the button again, and must not open the thread with
      // the questionnaire twice.
      if (!(c.chat || []).some((m) => m.kind === 'intake')) appendChat(s, { role: 'user', kind: 'intake' })
    })
    if (editing) {
      toast('Saved')
      nav('/coach')
      return
    }
    setBusy(true)
    try {
      // The server takes a missing answer, not a null one; goal and experience are set by now.
      await requestPlan({ ...profile, goal: profile.goal ?? undefined, experience: profile.experience ?? undefined })
      nav('/coach', { replace: true })
    } catch (e) {
      // The server's refusal is English with its class beside it; the class picks the line.
      // "Not now" on the data-sharing question sends nothing and says nothing; the answers are saved.
      if (!isDeclined(e)) toast(requestErrorText(e, JOB_ERRORS, 'Could not ask the Coach'))
      setBusy(false)
    }
  }

  // The weekdays start as the usual spread for the count and follow it until somebody picks their
  // own. Mon/Wed/Fri left standing under a count of four saved a profile asking for four days
  // that preferred three nobody had chosen (#620). Fewer picked days than the count stay a valid
  // answer: the Coach fills the rest.
  const setDays = (n: number) => {
    const untouched = sameDays(p.preferredDays, defaultTrainingDays(p.daysPerWeek))
    set({ daysPerWeek: n, preferredDays: untouched ? defaultTrainingDays(n) : p.preferredDays })
  }
  const toggleDay = (d: number) =>
    set({
      preferredDays: p.preferredDays.includes(d)
        ? p.preferredDays.filter((x) => x !== d)
        : [...p.preferredDays, d].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    })
  const toggleEq = (e: string) =>
    set({
      equipment: p.equipment.includes(e) ? p.equipment.filter((x) => x !== e) : [...p.equipment, e],
    })

  const dots = STEPS.filter((s) => s !== 'consent')
  const dotIndex = dots.indexOf(key)

  return (
    <div {...sx('narrow', x.page)}>
      <div {...stylex.props(x.top)}>
        <button
          className="iconbtn"
          data-back={step ? '' : editing ? '/coach' : '/plan'}
          onClick={back}
          aria-label="Back"
        >
          <Icon name="chevronLeft" />
        </button>
        {key !== 'consent' && (
          <div {...stylex.props(x.dots)}>
            {dots.map((s, i) => (
              <span
                key={s}
                {...sx(
                  ['ob-dot', i === dotIndex ? 'on' : i < dotIndex && 'done'],
                  x.dot,
                  i === dotIndex ? x.dotOn : i < dotIndex && x.dotDone,
                )}
              />
            ))}
          </div>
        )}
        {optional && !last ? (
          <button {...sx('ob-skip', x.skip)} onClick={next}>
            Skip
          </button>
        ) : (
          <span {...stylex.props(x.skipSpacer)} />
        )}
      </div>

      <div {...stylex.props(x.body)}>
        {key === 'consent' && <Consent onAgree={agree} onDecline={() => nav('/plan')} />}

        {key === 'goal' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Your goal</div>
            <h1 {...stylex.props(x.h)}>What are you training for?</h1>
            <p {...stylex.props(x.p)}>The Coach builds the whole plan around this.</p>
            <div {...stylex.props(x.choices)}>
              {GOALS.map(([v, text, icon]) => {
                const [title, sub] = text()
                return (
                  <Choice
                    key={v}
                    on={p.goal === v}
                    icon={icon}
                    title={title}
                    sub={sub}
                    onClick={() => set({ goal: v })}
                  />
                )
              })}
            </div>
          </>
        )}

        {key === 'experience' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Experience</div>
            <h1 {...stylex.props(x.h)}>Where are you starting from?</h1>
            <p {...stylex.props(x.p)}>Sets the pace of progression, and how much the Coach assumes you know.</p>
            <div {...stylex.props(x.choices)}>
              {EXPERIENCE.map(([v, text, icon]) => {
                const [title, sub] = text()
                return (
                  <Choice
                    key={v}
                    on={p.experience === v}
                    icon={icon}
                    title={title}
                    sub={sub}
                    onClick={() => set({ experience: v })}
                  />
                )
              })}
            </div>
          </>
        )}

        {key === 'days' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Schedule</div>
            <h1 {...stylex.props(x.h)}>How many days a week?</h1>
            <p {...stylex.props(x.p)}>Pick what you will actually keep, not the best week you can imagine.</p>
            {/* Two questions, two groups: how many (a count), then which (weekdays, optional). Each
            has its own label, so the row of numbers never reads as dates. */}
            <div {...sx('ob-group', x.group)} role="group" aria-labelledby="ob-days-l">
              <div {...sx('ob-sub', x.sub, x.subFirst)} id="ob-days-l">
                Days per week
              </div>
              <div {...stylex.props(x.days)}>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    {...sx(['ob-day', p.daysPerWeek === n && 'on'], x.day, p.daysPerWeek === n && x.dayOn)}
                    aria-pressed={p.daysPerWeek === n}
                    onClick={() => setDays(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div {...sx('ob-group', x.group)} role="group" aria-labelledby="ob-week-l">
              <div {...sx('ob-sub', x.sub, x.subFirst)} id="ob-week-l">
                Which days suit you? (optional)
              </div>
              <div {...stylex.props(x.week)}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button
                    key={d}
                    {...sx(['ob-wd', p.preferredDays.includes(d) && 'on'], x.wd, p.preferredDays.includes(d) && x.wdOn)}
                    aria-pressed={p.preferredDays.includes(d)}
                    onClick={() => toggleDay(d)}
                  >
                    {(DAYN[d] ?? '').slice(0, 2)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {key === 'length' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Session length</div>
            <h1 {...stylex.props(x.h)}>How long is a session?</h1>
            <p {...stylex.props(x.p)}>
              The Coach fits the volume to the time you actually have, including rest between sets.
            </p>
            {/* A duration, not a clock time: the app's own wheels (hours, minutes in fives), like every
            other time picker, never the native time input, which insists on AM/PM. */}
            <div className="dw-read" aria-hidden="true">
              {toHHMM(p.sessionMin || 60)}
            </div>
            <HourMinuteWheel value={p.sessionMin || 60} onChange={(m) => set({ sessionMin: m })} min={10} />
            <div {...sx('ob-quick', x.quick)}>
              {QUICK_MIN.map((m) => (
                <button
                  key={m}
                  className={'chip nocap' + (p.sessionMin === m ? ' on' : '')}
                  onClick={() => set({ sessionMin: m })}
                >
                  {m} min
                </button>
              ))}
            </div>
          </>
        )}

        {key === 'equipment' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Equipment</div>
            <h1 {...stylex.props(x.h)}>What can you train with?</h1>
            <p {...stylex.props(x.p)}>
              Pick everything you have access to. Leave it empty and the Coach will use the whole library.
            </p>
            <div {...sx('ob-chips', x.chips)}>
              {EQUIPMENT.map((e) => (
                <button
                  key={e}
                  {...sx(['chip', p.equipment.includes(e) && 'on'], x.chip, p.equipment.includes(e) && x.chipOn)}
                  onClick={() => toggleEq(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </>
        )}

        {key === 'limits' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Limits</div>
            <h1 {...stylex.props(x.h)}>Anything to work around?</h1>
            <p {...stylex.props(x.p)}>
              Injuries, joints that complain, movements you cannot do, or practical limits like training at 6am in a
              flat.
            </p>
            <div {...sx('ob-field', x.field)}>
              <TextArea
                {...stylex.props(x.input)}
                rows={4}
                maxLength={600}
                value={p.limitations}
                onChange={(e) => set({ limitations: e.target.value })}
                placeholder="e.g. “dodgy left shoulder, no barbell overhead press”"
              />
            </div>
            <div {...stylex.props(x.note)}>
              If something actually hurts, see a professional. The Coach will program conservatively, but it can’t
              diagnose anything.
            </div>
          </>
        )}

        {key === 'extras' && (
          <>
            <div {...sx('ob-eyebrow', ob.eyebrow)}>Almost there</div>
            <h1 {...stylex.props(x.h)}>Anything else?</h1>
            <p {...stylex.props(x.p)}>All optional. The more the Coach knows, the less it guesses.</p>
            <div {...sx('ob-sub', x.sub)} style={{ marginTop: 0 }}>
              Exercises you love
            </div>
            <div {...sx('ob-field', x.field)}>
              <TextArea
                {...stylex.props(x.input)}
                rows={2}
                maxLength={300}
                value={p.likes}
                onChange={(e) => set({ likes: e.target.value })}
                placeholder="e.g. “deadlifts, anything with a kettlebell”"
              />
            </div>
            <div {...sx('ob-sub', x.sub)} style={{ marginTop: 4 }}>
              Exercises you would rather not
            </div>
            <div {...sx('ob-field', x.field)}>
              <TextArea
                {...stylex.props(x.input)}
                rows={2}
                maxLength={300}
                value={p.dislikes}
                onChange={(e) => set({ dislikes: e.target.value })}
                placeholder="e.g. “I hate lunges”"
              />
            </div>
            <div {...sx('ob-sub', x.sub)} style={{ marginTop: 4 }}>
              Anything you want the Coach to know
            </div>
            <div {...sx('ob-field', x.field)}>
              <TextArea
                {...stylex.props(x.input)}
                rows={3}
                maxLength={600}
                value={p.notes}
                onChange={(e) => set({ notes: e.target.value })}
                placeholder="e.g. “I want visible arms progress by spring”"
              />
            </div>
          </>
        )}
      </div>

      {key !== 'consent' && (
        <div {...sx('ob-foot', x.foot)}>
          <Button
            {...sx(null, x.footBtn)}
            variant="primary"
            style={{ flex: 1 }}
            disabled={!canNext || busy}
            icon={last ? 'sparkles' : undefined}
            onClick={next}
          >
            {last ? (editing ? 'Save' : 'Build my plan') : 'Continue'}
          </Button>
        </div>
      )}
      {(key === 'goal' || key === 'experience') && !canNext && (
        <div {...sx('ob-hint', x.hint)}>Pick one to continue.</div>
      )}
    </div>
  )
}

interface ChoiceProps {
  on: boolean
  icon: string
  title: string
  sub: string
  onClick: () => void
}

function Choice({ on, icon, title, sub, onClick }: ChoiceProps) {
  return (
    <button {...sx(['ob-choice', on && 'on'], x.choice, on && x.choiceOn)} onClick={onClick}>
      <Icon name={icon} {...stylex.props(x.choiceIcon)} />
      <span {...stylex.props(x.choiceText)}>
        {title}
        {sub && <span {...stylex.props(x.choiceSub)}>{sub}</span>}
      </span>
      <Icon name="check" {...stylex.props(x.check, on && x.checkOn)} />
    </button>
  )
}

/* The disclosure: what leaves, where to, who pays. Rendered from the same category list the
   payload is built from, so the promise on screen cannot drift from what actually goes. */
interface ConsentProps {
  onAgree: (info: DisclosureInfo | null) => void
  onDecline: () => void
}

function Consent({ onAgree, onDecline }: ConsentProps) {
  const config = useStore((s) => s.config)
  const [info, setInfo] = useState<DisclosureInfo | null>(null)
  useEffect(() => {
    disclosure()
      .then(setInfo)
      .catch(() => {})
  }, [])
  const who =
    info?.payer === 'you'
      ? `Sent straight to ${info.host || info.providerLabel} with your own API key. You pay for every request.`
      : `Sent to ${
          (info?.provider === 'compatible' && info.host) ||
          info?.providerLabel ||
          config?.coach?.providerLabel ||
          'the configured AI provider'
        }, running on this server under the instance owner’s account.`
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Before we start</div>
      <h1 {...stylex.props(x.h)}>Meet the Coach</h1>
      <p {...stylex.props(x.p)}>
        It designs your plan from a few answers and adjusts it from what you actually log. It never changes anything
        without your say-so, and you can undo every change.
      </p>
      <div {...sx('ob-sub', x.sub)} style={{ marginTop: 0 }}>
        What it reads
      </div>
      <div {...stylex.props(ob.consent)}>
        {(info?.categories || Object.keys(CATEGORY_TEXT)).map((k) => {
          const [title, sub] = CATEGORY_TEXT[k]?.() || [k, '']
          return (
            <div key={k} {...sx('ob-consent-row', ob.consentRow)}>
              <Icon name="check" {...stylex.props(ob.consentIcon)} />
              <div>
                <b {...stylex.props(ob.consentTitle)}>{title}</b>
                <span {...stylex.props(ob.consentText)}>{sub}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div {...sx('ob-sub', x.sub)}>You decide</div>
      <div {...stylex.props(ob.consent)}>
        <OptionalRows />
      </div>
      <div {...stylex.props(ob.fine)}>
        <div>{who}</div>
        <div>
          Your name, your sign-in details and everything else about your account stay here. Other people’s data is never
          included.
        </div>
        <div style={{ color: 'var(--yellow)' }}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
      </div>
      <div {...sx('ob-foot', x.foot)} style={{ flexDirection: 'column' }}>
        <Button {...sx(null, x.footBtn)} variant="primary" onClick={() => onAgree(info)}>
          I understand, let’s go
        </Button>
        <Button {...sx(null, x.footBtn)} onClick={onDecline}>
          Not now
        </Button>
      </div>
    </>
  )
}
