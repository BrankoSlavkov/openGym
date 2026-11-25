import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it } from 'vite-plus/test'
import { buildLoggedWorkout, appendLoggedWorkout, resolveExercise, findDuplicate, type LogInput, type BuiltLog } from './log-workout.ts'
import { setLabel, workoutVolume, setsDone } from './history.ts'
import { best1RM } from './onerm.ts'
import { mergeStates, stampChange } from './sync-merge.ts'
import type { AppState } from './domain-types.ts'

// Pinned to an evening, local time, so "today" and "now" mean the same thing on every machine.
const NOW = new Date('2026-10-20T19:30:00').getTime()
const TODAY = '2026-10-20'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const profile = (over: Partial<import('./domain-types.ts').AppState> = {}): import('./domain-types.ts').AppState => ({
  unit: 'kg' as const,
  workouts: [] as import('./domain-types.ts').Workout[],
  routines: [] as import('./domain-types.ts').Routine[],
  customEx: [] as import('./domain-types.ts').CustomExercise[],
  exWeights: {},
  deleted: {},
  edited: {},
  ...over,
})
const curls = (over: { unit?: string; exercises?: { exercise: string; sets: { reps: number; weight: number; }[]; }[]; date?: string; start?: string; durationMin?: number; note?: string; name?: string } = {}): NonNullable<Parameters<typeof buildLoggedWorkout>[1]> => ({
  date: TODAY,
  exercises: [
    {
      exercise: 'dumbbell curl',
      sets: [
        { reps: 12, weight: 12 },
        { reps: 12, weight: 12 },
        { reps: 10, weight: 12 },
      ],
    },
  ],
  ...over,
})
const build = (S: AppState, input: LogInput|null|undefined, now: number = NOW) => buildLoggedWorkout(S, input, { now })
function successful(result: ReturnType<typeof build>): BuiltLog {
  if (result.problems) throw new Error('Expected a valid logged-workout fixture')
  return result
}
const bench = (d: string, w: number, prs: string[] = []) => ({
  id: 'w' + d,
  d,
  start: new Date(d + 'T18:00:00').getTime(),
  end: new Date(d + 'T19:00:00').getTime(),
  routineIds: [],
  routineId: null,
  name: 'Bench',
  prs,
  entries: [{ id: '0025', sets: [{ w, r: 5, done: true }], topW: w, target: null }],
})

