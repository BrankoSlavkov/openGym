// The Coach, in the demo build.
//
// The GitHub Pages demo has no backend at all, so there is nothing to run a CLI and nothing
// to poll. Rather than hide the feature there — it is the most interesting thing the app
// does — the demo answers the same calls locally with a canned proposal.
//
// It is built from the demo profile's actual routines rather than hard-coded, so every id
// resolves, the before/after values are real, and applying it exercises exactly the same
// code path as a live instance: validate, snapshot, apply, log, revert. What is faked is the
// provider, not the feature.
//
// Nothing here ships in a self-hosted bundle: every entry point is behind DEMO, which Vite
// replaces at build time.

import { EXIDX, EXDB } from './exercises.ts'
import { modeOf, workoutVolume, workoutAt } from './history.ts'
import { isWarmupRow } from './workout-model.ts'
import { best1RM } from './onerm.ts'
import { fmtNum } from './format.ts'
import { planHash } from './coach.ts'
import { waitingProposal } from '../../../api/coach/core/pending.ts'
import type { PendingProposal } from '../../../api/coach/core/pending.ts'
import type { AppState, CatalogueExercise, CoachProfile } from './domain-types.ts'
import type { AdaptChange } from './coach-adapt.ts'
import type { BundleRoutine, ReviewChange } from './coach.ts'
import type { CoachToday } from './coach-context.ts'

/** The job the demo is running, in the server's status shape. */
export interface DemoJob {
  id: string
  kind: string
  state: 'running'
  startedAt: number
}
/** A job that ended without a proposal, in the server's shape. */
export interface DemoJobError {
  errorClass: string
  detail: string
}
/** What demoAdapt is asked: the running session, which exercise, and why. */
export interface DemoAdaptAsk {
  today?: CoachToday | null
  entry?: number
  reason?: string
  activeId?: string | null
}

const DELAY = 2200 // long enough to see "the Coach is thinking…", short enough to forgive

let pending: PendingProposal | null = null
let job: DemoJob | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let lastError: DemoJobError | null = null // the last job that ended without a proposal, in the server's shape

const iso = (d: Date): string => d.toISOString().slice(0, 10)

/** The routine the canned review aims at: the first with two exercises, one to swap and one to cut a set from. */
const reviewable = (S: AppState) => (S.routines || []).find((r) => (r.ex || []).length >= 2)

