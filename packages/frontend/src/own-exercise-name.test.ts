import { requiredTestValue } from './test-required.ts'
// P10 (1.4.5 UX round): a custom exercise called "am Turm" showed as "Am Turm" in the English
// UI, because it shared the catalogue's title-casing. A name the user typed is shown exactly as
// typed, wherever it appears: as an element (exerciseNameClass) and as plain text
// (exerciseNameText: toasts, the share card, the workout as text).
// The catalogue keeps its rule (#290).
import appCss from 'virtual:opengym-selector-css'
import { describe, it, expect, afterEach } from 'vite-plus/test'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { registerCustom, EXIDX, isCustomEx } from './lib/exercises.ts'
import { exerciseNameClass, exerciseNameFor } from './lib/exercise-name.ts'
import { exerciseNameText } from './lib/format.ts'
import { shareCardModel } from './lib/share-card.ts'
import { workoutText } from './lib/workout-text.ts'

const read = (f: string | URL) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8')
const BENCH = Object.values(EXIDX).find((e) => e.n === 'barbell bench press')
afterEach(() => registerCustom([]))

describe('own exercise names are shown as typed', () => {
  it('as an element and as text, with or without the custom flag on the stored entry', () => {
    // a plan import before 1.3.8 stored its exercises without the flag (isCustomEx)
    registerCustom([
      { id: 'c-turm', n: 'am Turm', bp: 'back', eq: 'cable', custom: true },
      {
        id: 'c-old',
        n: 'iPhone curl von unten',
        bp: 'arms',
        eq: 'cable',
      } as import('./lib/domain-types.ts').CustomExercise,
    ])
    for (const id of ['c-turm', 'c-old']) {
      const ex = EXIDX[id]
      expect(isCustomEx(ex)).toBe(true)
      expect(exerciseNameClass(ex), id).toBe('')
      expect(exerciseNameText(ex), id).toBe(ex.n)
    }
    expect(exerciseNameText(EXIDX['c-turm'])).toBe('am Turm')
  })

  it('the catalogue keeps its title-casing (#290)', () => {
    expect(exerciseNameClass(BENCH)).toBe('capitalize')
    expect(exerciseNameText(BENCH)).toBe('Barbell Bench Press')
    expect(exerciseNameFor(BENCH)).toBe('barbell bench press')
  })

  it('the share card and the workout as text write it as typed, next to a title-cased catalogue lift', () => {
    registerCustom([{ id: 'c-turm', n: 'am Turm', bp: 'back', eq: 'cable', custom: true }])
    const sets = [
      { w: 40, r: 10, done: true },
      { w: 40, r: 9, done: true },
    ]
    const w: import('./lib/domain-types.ts').Workout = {
      id: 'w1',
      d: '2026-11-10',
      start: Date.parse('2026-11-10T18:00:00'),
      end: Date.parse('2026-11-10T19:00:00'),
      name: 'Pull',
      entries: [
        { id: 'c-turm', target: { mode: 'reps', sets: 2, reps: 10, weight: 40 }, sets },
        { id: requiredTestValue(BENCH).id, target: { mode: 'reps', sets: 2, reps: 10, weight: 40 }, sets },
      ],
    }
    const S: import('./lib/domain-types.ts').AppState = {
      unit: 'kg',
      workouts: [w],
      routines: [],
      customEx: [EXIDX['c-turm'] as import('./lib/domain-types.ts').CustomExercise],
    }
    const nameOf = (e: import('./lib/domain-types.ts').WorkoutEntry) => exerciseNameFor(EXIDX[requiredTestValue(e.id)])
    const card = shareCardModel(w, { state: S, unit: 'kg', nameOf })
    expect(card.lifts.map((l) => l.name)).toEqual(['am Turm', 'Barbell Bench Press'])
    const text = workoutText(w, { state: S, unit: 'kg', nameOf })
    expect(text).toContain('am Turm')
    expect(text).not.toContain('Am Turm')
    expect(text).toContain('Barbell Bench Press')
  })

  it('no stylesheet title-cases a name that arrives already cased', () => {
    const css = appCss
    const circuit = read('./components/CircuitPlayer.styles.ts')
    for (const key of ['cpName', 'cpStN', 'cpAfter']) {
      const rule = circuit.match(new RegExp('  ' + key + ': \\{([\\s\\S]*?)\\n  \\},'))?.[1]
      expect(rule, key).toBeTruthy()
      expect(rule, key).not.toMatch(/capitalize/)
    }
    expect(css).not.toMatch(/\.cp-next-l li span:first-child\{text-transform:capitalize\}/)
    expect(read('./views/FocusView.styles.ts')).not.toMatch(/title: \{[^}]*capitalize/)
    // the views that hard-coded it take the class per exercise now
    expect(read('./views/FocusView.tsx')).toMatch(/<h2 \{\.\.\.sx\(exerciseNameClass\(ex\), x\.title\)\}>/)
    expect(read('./views/focus/FocusHeader.solid.tsx')).toMatch(
      /<h2 \{\.\.\.sx\(exerciseNameClass\(f\.ex\(\)\), x\.title\)\}>/,
    )
    for (const f of [
      './views/Workout.tsx',
      ...readdirSync(new URL('./views/workout/', import.meta.url)).map((n) => './views/workout/' + n),
    ])
      expect(read(f), f).not.toMatch(/textTransform: 'capitalize'/)
    expect(read('./coach.styles.ts')).toMatch(/ownName: \{ textTransform: 'none' \}/)
    expect(read('./views/coach-chat/RoutineBlock.solid.tsx')).toMatch(/typed\(e\(\)\.id\) && pcard\.ownName/)
  })
})