describe('what the user said becomes the workout Finish would have saved', () => {
  it('"dumbbell curls, 12 kg, 12/12/10": three rows, the catalogue curl, the volume Finish stores', () => {
    const r = build(profile(), curls())
    expect(r.problems).toBeUndefined()
    const w = r.workout
    expect(requiredTestValue(w).d).toBe(TODAY)
    expect(requiredTestValue(w).end).toBe(NOW)
    expect(requiredTestValue(w).routineId).toBe(null)
    expect(requiredTestValue(w).routineIds).toEqual([])
    expect(requiredTestValue(w).entries).toHaveLength(1)
    expect(requiredTestValue(w).entries[0].id).toBe('0294')
    expect(requiredTestValue(w).entries[0].sets).toEqual([
      { w: 12, r: 12, done: true },
      { w: 12, r: 12, done: true },
      { w: 12, r: 10, done: true },
    ])
    expect(requiredTestValue(w).entries[0].topW).toBe(12)
    expect(requiredTestValue(w).vol).toBe(workoutVolume(w))
    expect(requiredTestValue(w).vol).toBe(12 * 34)
    expect(setsDone(requiredTestValue(w))).toBe(3)
    // the Stats screen's (and estimate_1rm's) estimate finds the session
    expect(best1RM(profile({ workouts: [requiredTestValue(w)] }), '0294')).toMatchObject({ w: 12, r: 12, d: TODAY })
  })

  it('a drawing alias id is filed under the exercise it draws, or its history would never find it', () => {
    const r = build(profile(), { date: TODAY, exercises: [{ exercise: '1019', sets: [{ reps: 5, weight: 50 }] }] })
    expect(requiredTestValue(r.workout).entries[0].id).toBe('3841')
    expect(best1RM(profile({ workouts: [requiredTestValue(r.workout)] }), '3841')).not.toBe(null)
  })

  it('a name the catalogue spells twice is a question with both answers, not the first of them', () => {
    const r = build(profile(), {
      date: TODAY,
      exercises: [{ exercise: 'lever chest press', sets: [{ reps: 10, weight: 40 }] }],
    })
    expect(r.workout).toBeUndefined()
    expect(requiredTestValue(requiredTestValue(r.problems)[0].candidates).map((c) => c.id)).toEqual(['0576', '0577'])
    expect(requiredTestValue(requiredTestValue(r.problems)[0].candidates)[0]).toMatchObject({ name: 'lever chest press', equipment: 'leverage machine' })
  })

  it('a name nothing matches offers the closest entries instead of inventing an exercise', () => {
    const r = build(profile(), { date: TODAY, exercises: [{ exercise: 'zercher frobnicate', sets: [{ reps: 5 }] }] })
    expect(requiredTestValue(r.problems)[0].problem).toMatch(/no exercise|more than one/)
  })

  it("the user's own exercise is found by name, and two of the same name ask which", () => {
    const own = { id: 'c1', n: 'Grip Trainer', custom: true as const, bp: 'lower arms', eq: '' }
    expect(resolveExercise(profile({ customEx: [own] }), 'grip trainer')).toMatchObject({ id: 'c1', custom: true })
    const twice = profile({ customEx: [own, { ...own, id: 'c2' }] })
    expect(requiredTestValue(resolveExercise(twice, 'Grip Trainer').candidates).map((c) => c.id)).toEqual(['c1', 'c2'])
  })

  it('createCustom makes the exercise, with a body part read off the name or asked for', () => {
    const made = build(profile(), {
      date: TODAY,
      exercises: [{ exercise: 'Zottman curl machine x', createCustom: true, sets: [{ reps: 8, weight: 10 }] }],
    })
    expect(made.customEx).toHaveLength(1)
    expect(requiredTestValue(made.customEx)[0]).toMatchObject({ n: 'Zottman curl machine x', custom: true, bp: 'upper arms' })
    expect(requiredTestValue(made.workout).entries[0].id).toBe(requiredTestValue(made.customEx)[0].id)
    const vague = build(profile(), {
      date: TODAY,
      exercises: [{ exercise: 'Frobnicator', createCustom: true, sets: [{ reps: 8 }] }],
    })
    expect(requiredTestValue(vague.problems)[0].field).toBe('exercises[0].bodyPart')
    const told = build(profile(), {
      date: TODAY,
      exercises: [{ exercise: 'Frobnicator', createCustom: true, bodyPart: 'back', sets: [{ reps: 8 }] }],
    })
    expect(requiredTestValue(told.customEx)[0].bp).toBe('back')
  })

  it('cardio is refused rather than stored as a rep set at zero speed', () => {
    const r = build(profile(), { date: TODAY, exercises: [{ exercise: 'treadmill running', sets: [{ reps: 1 }] }] })
    expect(r.problems).toBeDefined()
  })
})