/** A change-set that reads like a real one, aimed at whatever the demo profile actually has. */
function buildReview(S: AppState): PendingProposal | null {
  const routine = reviewable(S)
  if (!routine) return null
  const reps = (routine.ex || []).filter((e) => modeOf(e) === 'reps')
  const first = reps[0] || routine.ex[0]
  if (!first) return null
  // Anything but `first`: the two changes below swap `first` away and re-set `second`, so the
  // same entry in both aborts the whole change-set on apply (`missing target`). `reps[1]` was
  // not enough — a routine whose only rep-mode exercise sits at index 1 landed on it twice.
  const second = reps.find((e) => e !== first) || routine.ex.find((e) => e !== first)
  const other = (S.routines || []).find((r) => r.id !== routine.id)

  // Something plausible that is *not* in this routine, from the same body part as the first
  // exercise — a swap the reader can believe rather than a random pick out of 1,324.
  const bp = EXIDX[first.id]?.bp
  const swapTo: CatalogueExercise | undefined =
    EXDB.find(
      (e: CatalogueExercise) => e.bp === bp && e.eq === 'dumbbell' && !(routine.ex || []).some((x) => x.id === e.id),
    ) || EXDB.find((e: CatalogueExercise) => e.bp === bp && !(routine.ex || []).some((x) => x.id === e.id))

  const sessions = (S.workouts || []).slice(-9)
  const changes: ReviewChange[] = []
  if (swapTo)
    changes.push({
      id: 'd1',
      type: 'swap-exercise',
      target: { routineId: routine.id, exId: first.id },
      before: EXIDX[first.id]?.n || first.id,
      after: { id: swapTo.id, name: swapTo.n },
      why: 'Every top set on this one came in at RPE 9.5 or above for three sessions and the weight has not moved. Swapping the movement for four weeks usually breaks that stall faster than grinding the same one.',
    })
  if (second)
    changes.push({
      id: 'd2',
      type: 'sets',
      target: { routineId: routine.id, exId: second.id },
      before: second.sets ?? 3,
      after: Math.max(1, (second.sets ?? 3) - 1),
      why: 'Sessions have been running about fifteen minutes over. This is the accessory with the least to lose from one set fewer.',
    })
  if (other)
    changes.push({
      id: 'd3',
      type: 'week',
      target: { weekday: 6 },
      before: null,
      after: other.id,
      why: 'You have moved this session to Saturday three weeks running. Better the plan says so than that you keep overriding it.',
    })

  return {
    id: 'demo-review',
    kind: 'review',
    createdAt: Date.now(),
    expiresAt: Date.now() + 864e5,
    planHash: planHash(S),
    iteration: 1,
    summary:
      'Three things worth changing, and one worth knowing about. Everything else is working: the squat and the pulls are both progressing on schedule.',
    evidence: {
      from: sessions[0]?.d || iso(new Date(Date.now() - 28 * 864e5)),
      to: sessions.at(-1)?.d || iso(new Date()),
      sessions: sessions.length || 9,
    },
    changes,
    notes: [
      'Body weight has been flat for four weeks while the goal is to gain. That’s a kitchen problem, not a training one. The plan isn’t what’s holding it back.',
    ],
  }
}

/** A small, honest starter plan for the demo's creation flow. */
function buildPlan(S: AppState, intake?: CoachProfile | null | undefined): PendingProposal {
  const pick = (bp: string, eq: string | null): CatalogueExercise | undefined =>
    EXDB.find((e: CatalogueExercise) => e.bp === bp && (!eq || e.eq === eq)) ||
    EXDB.find((e: CatalogueExercise) => e.bp === bp)
  const days = intake?.preferredDays?.length ? intake.preferredDays.slice(0, 3) : [1, 3, 5]
  const eq = (intake?.equipment || [])[0] || null
  const mk = (id: string | undefined, _name: null, sets: number, reps: number, why: string) => ({
    id,
    sets,
    reps,
    mode: 'reps',
    why,
  })
  const routines: BundleRoutine[] = [
    {
      id: 'dr1',
      name: 'Full body A',
      emoji: '💪',
      prog: 'linear',
      why: 'The two big lower-body and pressing patterns first, while you are fresh.',
      ex: [
        mk(
          pick('upper legs', eq)?.id,
          null,
          3,
          8,
          'The main lower-body driver, where most of the strength comes from.',
        ),
        mk(pick('chest', eq)?.id, null, 3, 10, 'Horizontal pressing, the other half of the session.'),
        mk(pick('back', eq)?.id, null, 3, 10, 'A pull for every press, so the shoulders stay balanced.'),
      ].filter((e) => e.id),
    },
    {
      id: 'dr2',
      name: 'Full body B',
      emoji: '🏋️',
      prog: 'linear',
      why: 'The same patterns, different variations: enough overlap to progress, enough difference to stay fresh.',
      ex: [
        mk(pick('upper legs', eq)?.id, null, 3, 10, 'Same pattern, higher reps than day A.'),
        mk(pick('shoulders', eq)?.id, null, 3, 10, 'Vertical pressing.'),
        mk(pick('upper arms', eq)?.id, null, 3, 12, 'Direct arm work, since you asked for it.'),
      ].filter((e) => e.id),
    },
  ]
  const week: Record<string, string | undefined> = {}
  days.forEach((d, i) => {
    week[d] = routines[i % routines.length]?.id
  })
  return {
    id: 'demo-plan',
    kind: 'create',
    createdAt: Date.now(),
    expiresAt: Date.now() + 864e5,
    iteration: 1,
    planHash: planHash(S),
    summary:
      'A two-day rotation across three sessions a week, built around the equipment you listed. Compounds first, one pull for every press, and enough overlap between the days that nothing goes two weeks without being trained.',
    bundle: {
      opengym_plan: 1,
      name: 'Coach plan',
      summary:
        'A two-day rotation across three sessions a week, built around the equipment you listed. Compounds first, one pull for every press, and enough overlap between the days that nothing goes two weeks without being trained.',
      basedOn: (S.workouts || []).length
        ? 'Based on the training already in this demo profile.'
        : 'No training history yet, so starting conservatively.',
      week,
      routines,
      customEx: [],
    },
  }
}

