// "Your month in openGym" (v1.4.5, gm-insights): the year's story engine (lib/wrapped.js,
// lib/wrapped-cards.js, components/Wrapped.jsx) for one calendar month, shorter. The month in
// numbers, its records, how consistent it was, the exercise of the month on the muscle map, what
// was new, and one line to go out on. Every card is a picture to share, drawn by the same layout.
//
// A month is the user's own calendar month: a workout belongs to the month of its local day
// (workoutDay), as in the year. The records are the ones each workout saved when it was finished
// (lib/finish-workout.js sessionPrs, kept in `w.prs`); a workout that came in without them (an
// import) is asked sessionPrs against the history before it, so it is judged by the same rule.
// Reads the profile, stores nothing, sends nothing.
import { workoutDay, workoutDuration, sessionVolume, doneUnits } from './history.ts'
import { isWarmupRow } from './workout-model.ts'
import { isAssisted } from './exercises.ts'
import { MUSCLES, MUSCLE_NAME, loadOfWorkouts, levelsOf } from './muscles.ts'
import { sessionPrs } from './finish-workout.ts'
import { comparisonFor } from './wrapped.ts'
import { volumeParts, hoursOf, comparisonLine, exName } from './wrapped-cards.ts'
import { weekKey, weekStartOf, fmtDur, fmtNum, MONTHS_LONG } from './format.ts'
import { shownWeight, exUnitOf } from './ex-unit.ts'
import { LB_KG } from './units.ts'
import { activityTotals } from './activities.ts'
import type { AppState, WeightUnit, Workout, WorkoutEntry } from './domain-types.ts'
import type { StoryCard } from './wrapped-cards.ts'

type MonthWorkout = { workout: Workout; day: string }
export type MonthStats = NonNullable<ReturnType<typeof monthStats>>

const YM = /^\d{4}-\d{2}$/
const MIN_SESSION_MS = 60000

const byTime = (a: MonthWorkout, b: MonthWorkout) =>
  a.day < b.day ? -1 : a.day > b.day ? 1 : (Number(a.workout.start) || 0) - (Number(b.workout.start) || 0)
const all = (S: AppState | null | undefined) =>
  (Array.isArray(S?.workouts) ? S.workouts : [])
    .flatMap((workout) => {
      const day = workoutDay(workout)
      return day ? [{ workout, day }] : []
    })
    .sort(byTime)
const workSets = (e: WorkoutEntry | null | undefined) =>
  (Array.isArray(e?.sets) ? e.sets : []).filter((s) => !isWarmupRow(s) && doneUnits(s) > 0)
const topWeight = (e: WorkoutEntry | null | undefined) => Math.max(0, ...workSets(e).map((s) => Number(s.w) || 0))