describe('the numbers', () => {
  it('pounds into a kilo profile and kilos into a pound one, to the tenth the importer keeps', () => {
    expect(
      requiredTestValue(build(profile(), curls({ unit: 'lb' as const, exercises: [{ exercise: '0294', sets: [{ reps: 10, weight: 25 }] }] }))
        .workout).entries[0].sets[0].w,
    ).toBe(11.3)
    expect(
      requiredTestValue(build(
        profile({ unit: 'lb' as const }),
        curls({ unit: 'kg' as const, exercises: [{ exercise: '0294', sets: [{ reps: 10, weight: 20 }] }] }),
      ).workout).entries[0].sets[0].w,
    ).toBe(44.1)
    expect(
      requiredTestValue(build(profile({ unit: 'lb' as const }), curls({ exercises: [{ exercise: '0294', sets: [{ reps: 10, weight: 25 }] }] }))
        .workout).entries[0].sets[0].w,
    ).toBe(25)
  })

  it('a warm-up is logged as one and stays out of the top weight and the volume', () => {
    const w = build(profile(), {
      date: TODAY,
      exercises: [
        {
          exercise: '0025',
          sets: [
            { reps: 5, weight: 120, warmup: true },
            { reps: 5, weight: 100 },
          ],
        },
      ],
    }).workout
    expect(requiredTestValue(w).entries[0].sets[0]).toMatchObject({ phase: 'warmup' as const })
    expect(requiredTestValue(w).entries[0].topW).toBe(100)
    expect(requiredTestValue(w).vol).toBe(500)
  })

  it('a timed hold keeps its mode on the entry, so it reads back as 1:00 and not as 0 reps', () => {
    const w = build(profile(), { date: TODAY, exercises: [{ exercise: '0463', sets: [{ seconds: 60 }] }] }).workout
    const e = requiredTestValue(w).entries[0]
    expect(e.sets[0]).toEqual({ sec: 60, w: 0, done: true })
    expect(requiredTestValue(e.target).mode).toBe('time')
    // the MCP's get_workout reads every set through a config built from the target
    expect(setLabel(e.id, e.sets[0], { ...e.target, id: e.id })).toBe('1:00')
  })

  it("a dumbbell exercise logged 'each' keeps that meaning, and its volume counts both bells", () => {
    const S = profile({ dbLoad: { '0289': { mode: 'each', _ts: 1 } } })
    const w = build(S, { date: TODAY, exercises: [{ exercise: '0289', sets: [{ reps: 10, weight: 20 }] }] }).workout
    expect(requiredTestValue(requiredTestValue(w).entries[0].target).dbLoad).toBe('each')
    expect(requiredTestValue(w).vol).toBe(400)
    expect(
      requiredTestValue(build(profile(), { date: TODAY, exercises: [{ exercise: '0289', sets: [{ reps: 10, weight: 20 }] }] }).workout)
        .vol,
    ).toBe(200)
    const total = build(profile({ dbLoad: { '0289': { mode: 'total', _ts: 1 } } }), {
      date: TODAY,
      exercises: [{ exercise: '0289', sets: [{ reps: 10, weight: 40 }] }],
    }).workout
    expect(requiredTestValue(requiredTestValue(total).entries[0].target).dbLoad).toBe('total')
    expect(requiredTestValue(total).vol).toBe(400)
  })

  it('failure, RIR and RPE ride on the row; both scales at once, or effort on a hold, are refused', () => {
    const w = build(profile(), {
      date: TODAY,
      exercises: [
        {
          exercise: '0025',
          sets: [
            { reps: 5, weight: 100, rir: 2 },
            { reps: 4, weight: 100, failure: true, rpe: 10 },
          ],
        },
      ],
    }).workout
    expect(requiredTestValue(w).entries[0].sets).toEqual([
      { w: 100, r: 5, done: true, rir: 2 },
      { w: 100, r: 4, done: true, failure: true, rpe: 10 },
    ])
    expect(
      build(profile(), { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 5, rir: 2, rpe: 8 }] }] })
        .problems,
    ).toBeDefined()
    expect(
      build(profile(), { date: TODAY, exercises: [{ exercise: '0463', sets: [{ seconds: 30, rpe: 8 }] }] }).problems,
    ).toBeDefined()
    expect(
      build(profile(), { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 5, rpe: 3 }] }] }).problems,
    ).toBeDefined()
  })

  it('a set with nothing measured, a mix of reps and seconds, or half a rep is refused, all at once', () => {
    const r = build(profile(), {
      date: TODAY,
      exercises: [
        { exercise: '0025', sets: [{}] },
        { exercise: '0025', sets: [{ reps: 5 }, { seconds: 30 }] },
        { exercise: '0025', sets: [{ reps: 2.5 }] },
        { exercise: '0025', sets: [] as import('./domain-types.ts').SetRow[] },
        { exercise: '0025', sets: [{ reps: 5, weight: -5 }] },
      ],
    })
    expect(r.workout).toBeUndefined()
    expect(requiredTestValue(r.problems).map((p) => p.field)).toEqual([
      'exercises[0].sets[0]',
      'exercises[1].sets',
      'exercises[2].sets[0]',
      'exercises[3].sets',
      'exercises[4].sets[0]',
    ])
  })

  it('dates: not tomorrow, not 2026-02-30, not a start later than now', () => {
    expect(requiredTestValue(build(profile(), curls({ date: '2026-10-21' })).problems)[0].field).toBe('date')
    expect(requiredTestValue(build(profile(), curls({ date: '2026-02-30' })).problems)[0].field).toBe('date')
    expect(requiredTestValue(build(profile(), curls({ start: '21:00' })).problems)[0].field).toBe('start')
    expect(requiredTestValue(build(profile(), curls({ start: '9am' })).problems)[0].field).toBe('start')
  })

  it('times: today ends now; a given start and length are kept; the past gets the backfill 18:00 and hour', () => {
    const today = build(profile(), curls({ durationMin: 45 })).workout
    expect([requiredTestValue(today).start, requiredTestValue(today).end]).toEqual([NOW - 45 * 60000, NOW])
    // no length given: the backfill's hour, not a zero-minute session
    const untimed = build(profile(), curls()).workout
    expect(requiredTestValue(untimed).end - requiredTestValue(untimed).start).toBe(60 * 60000)
    const given = build(profile(), curls({ start: '17:10', durationMin: 50 })).workout
    expect(requiredTestValue(given).start).toBe(new Date('2026-10-20T17:10:00').getTime())
    expect(requiredTestValue(given).end - requiredTestValue(given).start).toBe(50 * 60000)
    const past = build(profile(), curls({ date: '2026-10-18' }))
    expect(past.past).toBe(true)
    expect(requiredTestValue(past.workout).start).toBe(new Date('2026-10-18T18:00:00').getTime())
    expect(requiredTestValue(past.workout).end - requiredTestValue(past.workout).start).toBe(60 * 60000)
  })
})