/** One session, read back with its own numbers — no plan changes, just what a coach would say after. */
function buildDebrief(S: AppState, workoutId?: string | null | undefined): PendingProposal | null {
  const all = (S.workouts || []).filter((w) => w && w.d)
  const w = all.find((x) => x.id === workoutId) || all[all.length - 1]
  if (!w) return null
  // workoutVolume() reads `w.entries` and `e.sets` without a guard; every other line here
  // tolerates both being absent. A workout carrying a date and nothing else therefore threw
  // inside the timer below, where at the time nothing caught it — the job stayed 'running'
  // for ever and every later request answered 409.
  const entries = (w.entries || []).map((en) => ({ ...en, sets: en.sets || [] }))
  const done = entries.reduce((n, en) => n + en.sets.filter((s) => s.done && !isWarmupRow(s)).length, 0)
  const planned = entries.reduce((n, en) => n + en.sets.filter((s) => !isWarmupRow(s)).length, 0)
  const vol = Math.round(w.vol !== undefined && Number.isFinite(w.vol) ? w.vol : workoutVolume({ ...w, entries }))
  const prs = (w.prs || []).length
  const minutes = w.end && w.start ? Math.round((w.end - w.start) / 60000) : null
  const complete = planned > 0 && done >= planned
  const score = complete ? (prs ? 9 : 8) : 7
  const highlights = [
    complete ? `Every planned set done: ${done} of ${planned}.` : `${done} of ${planned} planned sets done.`,
    `${fmtNum(vol)} ${S.unit} moved in total.`,
  ]
  if (prs) highlights.push(`${prs} new personal records.`)
  const watch =
    minutes && minutes > 80
      ? [`${minutes} minutes is long. Rest periods may be creeping up.`]
      : ['Top sets logged without an effort rating; add RIR so the next review can read how hard they were.']
  const nextTime = [
    complete ? 'Add the next load step on the main lift.' : 'Repeat the same loads and get every set.',
    'Keep the session under an hour and a quarter.',
  ]
  return {
    id: 'demo-debrief',
    kind: 'debrief',
    createdAt: Date.now(),
    expiresAt: Date.now() + 864e5,
    planHash: planHash(S),
    iteration: 1,
    workout: { id: w.id, d: w.d, name: w.name || null, minutes, vol, sets: done, prs },
    summary: complete
      ? 'A clean session: everything on the sheet got done and the loads held. This is exactly what progress looks like from the inside: unremarkable, repeated.'
      : 'Most of the work got done. One or two sets fell short, which is fine once. It only becomes a signal if the same sets miss next time.',
    score,
    highlights,
    watch,
    nextTime,
  }
}

/** What "the room" would say on a busy instance — five people, plausible medians, your real bests. */
/** The cohort card's numbers, as the server's cohort endpoint answers. */
export interface DemoCohort {
  ok: true
  enabled: true
  sharing: true
  people: number
  minPeople: number
  unit: AppState['unit']
  sessionsPerWeek: { median: number; you: number }
  exercises: { id: string; name: string; people: number; median: number; you: number | null }[]
  rankPct: number
}