/** 'YYYY-MM' of the month before. */
export function prevMonth(ym: string) {
  const [y = NaN, m = NaN] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/** Every month with a workout, newest first ('YYYY-MM'). */
export function storyMonths(S: AppState | null | undefined) {
  return [...new Set(all(S).map((w) => w.day.slice(0, 7)))]
    .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
    .reverse()
}

/**
 * The month Stats offers: the month before `today` when it has workouts (it is complete), else
 * this month so far, else null.
 */
export function offeredMonth(S: AppState | null | undefined, today: string) {
  const ms = storyMonths(S)
  const cur = today.slice(0, 7)
  const prev = prevMonth(cur)
  return ms.includes(prev) ? prev : ms.includes(cur) ? cur : null
}

// The weeks (in the profile's week) that touch the month, as week keys.
function weeksOfMonth(ym: string, wkStart: number) {
  const [y = NaN, m = NaN] = ym.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  const keys = new Set<string>()
  for (let d = 1; d <= last; d++) keys.add(weekKey(`${ym}-${String(d).padStart(2, '0')}`, wkStart))
  return [...keys]
}

/** The records a workout set: its saved `prs`, or sessionPrs against the history before it. */
function recordsOf(w: Workout, before: Workout[], S: AppState) {
  if (Array.isArray(w.prs)) return w.prs.filter((id) => typeof id === 'string')
  return sessionPrs({ ...S, workouts: before }, w.entries || []).prs
}

/**
 * Everything the month's cards say, or null without a workout in it. `today` decides whether the
 * month is still going (then its weeks are counted up to this week).
 */
export function monthStats(S: AppState, ym: string, today: string | null = null) {
  if (!YM.test(String(ym))) return null
  const list = all(S)
  const ws = list.filter((w) => w.day.slice(0, 7) === ym)
  if (!ws.length) return null
  const unit: WeightUnit = S?.unit === 'lb' ? 'lb' : 'kg'
  const wkStart = weekStartOf(S)
  const start = ym + '-01'

  let ms = 0,
    timed = 0,
    volume = 0,
    sets = 0
  const days = new Set<string>()
  const perEx = new Map<string, { sets: number; name: string | null }>()
  const records = new Map<string, { w: number; d: string }>() // id -> { w, d }
  const firstSeen = new Map<string, string>() // id -> first day ever
  for (const { workout, day } of list)
    for (const e of workout.entries || [])
      if (e?.id && workSets(e).length && !firstSeen.has(e.id)) firstSeen.set(e.id, day)

  for (const item of ws) {
    const { workout: w, day } = item
    days.add(day)
    volume += sessionVolume(w, S)
    const dur = workoutDuration(w)
    if (dur >= MIN_SESSION_MS) {
      ms += dur
      timed++
    }
    const before = list.slice(0, list.indexOf(item)).map(({ workout }) => workout)
    for (const id of new Set(recordsOf(w, before, S))) {
      const top = Math.max(0, ...(w.entries || []).filter((e) => e?.id === id).map(topWeight))
      if (!records.has(id) || top > (records.get(id)?.w ?? 0)) records.set(id, { w: top, d: day })
    }
    for (const e of w.entries || []) {
      if (!e || typeof e.id !== 'string') continue
      const n = workSets(e).reduce((m, s) => m + doneUnits(s), 0)
      if (!n) continue
      sets += n
      const cur = perEx.get(e.id) || { sets: 0, name: null }
      cur.sets += n
      const oldExercise = 'ex' in e && e.ex && typeof e.ex === 'object' ? e.ex : null
      if (!cur.name && oldExercise && 'n' in oldExercise && typeof oldExercise.n === 'string') cur.name = oldExercise.n
      perEx.set(e.id, cur)
    }
  }

  let topEx: { id: string; sets: number; name: string | null } | null = null
  for (const [id, v] of perEx)
    if (!topEx || v.sets > topEx.sets || (v.sets === topEx.sets && id < topEx.id)) topEx = { id, ...v }
  const load = loadOfWorkouts(ws.map(({ workout }) => workout))
  let topMuscle: string | null = null
  for (const m of MUSCLES)
    if ((load[m] || 0) > 0 && (!topMuscle || (load[m] ?? 0) > (load[topMuscle] ?? 0))) topMuscle = m

  // Records: the heaviest gain past the best before the month first, assisted lifts left out of the
  // list (less help is the record there, and "+10 kg" would read the wrong way round).
  const bestBefore = (id: string) =>
    Math.max(
      0,
      ...list
        .filter(({ day }) => day < start)
        .flatMap(({ workout }) => (workout.entries || []).filter((e) => e?.id === id).map(topWeight)),
    )
  const recordList = [...records]
    .filter(([id, r]) => !isAssisted(id) && r.w > 0)
    .map(([id, r]) => {
      const prev = bestBefore(id)
      return { id, w: r.w, d: r.d, gain: prev > 0 ? r.w - prev : null }
    })
    .sort((a, b) => (b.gain ?? -1) - (a.gain ?? -1) || b.w - a.w || (a.id < b.id ? -1 : 1))

  const monthWeeks = weeksOfMonth(ym, wkStart)
  const nowWeek = today && today.slice(0, 7) === ym ? weekKey(today, wkStart) : null
  const weeks = nowWeek ? monthWeeks.filter((k) => k <= nowWeek) : monthWeeks
  const trained = new Set(ws.map(({ day }) => weekKey(day, wkStart)))

  const prevYm = prevMonth(ym)
  const pws = list.filter((w) => w.day.slice(0, 7) === prevYm)
  return {
    ym,
    unit,
    workouts: ws.length,
    days: days.size,
    ms,
    timed,
    avgMs: timed ? ms / timed : 0,
    volume,
    volumeKg: unit === 'lb' ? volume * LB_KG : volume,
    sets,
    weeks: { trained: weeks.filter((k) => trained.has(k)).length, of: weeks.length },
    prs: records.size,
    records: recordList,
    topExercise: topEx ? { id: topEx.id, sets: topEx.sets, name: topEx.name } : null,
    topMuscle: topMuscle ? { id: topMuscle } : null,
    load,
    newExercises: [...firstSeen].filter(([, d]) => d.slice(0, 7) === ym).map(([id]) => id),
    prev: pws.length
      ? { ym: prevYm, workouts: pws.length, volume: pws.reduce((v, w) => v + sessionVolume(w.workout, S), 0) }
      : null,
    running: !!nowWeek,
  }
}

/* ---------- the words ---------- */

const nf = (n: number, max = 0) => {
  try {
    return new Intl.NumberFormat('en-GB', { maximumFractionDigits: max }).format(n)
  } catch {
    return String(Math.round(n))
  }
}

/** "October" in the app's language. */
const monthName = (ym: string) => MONTHS_LONG[Number(ym.slice(5, 7)) - 1] ?? ''
/** "October 2026", for the story's header pill and the share card. */
export const monthLabel = (ym: string) => `${monthName(ym)} ${ym.slice(0, 4)}`

/** The line the month goes out on: the first rule that fits, always a kind one. */
export function funLine(st: MonthStats) {
  if (st.prs >= 5) return 'So many records, the plates are filing a complaint.'
  if (st.weeks.of >= 4 && st.weeks.trained === st.weeks.of) return 'Not a single week off. Your calendar is impressed.'
  if (st.prev && st.workouts > st.prev.workouts) return 'More than last month. Momentum looks good on you.'
  if (st.newExercises.length >= 3) return 'New moves, new muscles asking questions. Curiosity pays.'
  if (st.workouts >= 12) return 'Twelve or more sessions. The gym should start charging you rent.'
  return 'Showing up is the whole trick, and you did it.'
}

/** The month's first and last day ('YYYY-MM-DD'), the last no later than `today` when given. */
export function monthRange(ym: string, today: string | null = null) {
  const [y = NaN, m = NaN] = ym.split('-').map(Number)
  const from = ym + '-01',
    last = `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  return { from, to: today && today >= from && today < last ? today : last }
}

/**
 * Beyond the gym for the month: the runs and matches (lib/activities.ts). { sport }, null when
 * there is none.
 */
export function monthExtras(S: AppState, ym: string) {
  if (!YM.test(String(ym))) return { sport: null }
  const { from, to } = monthRange(ym)
  const sport = activityTotals(S, from, to)
  return { sport: sport.n ? sport : null }
}

/**
 * The cards for one month, the same model as the year's (lib/wrapped-cards.js wrappedCards), so the
 * stories and the share pictures draw them unchanged. Cards with nothing to say are left out.
 * `extras` is monthExtras: a sport card before the summary, when there is one.
 */
export function monthCards(
  st: MonthStats | null,
  S: AppState,
  extras: ReturnType<typeof monthExtras> | null = null,
): StoryCard[] {
  if (!st) return []
  const name = monthName(st.ym)
  const cards: StoryCard[] = []
  cards.push({
    id: 'intro',
    kicker: 'Your month in openGym',
    big: name,
    bigKind: 'text',
    title: st.running ? 'The month so far, the short version.' : 'One month, the short version.',
    lines: ['Tap to start'],
  })

  const lines = []
  if (st.prev) {
    const prev = monthName(st.prev.ym)
    const d = st.workouts - st.prev.workouts
    lines.push(
      d > 0
        ? `${nf(d)} more than ${prev}. Look at you.`
        : d < 0
          ? `${nf(-d)} fewer than ${prev}. Some months are like that.`
          : `Same as ${prev}. Steady wins.`,
    )
  } else lines.push('Your first month on the books here. Welcome in.')
  cards.push({
    id: 'workouts',
    kicker: 'Showing up',
    big: nf(st.workouts),
    num: st.workouts,
    bigKind: 'number',
    title: 'Workouts this month',
    lines,
  })

  if (st.ms > 0) {
    const h = hoursOf(st.ms)
    cards.push({
      id: 'time',
      kicker: 'Time well spent',
      big: nf(h, h < 10 ? 1 : 0),
      num: h,
      bigKind: 'number',
      title: 'Hours of training',
      lines: [`Your average session: ${fmtDur(st.avgMs)}`],
    })
  }

  if (st.volume > 0) {
    const v = volumeParts(st.volume, st.unit)
    cards.push({
      id: 'volume',
      kicker: 'Heavy lifting',
      big: v.value,
      unit: v.unit,
      bigKind: 'number',
      title: 'Lifted in total',
      lines: [comparisonLine(comparisonFor(st.volumeKg))].filter((line) => line !== null),
    })
  }

  if (st.weeks.of > 0) {
    const { trained, of } = st.weeks
    cards.push({
      id: 'streak',
      kicker: 'Consistency',
      big: `${nf(trained)}/${nf(of)}`,
      bigKind: 'number',
      title: 'Weeks with a workout',
      lines: [
        st.days === 1 ? `${st.days} day in the gym.` : `${st.days} days in the gym.`,
        trained === of ? 'Every single week. That is a habit, not a phase.' : 'Every week you showed up counted.',
      ],
    })
  }

  if (st.prs > 0) {
    const shown = st.records
      .slice(0, 3)
      .map((r) => `${exName(r.id)}, ${fmtNum(shownWeight(S, r.id, r.w))} ${exUnitOf(S, r.id)}`)
    cards.push({
      id: 'records',
      kicker: 'Records',
      big: nf(st.prs),
      num: st.prs,
      bigKind: 'number',
      title: 'New personal records',
      lines: shown,
    })
  }

  if (st.topExercise) {
    const { id, sets, name: n } = st.topExercise
    cards.push({
      id: 'top',
      kicker: 'Exercise of the month',
      big: exName(id, n),
      bigKind: 'text',
      title: sets === 1 ? `${nf(sets)} set this month` : `${nf(sets)} sets this month`,
      lines: st.topMuscle ? [`Most trained muscle: ${MUSCLE_NAME[st.topMuscle.id] || st.topMuscle.id}`] : [],
      map: st.topMuscle ? levelsOf(st.load) : null,
    })
  }

  if (st.newExercises.length) {
    const n = st.newExercises.length
    cards.push({
      id: 'new',
      kicker: 'Something new',
      big: nf(n),
      num: n,
      bigKind: 'number',
      title: n === 1 ? 'Exercise you tried for the first time' : 'Exercises you tried for the first time',
      lines: st.newExercises.slice(0, 3).map((id) => exName(id)),
    })
  }

  // Beyond the gym: runs and matches.
  const sport = extras?.sport
  if (sport) {
    const h = sport.min / 60
    const km = sport.km > 0 ? (st.unit === 'lb' ? `${nf(sport.km / 1.609344, 1)} mi` : `${nf(sport.km, 1)} km`) : null
    cards.push({
      id: 'sport',
      kicker: 'Beyond the gym',
      big: nf(sport.n),
      num: sport.n,
      bigKind: 'number',
      title: 'Runs, rides and matches',
      lines: [
        [`${nf(h, h < 10 ? 1 : 0)} hours of it`, km].filter(Boolean).join(' · '),
        'Your legs remember every one.',
      ],
    })
  }

  const v = volumeParts(st.volume, st.unit)
  const tiles = [
    { label: 'Workouts', value: nf(st.workouts) },
    ...(st.ms > 0 ? [{ label: 'Hours', value: nf(hoursOf(st.ms), hoursOf(st.ms) < 10 ? 1 : 0) }] : []),
    ...(st.volume > 0 ? [{ label: 'Lifted in total', value: v.value + ' ' + v.unit }] : []),
    ...(st.prs > 0 ? [{ label: 'Records', value: nf(st.prs) }] : []),
    ...(st.topExercise
      ? [{ label: 'Exercise of the month', value: exName(st.topExercise.id, st.topExercise.name), wide: true }]
      : []),
  ]
  cards.push({
    id: 'summary',
    kicker: `Your ${name} in openGym`,
    big: '',
    bigKind: 'none',
    title: funLine(st),
    lines: [],
    tiles,
  })
  return cards
}