describe('the same call twice is one workout', () => {
  it('the id comes from the description, not the clock: a retry minutes later names the same workout', () => {
    const a = build(profile(), curls()).workout
    const b = build(profile(), curls(), NOW + 7 * 60000).workout
    expect(requiredTestValue(a).end).not.toBe(requiredTestValue(b).end)
    expect(requiredTestValue(b).id).toBe(requiredTestValue(a).id)
  })

  it('a retry after the first write landed adds nothing', () => {
    const S = profile()
    expect(appendLoggedWorkout(S, successful(build(S, curls())), { now: NOW }).added).toBe(true)
    const again = appendLoggedWorkout(S, successful(build(S, curls(), NOW + 60000)), { now: NOW + 60000 })
    expect(again).toMatchObject({ added: false, reason: 'duplicate' })
    expect(S.workouts).toHaveLength(1)
  })

  it('the same sets reworded (another note) are a duplicate too, unless the caller says it is a second session', () => {
    const S = profile()
    appendLoggedWorkout(S, successful(build(S, curls())), { now: NOW })
    const reworded = build(S, curls({ note: 'felt strong' }))
    expect(findDuplicate(S, requiredTestValue(reworded.workout))).not.toBe(null)
    expect(appendLoggedWorkout(S, successful(reworded), { now: NOW }).added).toBe(false)
    expect(appendLoggedWorkout(S, successful(reworded), { now: NOW, allowDuplicate: true }).added).toBe(true)
    expect(new Set(requiredTestValue(S.workouts).map((w) => w.id)).size).toBe(2)
  })
})