export function demoCohort(S: AppState): DemoCohort {
  const since = Date.now() - 56 * 864e5
  const you = Math.round(((S.workouts || []).filter((w) => workoutAt(w) > since).length / 8) * 10) / 10
  const ids = [...new Set((S.routines || []).flatMap((r) => (r.ex || []).map((e) => e.id)))].slice(0, 5)
  const exercises = ids.map((id) => {
    const b = best1RM(S, id)
    const mine = b ? Math.round(b.est * 10) / 10 : null
    return { id, name: EXIDX[id]?.n || id, people: 4, median: mine ? Math.round(mine * 0.92) : 60, you: mine }
  })
  return {
    ok: true,
    enabled: true,
    sharing: true,
    people: 5,
    minPeople: 3,
    unit: S.unit,
    sessionsPerWeek: { median: 3, you },
    exercises,
    rankPct: 62,
  }
}

/* ---------------- the API surface the demo stands in for ---------------- */

export const demoStatus = (): {
  job: DemoJob | null
  pending: PendingProposal | null
  cap: { used: number; limit: number }
  lastError: DemoJobError | null
} => ({ job, pending, cap: { used: 0, limit: 0 }, lastError })

function start(kind: string, make: () => PendingProposal | null): { job: DemoJob } {
  if (job) throw Object.assign(new Error('The Coach is already thinking about your training.'), { status: 409 })
  const running: DemoJob = { id: 'demo-' + kind, kind, state: 'running', startedAt: Date.now() }
  job = running
  lastError = null
  clearTimeout(timer)
  // A builder that throws still has to end the job: left uncaught, one throw kept `job` at
  // 'running' for ever and every later request answered 409 until the page was reloaded. The
  // failure is recorded the way the server and the phone record theirs, so the chat's
  // job-ended effect writes the same error line it would for them. `nostate` because the only
  // thing a builder can trip over is the shape of the profile's own data.
  timer = setTimeout(() => {
    try {
      pending = make()
    } catch (e) {
      lastError = { errorClass: 'nostate', detail: String((e instanceof Error && e.message) || e) }
    } finally {
      job = null
    }
  }, DELAY)
  return { job: running }
}
export const demoReview = (S: AppState): { job: DemoJob } => {
  // Refused before the job starts, the way demoDebrief refuses with no workout: without a
  // two-exercise routine buildReview has nothing to aim at, and a job that runs the whole wait
  // and ends with neither a proposal nor an error reads as the Coach ignoring you.
  if (!reviewable(S))
    throw Object.assign(new Error('There’s no routine to review yet. Build one with at least two exercises first.'), {
      status: 409,
      code: 'noroutine',
    })
  return start('review', () => buildReview(S))
}
export const demoPlan = (S: AppState, intake?: CoachProfile | null | undefined): { job: DemoJob } => start('create', () => buildPlan(S, intake))
// A refine re-reads the saved answers, as the server's payload does when a refine carries no
// intake of its own (`opts.intake || coach.profile`). Built from nothing, every revised plan
// went back to Mon/Wed/Fri whatever days were chosen at intake.
export const demoRefine = (S: AppState): { job: DemoJob } =>
  start('create', () => {
    const p = buildPlan(S, S.coach?.profile || null)
    return {
      ...p,
      iteration: (Number(pending?.iteration) || 1) + 1,
      summary: 'Revised as you asked. Everything you did not question is exactly as it was.' + ' ' + p.summary,
    }
  })
