import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { describe, expect, it } from 'vite-plus/test'
import { DEF, restoredStateFor } from '../store/useStore.ts'
import { mergeStates } from './sync-merge.ts'
import { exportBackupZip, readBackupFile } from './backup-media.ts'
import { createMediaStore, memoryBackend } from './media-store.ts'
import { sha256Hex } from './sha256.ts'
import { png } from './media-samples.test-util.ts'
import { parsePlan, buildPlanBundle } from './plan-share.ts'

/* DATA SAFETY for the v1.4.2 small fixes ("don't fry our DB"). The new data is optional only:
   warmupRestOff and sideRestSec on a routine entry (rest for warm-ups and between sides), subs on
   a routine entry (planned backups) and S.dayPhotos (photos filed under a day). Nothing existing is
   renamed, removed or rewritten. A profile from before them goes through loading, sync merging and
   backups unchanged and gains none of them; one that has them keeps them through all of it. */
const H = (n: number) => String(n).repeat(64).slice(0, 64)
const photo = (h: string) => ({ kind: 'image' as const, hash: h, mime: 'image/webp' as const, size: 1000, width: 800, height: 600, at: 1 })
const OLD = (): import('./domain-types.ts').AppState => ({
  ...structuredClone(DEF),
  _ts: 1760000000000,
  unit: 'kg' as const,
  body: 'female',
  customEx: [
    { id: 'cu1', n: 'grip trainer', bp: 'lower arms', eq: 'custom', custom: true, media: photo(H(9)), _ts: 5 },
  ],
  routines: [
    {
      id: 'r1',
      name: 'Upper',
      _ts: 7,
      ex: [
        { id: '0025', sets: 3, reps: 8, weight: 60, restSec: 150, warmupSets: 2, warmupRestSec: 45 },
        { id: '0098', sets: 3, reps: 10, weight: 20, side: true, sg: 'sg1' },
        { id: 'cu1', sets: 2, reps: 20, sg: 'sg1', note: 'slow' },
      ],
    },
  ],
  week: { 1: ['r1'] },
  workouts: [
    {
      id: 'w1',
      d: '2026-10-01',
      start: 1,
      end: 2,
      name: 'Upper',
      routineId: 'r1',
      _ts: 8,
      entries: [
        {
          id: '0025',
          sets: [
            { w: 40, r: 8, done: true, phase: 'warmup' as const, warmup: true },
            { w: 60, r: 8, done: true },
          ],
        },
        {
          id: '0098',
          sets: [
            { w: 20, r: 10, done: true, sides: { L: { w: 20, r: 5, done: true }, R: { w: 20, r: 5, done: true } } },
          ],
        },
      ],
      media: [photo(H(1))],
    },
  ],
  bodyweight: [{ d: '2026-10-01', w: 63.4, t: 9 }],
  dayNotes: { '2026-10-02': { tag: 'sick', _ts: 10 } },
  exWeights: { '0025': 60 as unknown as import('./domain-types.ts').ExerciseWeight },
})
const NEW = () => {
  const S = OLD()
  requiredTestValue(S.routines)[0].ex[0] = { ...requiredTestValue(S.routines)[0].ex[0], warmupRestOff: true, subs: ['0047', '0289'] }
  requiredTestValue(S.routines)[0].ex[1] = { ...requiredTestValue(S.routines)[0].ex[1], sideRestSec: 20 }
  S.dayPhotos = { [H(2)]: { d: '2026-10-03', m: photo(H(2)), _ts: 11 } }
  return S
}
const NEW_KEYS = /"(dayPhotos|subs|warmupRestOff|sideRestSec)"/

describe('a profile from before the new fields', () => {
  it('loads as it was, and gains none of them', () => {
    const old = OLD()
    const loaded = restoredStateFor({}, structuredClone(old))
    for (const k of Object.keys(old)) expect(requiredTestValue(loaded)[k], k).toEqual(old[k])
    expect(JSON.stringify(loaded)).not.toMatch(NEW_KEYS)
  })
  it('merges with itself and with a copy of itself unchanged', () => {
    const a = OLD(),
      b = OLD()
    const m = mergeStates(a, b)
    for (const k of ['customEx', 'routines', 'week', 'workouts', 'bodyweight', 'dayNotes', 'exWeights'])
      expect(m[k], k).toEqual(a[k])
    expect(JSON.stringify(m)).not.toMatch(NEW_KEYS)
    expect(a).toEqual(OLD()) // the inputs are never written to
  })
  it('goes through a backup with photos and comes back the same', async () => {
    const media = createMediaStore(memoryBackend())
    const old = OLD()
    for (const ref of [requiredTestValue(old.customEx)[0].media, requiredTestValue(requiredTestValue(old.workouts)[0].media)[0]]) {
      const bytes = png(requiredTestValue(ref).hash.charCodeAt(0), 1)
      requiredTestValue(ref).hash = await sha256Hex(bytes)
      requiredTestValue(ref).mime = 'image/png'
      requiredTestValue(ref).size = bytes.length
      await media.put(requiredTestValue(ref).hash, new Blob([bytes]), { mime: 'image/png' })
    }
    const out = await exportBackupZip(old, { media })
    const read = await readBackupFile(new File([out.blob], 'b.zip'))
    expect(read.state).toEqual(JSON.parse(JSON.stringify(old)))
  })
  it('a plan file of its routines carries nothing new', () => {
    const plan = parsePlan(JSON.stringify(buildPlanBundle(OLD(), 'Plan')))
    expect(JSON.stringify(plan)).not.toMatch(NEW_KEYS)
  })
})

describe('a profile with them', () => {
  it('loads with them', () => {
    const loaded = restoredStateFor({}, NEW())
    expect(requiredTestValue(loaded).routines).toEqual(NEW().routines)
    expect(requiredTestValue(loaded).dayPhotos).toEqual(NEW().dayPhotos)
  })
  it('keeps them through a merge with a copy from before them, either way round', () => {
    const fresh = NEW(),
      old = OLD()
    for (const m of [mergeStates(fresh, old), mergeStates(old, fresh)]) {
      expect(m.dayPhotos).toEqual(fresh.dayPhotos)
      // the same routine, the copy with the fields edited last
      requiredTestValue(fresh.routines)[0]._ts = 99
    }
    const m = mergeStates({ ...NEW(), routines: [{ ...requiredTestValue(NEW().routines)[0], _ts: 99 }] }, OLD())
    expect(requiredTestValue(m.routines)[0].ex[0]).toMatchObject({ warmupRestOff: true, subs: ['0047', '0289'] })
    expect(requiredTestValue(m.routines)[0].ex[1].sideRestSec).toBe(20)
  })
  it('keeps them through a backup', async () => {
    const S = NEW()
    S.customEx = []
    requiredTestValue(S.workouts)[0].media = []
    const out = await exportBackupZip(S, { media: createMediaStore(memoryBackend()) })
    const read = await readBackupFile(new File([out.blob], 'b.zip'))
    expect(read.state.dayPhotos).toEqual(S.dayPhotos)
    expect(read.state.routines).toEqual(S.routines)
    const json = JSON.parse(JSON.stringify(S, null, 2))
    expect(json.dayPhotos).toEqual(S.dayPhotos)
  })
})