describe('filed the way Finish files it', () => {
  it('today: a heavier top set than history is a PR, and becomes the confirmed weight', () => {
    const S = profile({
      workouts: [bench('2026-10-13', 100, ['0025'])],
      exWeights: { '0025': { w: 100, d: '2026-10-13' } },
    })
    const r = appendLoggedWorkout(
      S,
      successful(build(S, { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 3, weight: 105 }] }] })),
      { now: NOW },
    )
    expect(r.workout.prs).toEqual(['0025'])
    expect(requiredTestValue(S.exWeights)['0025']).toEqual({ w: 105, d: TODAY })
    expect(S._ts).toBeGreaterThanOrEqual(NOW)
  })

  it('today, assisted: less help is the better set, and a warm-up with more help moves nothing', () => {
    const S = profile({ exWeights: { 1432: { w: 25, d: '2026-10-13' } } })
    appendLoggedWorkout(
      S,
      successful(build(S, {
        date: TODAY,
        exercises: [
          {
            exercise: '1432',
            sets: [
              { reps: 8, weight: 35, warmup: true },
              { reps: 8, weight: 20 },
              { reps: 8, weight: 22.5 },
            ],
          },
        ],
      })),
      { now: NOW },
    )
    expect(requiredTestValue(S.exWeights)['1432']).toEqual({ w: 20, d: TODAY })
  })

  it('into the past: confirmed weights stay; badges are held against the history around it', () => {
    const later = bench('2026-10-15', 100, ['0025'])
    const S = profile({ workouts: [later], exWeights: { '0025': { w: 100, d: '2026-10-15' } } })
    const r = appendLoggedWorkout(
      S,
      successful(build(S, { date: '2026-10-10', exercises: [{ exercise: '0025', sets: [{ reps: 3, weight: 110 }] }] })),
      { now: NOW },
    )
    expect(requiredTestValue(S.exWeights)['0025']).toEqual({ w: 100, d: '2026-10-15' })
    expect(requiredTestValue(S.workouts).map((w) => w.d)).toEqual(['2026-10-10', '2026-10-15'])
    expect(r.workout.prs).toEqual(['0025'])
    expect(r.workout._ts).toBe(NOW)
    expect(requiredTestValue(S.workouts)[1].prs).toEqual([])
  })

  it('a new custom exercise is filed with the workout, once', () => {
    const S = profile()
    const built = build(S, {
      date: TODAY,
      exercises: [{ exercise: 'Frobnicator', createCustom: true, bodyPart: 'back', sets: [{ reps: 8 }] }],
    })
    appendLoggedWorkout(S, successful(built), { now: NOW })
    expect(requiredTestValue(S.customEx).map((c) => c.n)).toEqual(['Frobnicator'])
  })
})

