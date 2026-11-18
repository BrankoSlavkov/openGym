// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// An exercise named in words, matched to the catalogue (lib/exercise-match.ts): the MCP's
// log_workout resolves names this way and reads a new exercise's body part off its name.
// The body-part order cases were reported on Discord by rubik_97.
import { describe, expect, it } from 'vitest'
import { exerciseCandidates, bpFromName, stableId } from './exercise-match.ts'
import { EXIDX } from './exercises.ts'

const bp = (name) => bpFromName(name.toLowerCase())

describe('body part from an exercise name', () => {
  it('reads a grip as a modifier, not as the movement', () => {
    expect(bp('Chest Supported T Row Neutral Grip')).toBe('back')
    expect(bp('Wide Grip Lat Pulldown')).toBe('back')
    expect(bp('Close Grip Bench Press')).toBe('chest')
  })

  it('files wrist and reverse curls under the forearms, not the upper arms', () => {
    expect(bp('Wrist Curl')).toBe('lower arms')
    expect(bp('Barbell Reverse Curl')).toBe('lower arms')
    expect(bp('Hammer Curl')).toBe('upper arms')
  })

  it('keeps leg curls and the hamstring deadlifts on the legs', () => {
    expect(bp('Lying Leg Curl')).toBe('upper legs')
    expect(bp('Romanian Deadlift')).toBe('upper legs')
    expect(bp('Stiff Leg Deadlift')).toBe('upper legs')
    expect(bp('RDL')).toBe('upper legs')
    expect(bp('Deadlift')).toBe('back')
  })

  // The rules are written with spaces, but people hyphenate these names as often as not (QA C28).
  // The matcher already treats "chest-supported row" and "chest supported row" as one exercise;
  // the body-part fallback has to agree with it, or the two spellings land on different maps.
  it('reads the hyphenated, underscored and slashed spellings like the spaced ones', () => {
    expect(bp('Stiff-Legged Deadlift')).toBe('upper legs')
    expect(bp('Straight-Leg Deadlift')).toBe('upper legs')
    expect(bp('Stiff_Leg Deadlift')).toBe('upper legs')
    expect(bp('Chest-Supported Row')).toBe('back')
    expect(bp('Chest-Supported T-Bar Row')).toBe('back')
    expect(bp('Chest/Supported Row')).toBe('back')
    expect(bp('Sit-Up')).toBe('waist')
  })

  it('still reads a bare grip exercise as forearms, and the rest as before', () => {
    expect(bp('Grip Trainer')).toBe('lower arms')
    expect(bp('Back Squat')).toBe('back') // unchanged: "back" is matched before "squat"
    expect(bp('Standing Calf Raise')).toBe('lower legs')
    expect(bp('Something Unheard Of')).toBe(null)
  })
})

describe('exerciseCandidates: what a name could mean, for a caller that must not guess', () => {
  it('a curated alias or a unique exact name is the answer', () => {
    expect(exerciseCandidates('dumbbell curl')).toEqual({ id: '0294', candidates: [], kind: 'alias' })
    expect(exerciseCandidates('Bench Press (Barbell)')).toEqual({ id: '0025', candidates: [], kind: 'alias' })
  })
  it('an exact name the catalogue spells twice is every entry, not the first', () => {
    expect(exerciseCandidates('lever chest press')).toEqual({ id: null, candidates: ['0576', '0577'], kind: 'exact' })
  })
  it('several equally near entries are candidates, the closest first', () => {
    const r = exerciseCandidates('good morning')
    expect(r).toMatchObject({ id: null, kind: 'near' })
    expect(r.candidates.length).toBeGreaterThan(1)
    expect(r.candidates.every((id) => EXIDX[id].n.includes('good morning'))).toBe(true)
  })
  it('nothing near: the entries sharing the most words, at most the limit; nothing at all for no words', () => {
    const r = exerciseCandidates('zercher frobnicate curl', 3)
    expect(r).toMatchObject({ id: null, kind: 'none' })
    expect(r.candidates.length).toBeLessThanOrEqual(3)
    expect(exerciseCandidates('  ')).toMatchObject({ id: null, candidates: [] })
  })
})

describe('stableId', () => {
  it('is the same for the same text and differs for another', () => {
    expect(stableId('mw', 'abc')).toBe(stableId('mw', 'abc'))
    expect(stableId('mw', 'abc')).not.toBe(stableId('mw', 'abd'))
    expect(stableId('mc', 'x').startsWith('mc')).toBe(true)
  })
})