export const demoDebrief = (S: AppState, workoutId?: string | null | undefined): { job: DemoJob } => {
  if (!(S.workouts || []).some((w) => w && w.d))
    throw Object.assign(new Error('There’s no workout to look at yet. Log one first.'), {
      status: 409,
      code: 'noworkout',
    })
  return start('debrief', () => buildDebrief(S, workoutId))
}
// The demo has no model behind it: a question gets a sample answer that says so.
export const demoAsk = (S: AppState, text: unknown): { job: DemoJob } =>
  start('ask', () => ({
    id: 'demo-ask-' + Date.now().toString(36),
    kind: 'ask',
    createdAt: Date.now(),
    expiresAt: Date.now() + 864e5,
    planHash: planHash(S),
    iteration: 1,
    prev: waitingProposal(pending),
    answer: `This is the demo, so there is no AI model behind me. On your own server I answer questions like “${String(text || '').slice(0, 80)}” with your plan, your last sessions and the workout you are doing right now.`,
  }))
// "Ask the Coach" mid-workout: a canned answer aimed at the exercise asked about, with the same
// change types and fields a real one carries, so ticking and applying them runs the real code.
export const demoAdapt = (S: AppState, { today, entry, reason, activeId }: DemoAdaptAsk = {}): { job: DemoJob } =>
  start('adapt', () => {
    const en = entry === undefined ? undefined : today?.entries?.[entry]
    const open = (en?.sets || []).filter((x) => !x.warmup && !x.done).length
    const ex = en?.id != null ? EXIDX[en.id] : undefined
    const name = ex?.n || ''
    const inSession = new Set((today?.entries || []).map((e) => e.id))
    const like: CatalogueExercise | undefined = EXDB.find(
      (e: CatalogueExercise) =>
        e.tg === ex?.tg &&
        e.id !== en?.id &&
        !inSession.has(e.id) &&
        /dumbbell|cable|lever/.test(e.eq || ''),
    )
    const at = { entry, exId: en?.id }
    const changes: AdaptChange[] =
      !en || !open
        ? []
        : reason === 'pain'
          ? like
            ? [
                {
                  id: 'a0',
                  type: 'swap',
                  ...at,
                  to: like.id,
                  toName: like.n,
                  why: 'It pinches, so the sets you have left go to a movement that loads the same muscle from a kinder angle.',
                },
              ]
            : [
                {
                  id: 'a0',
                  type: 'weight',
                  ...at,
                  pct: -20,
                  why: 'It pinches, so lighter for the rest of it. Stop if it still hurts.',
                },
              ]
          : reason === 'great'
            ? [
                {
                  id: 'a0',
                  type: 'weight',
                  ...at,
                  pct: 5,
                  why: 'You feel strong, so a little more on the bar for what is left. Not a new max, just a nudge.',
                },
              ]
            : reason === 'busy' && !(en.sets || []).some((x) => x.done)
              ? [
                  {
                    id: 'a0',
                    type: 'move',
                    ...at,
                    place: 'last',
                    why: 'The rack is taken, so do it at the end. The rest of the session does not need it.',
                  },
                ]
              : [
                  {
                    id: 'a0',
                    type: 'sets',
                    ...at,
                    sets: Math.max(0, open - 1),
                    before: open,
                    why: 'One set less keeps the session doable today and still counts.',
                  },
                ]
    return {
      id: 'demo-adapt-' + Date.now().toString(36),
      kind: 'adapt',
      createdAt: Date.now(),
      expiresAt: Date.now() + 864e5,
      planHash: planHash(S),
      iteration: 1,
      prev: waitingProposal(pending),
      activeId: activeId || null,
      focus: en ? { entry, exId: en.id, name, reason: reason || 'other' } : null,
      summary:
        'This is the demo, so there is no AI model behind me. On your own server I read your session and suggest changes like these.',
      changes,
    }
  })
export const demoResolve = () => {
  pending = pending?.kind === 'ask' || pending?.kind === 'adapt' ? waitingProposal(pending.prev) : null
  return { ok: true }
}
export const demoDisclosure = () => ({
  provider: 'demo',
  providerLabel: 'the configured AI provider',
  categories: ['plan', 'training', 'bodyweight', 'profile', 'prefs'],
  version: 1,
})