describe('found in review', () => {
  it('a description without a unit is read in the unit the caller fixed, and its id does not depend on the profile', () => {
    const input = { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 5, weight: 100 }] }] }
    const kg = buildLoggedWorkout(profile(), input, { now: NOW, unit: 'kg' as const })
    const nowLb = buildLoggedWorkout(profile({ unit: 'lb' as const }), input, { now: NOW, unit: 'kg' as const })
    expect(requiredTestValue(nowLb.workout).entries[0].sets[0].w).toBe(220.5)
    expect(requiredTestValue(nowLb.workout).id).toBe(requiredTestValue(kg.workout).id)
    expect(requiredTestValue(build(profile({ unit: 'lb' as const }), input).workout).id).toBe(requiredTestValue(kg.workout).id)
  })

  it('a second session with the same sets, allowed once, is not logged a third time by a retry', () => {
    const S = profile()
    appendLoggedWorkout(S, successful(build(S, curls({ start: '08:00', durationMin: 30 }))), { now: NOW })
    const second = curls({ start: '17:00', durationMin: 30, name: 'Evening' })
    expect(appendLoggedWorkout(S, successful(build(S, second)), { now: NOW, allowDuplicate: true }).added).toBe(true)
    const retry = appendLoggedWorkout(S, successful(build(S, second, NOW + 60000)), { now: NOW + 60000, allowDuplicate: true })
    expect(retry).toMatchObject({ added: false, reason: 'duplicate' })
    expect(S.workouts).toHaveLength(2)
  })

  it("this morning's session logged after tonight's takes tonight's badge away, as a backfill does", () => {
    const evening = {
      ...bench(TODAY, 100, ['0025']),
      start: new Date(`${TODAY}T18:00:00`).getTime(),
      end: new Date(`${TODAY}T19:00:00`).getTime(),
    }
    const S = profile({ workouts: [evening], exWeights: { '0025': { w: 100, d: TODAY } } })
    const r = appendLoggedWorkout(
      S,
      successful(build(S, {
        date: TODAY,
        start: '10:00',
        durationMin: 60,
        exercises: [{ exercise: '0025', sets: [{ reps: 3, weight: 110 }] }],
      })),
      { now: NOW },
    )
    expect(requiredTestValue(S.workouts).map((w) => w.id)).toEqual([r.workout.id, evening.id])
    expect(r.workout.prs).toEqual(['0025'])
    expect(requiredTestValue(S.workouts)[1].prs).toEqual([])
  })

  it('a session that would end later than now is refused, today or from yesterday', () => {
    expect(requiredTestValue(build(profile(), curls({ start: '19:00', durationMin: 120 })).problems)[0].field).toBe('durationMin')
    expect(
      requiredTestValue(build(profile(), curls({ date: '2026-10-19', start: '23:00', durationMin: 24 * 60 })).problems)[0].field,
    ).toBe('durationMin')
  })

  it("a custom exercise's muscles ride on the entry, so a device deleting it unseen leaves the sets their credit", () => {
    const own = { id: 'c1', n: 'Landmine press thing', custom: true as const, eq: 'custom', bp: 'chest', tg: '', desc: '' }
    const w = build(profile({ customEx: [own] }), {
      date: TODAY,
      exercises: [{ exercise: 'c1', sets: [{ reps: 8, weight: 20 }] }],
    }).workout
    expect(requiredTestValue(w).entries[0].muscleSnapshot).toBeTruthy()
    expect(
      requiredTestValue(build(profile(), { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 5 }] }] }).workout).entries[0]
        .muscleSnapshot,
    ).toBeUndefined()
  })

  it('a new custom exercise filed under cardio is refused like built-in cardio', () => {
    const r = build(profile(), {
      date: TODAY,
      exercises: [{ exercise: 'Frobnicator', createCustom: true, bodyPart: 'cardio', sets: [{ reps: 8 }] }],
    })
    expect(requiredTestValue(r.problems)[0].problem).toMatch(/cardio/)
  })
})

describe('found in review, round 2', () => {
  it("today with a start and no length is the backfill's hour, not start-until-now", () => {
    const w = build(profile(), curls({ start: '09:00' })).workout
    expect(requiredTestValue(w).end - requiredTestValue(w).start).toBe(60 * 60000)
    // and an hour that would run past now ends now
    const late = build(profile(), curls({ start: '19:00' })).workout
    expect(requiredTestValue(late).end).toBe(NOW)
  })

  it('"just did" after a session logged in the app this past hour is filed after it, as a live finish', () => {
    const app = {
      ...bench(TODAY, 100),
      id: 'w-app',
      start: new Date(`${TODAY}T18:00:00`).getTime(),
      end: new Date(`${TODAY}T19:10:00`).getTime(),
      entries: [{ id: '0025', sets: [{ w: 100, r: 5, done: true }], topW: 100, target: null }],
    }
    const S = profile({ workouts: [app], exWeights: { '0294': { w: 10, d: '2026-10-13' } } })
    const built = build(S, curls())
    expect(requiredTestValue(built.workout).start).toBeGreaterThanOrEqual(app.end)
    const r = appendLoggedWorkout(S, successful(built), { now: NOW })
    expect(requiredTestValue(S.workouts).map((w) => w.id)).toEqual(['w-app', r.workout.id])
    expect(requiredTestValue(S.exWeights)['0294']).toEqual({ w: 12, d: TODAY })
    expect(r.workout._ts).toBeUndefined()
  })

  it('just after midnight, the default hour does not start yesterday', () => {
    const at = new Date(`${TODAY}T00:30:00`).getTime()
    const w = buildLoggedWorkout(profile(), curls(), { now: at }).workout
    expect(requiredTestValue(w).start).toBe(new Date(`${TODAY}T00:00:00`).getTime())
    expect(requiredTestValue(w).d).toBe(TODAY)
  })

  it('a key every object has is no exercise', () => {
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      const r = build(profile(), { date: TODAY, exercises: [{ exercise: name, sets: [{ reps: 8, weight: 20 }] }] })
      expect(r.workout, name).toBeUndefined()
    }
  })

  it('a name nothing is close to says so, even with suggestions', () => {
    const r = build(profile(), { date: TODAY, exercises: [{ exercise: 'zercher frobnicate', sets: [{ reps: 5 }] }] })
    expect(requiredTestValue(r.problems)[0].problem).toMatch(/^no exercise in the library matches/)
  })

  it('the meaning fixed for a request wins over a default changed since', () => {
    const S = profile({ dbLoad: { '0289': { mode: 'total', _ts: 2 } } })
    const w = buildLoggedWorkout(
      S,
      { date: TODAY, exercises: [{ exercise: '0289', sets: [{ reps: 10, weight: 20 }] }] },
      { now: NOW, meanings: { '0289': 'each' } },
    ).workout
    expect(requiredTestValue(requiredTestValue(w).entries[0].target).dbLoad).toBe('each')
    expect(requiredTestValue(w).vol).toBe(400)
    const asIs = buildLoggedWorkout(
      S,
      { date: TODAY, exercises: [{ exercise: '0289', sets: [{ reps: 10, weight: 20 }] }] },
      { now: NOW, meanings: { '0289': 'as' } },
    ).workout
    expect(requiredTestValue(requiredTestValue(asIs).entries[0].target).dbLoad).toBeUndefined()
  })
})

describe('found in review, round 3', () => {
  const appSession = (start: string, end: string, w: number = 100, prs: string[] = []) => ({
    ...bench(TODAY, w, prs),
    id: 'w-app',
    start: new Date(`${TODAY}T${start}`).getTime(),
    end: new Date(`${TODAY}T${end}`).getTime(),
  })

  it('a length the caller gave is kept, even when it reaches back past the session just logged', () => {
    const S = profile({ workouts: [appSession('18:00:00', '19:10:00')] })
    const r = build(S, curls({ durationMin: 60 }))
    expect(r.problems).toBeUndefined()
    expect(requiredTestValue(r.workout).end - requiredTestValue(r.workout).start).toBe(60 * 60000)
  })

  it('a given length that would start yesterday is a question, not a shorter session', () => {
    const r = buildLoggedWorkout(profile(), curls({ durationMin: 90 }), {
      now: new Date(`${TODAY}T00:30:00`).getTime(),
    })
    expect(requiredTestValue(r.problems)[0].field).toBe('durationMin')
  })

  it('a "just did" seconds after the app session lasts the five-minute floor and is filed after it, as a live finish', () => {
    for (const [from, to] of [
      ['18:00:00', '19:29:55'],
      ['18:50:00', '19:27:00'],
    ]) {
      const S = profile({ workouts: [appSession(from, to)] })
      const built = build(S, curls())
      expect(requiredTestValue(built.workout).end - requiredTestValue(built.workout).start, from).toBe(5 * 60000)
      const r = appendLoggedWorkout(S, successful(built), { now: NOW })
      expect(
        requiredTestValue(S.workouts).map((w) => w.id),
        from,
      ).toEqual(['w-app', r.workout.id])
      expect(r.workout._ts, from).toBeUndefined()
      expect(requiredTestValue(S.exWeights)['0294'], from).toEqual({ w: 12, d: TODAY })
    }
  })

  it("a session on file newer than now (another device's clock ahead) is not jumped: badges are rebuilt", () => {
    const ahead = appSession('19:32:00', '19:35:00', 100, ['0025'])
    const S = profile({ workouts: [ahead] })
    const built = build(S, { date: TODAY, exercises: [{ exercise: '0025', sets: [{ reps: 3, weight: 110 }] }] })
    expect(requiredTestValue(built.workout).end - requiredTestValue(built.workout).start).toBe(5 * 60000)
    const r = appendLoggedWorkout(S, successful(built), { now: NOW })
    expect(requiredTestValue(S.workouts).map((w) => w.id)).toEqual([r.workout.id, 'w-app'])
    expect(r.workout.prs).toEqual(['0025'])
    expect(requiredTestValue(S.workouts)[1].prs).toEqual([])
  })
})
