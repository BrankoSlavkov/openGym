import { requiredTestValue } from '../test-required.ts'
import type { AppState, SetRow, ActiveEntry, EntryTarget } from './domain-types.ts'
import { afterEach, describe, expect, test, vi } from 'vite-plus/test'

vi.mock('./speech.ts', () => ({
  speak: vi.fn(() => Promise.resolve(true)),
  voiceOpts: (S: { speechRate: string }) => ({ rate: S?.speechRate === 'fast' ? 1.25 : 1, pitch: 1, voice: '' }),
}))
const { speak } = await import('./speech.ts')
const { nextSetAfter, setCueText, restStartText, cues, bindCueState, cuesOn, sampleCue } =
  await import('./spoken-cues.ts')

const BENCH = '0025',
  SQUAT = '0043'
const set = (w: number, r: number, done = false, extra: Partial<SetRow> = {}): SetRow => ({ w, r, done, ...extra })
const entry = (id: string, sets: SetRow[], target: EntryTarget = { mode: 'reps' as const }, extra: Partial<ActiveEntry> = {}): ActiveEntry & { sets: SetRow[] } => ({ id, target, sets, ...extra })
const S = (entries: ActiveEntry[], extra: Partial<AppState> = {}): AppState => ({ unit: 'kg' as const, spokenCues: true, active: { cur: 0, entries }, ...extra })

afterEach(() => {
  vi.mocked(speak).mockClear()
  bindCueState(null)
})

describe('what comes next after a rest', () => {
  test('the same exercise, then the next one down the list', () => {
    const a = { entries: [entry(BENCH, [set(80, 8, true), set(80, 8)]), entry(SQUAT, [set(100, 5)])] }
    expect(nextSetAfter(a, 0)).toEqual({ idx: 0, i: 1 })
    a.entries[0].sets[1].done = true
    expect(nextSetAfter(a, 0)).toEqual({ idx: 1, i: 0 })
  })
  test('round and round a superset', () => {
    const a = {
      entries: [
        entry(BENCH, [set(80, 8, true), set(80, 8)], undefined, { sg: 'g' }),
        entry(SQUAT, [set(100, 5), set(100, 5)], undefined, { sg: 'g' }),
      ],
    }
    expect(nextSetAfter(a, 0)).toEqual({ idx: 1, i: 0 })
    a.entries[1].sets[0].done = true
    expect(nextSetAfter(a, 1)).toEqual({ idx: 0, i: 1 })
  })
  test('nothing left, nothing next', () => {
    expect(nextSetAfter({ entries: [entry(BENCH, [set(80, 8, true)])] }, 0)).toBe(null)
  })
})

describe('the line for a set', () => {
  test('set number, weight and reps', () => {
    const e = entry(BENCH, [set(40, 5, true, { phase: 'warmup' as const }), set(80, 8, true), set(82.5, 8)])
    expect(setCueText(S([e]), e, 2)).toBe('Set 2, 82.5 kilos, 8 reps')
    expect(setCueText(S([e]), e, 0)).toBe('Warm-up, 40 kilos, 5 reps')
    expect(setCueText(S([e], { unit: 'lb' as const }), e, 1)).toBe('Set 1, 80 pounds, 8 reps')
  })
  test('bodyweight, holds, per side and cardio', () => {
    const pull = entry('pullup', [set(0, 1)])
    expect(setCueText(S([pull]), pull, 0)).toBe('Set 1, 1 rep')
    const plank = entry('plank', [{ sec: 45, done: false }], { mode: 'time' as const, sec: 45 })
    expect(setCueText(S([plank]), plank, 0)).toBe('Set 1, 45 seconds')
    const lunge = entry('lunge', [{ w: 20, r: 16, done: false, sides: { L: { w: 20, r: 8 }, R: { w: 20, r: 8 } } }])
    expect(setCueText(S([lunge]), lunge, 0)).toBe('Set 1, 20 kilos, 8 reps per side')
    const run = entry('run', [{ min: 20, speed: 10, done: false }], { mode: 'cardio' as const })
    expect(setCueText(S([run]), run, 0)).toBe('Set 1, 20 minutes')
  })
  test('another exercise is named first', () => {
    const st = S([entry(BENCH, [set(80, 8, true)]), entry(SQUAT, [set(100, 5)])])
    expect(restStartText(st, 0)).toMatch(/^.+\. Set 1, 100 kilos, 5 reps$/)
  })
  test('the Settings sample', () => {
    expect(sampleCue('kg')).toBe('Set 3, 80 kilos, 8 reps')
  })
})

describe('the moments', () => {
  const st = S([entry(BENCH, [set(80, 8, true), set(80, 8)])])
  test('off, or no workout running, says nothing', () => {
    bindCueState(() => ({ ...st, spokenCues: false }))
    cues.restStarted(0)
    cues.restOver()
    cues.count(3)
    bindCueState(() => ({ ...st, active: null }))
    cues.restOver()
    expect(speak).not.toHaveBeenCalled()
    expect(cuesOn({ spokenCues: true, active: { entries: [] } })).toBe(true)
  })
  test('a rest: the next set, 10 seconds on a long rest only, then over', () => {
    bindCueState(() => st)
    cues.restStarted(0)
    cues.restLeft(11, 90)
    cues.restLeft(10, 90)
    cues.restLeft(10, 15)
    cues.restOver()
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['Set 2, 80 kilos, 8 reps', '10 seconds', 'Rest is over'])
  })
  test('holds count 3, 2, 1 and go, each cutting off the one before', () => {
    bindCueState(() => ({ ...st, speechRate: 'fast' }))
    cues.count(4)
    cues.count(3)
    cues.count(2)
    cues.count(1)
    cues.go()
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['3', '2', '1', 'Go!'])
    expect(vi.mocked(speak).mock.calls.every(([, options]) => options?.queue === false && options.rate === 1.25)).toBe(true)
  })
})

const { _setClipPlayer, _resetCueQueue, isLastSet, speechMs } = await import('./spoken-cues.ts')
const { _resetPicks } = await import('./voice-styles.ts')
describe('styles, the last set, records and clips (v1.4.5 Voice)', () => {
  afterEach(() => {
    _resetCueQueue()
    _resetPicks()
    vi.useRealTimers()
  })
  const two = () => S([entry(BENCH, [set(80, 8, true), set(80, 8), set(80, 8)])])

  test('the last work set of an exercise', () => {
    const a = { entries: [entry(BENCH, [set(40, 5, false, { phase: 'warmup' as const }), set(80, 8, true), set(80, 8)])] }
    expect(isLastSet(a, { idx: 0, i: 2 })).toBe(true)
    expect(isLastSet(a, { idx: 0, i: 0 })).toBe(false)
    a.entries[0].sets[1].done = false
    expect(isLastSet(a, { idx: 0, i: 1 })).toBe(false)
  })
  test('a style adds its line after the next set, and its own line for the last set', () => {
    const st = { ...two(), cueStyle: 'hype' as const }
    bindCueState(() => st)
    cues.restStarted(0)
    const said = vi.mocked(speak).mock.calls.map((c) => c[0])
    expect(said[0]).toBe('Set 2, 80 kilos, 8 reps')
    expect(['LET’S GO! YOU’RE ON FIRE!', 'WHAT A SET! CATCH YOUR BREATH, CHAMP!']).toContain(said[1])
    vi.mocked(speak).mockClear()
    requiredTestValue(requiredTestValue(st.active).entries[0].sets)[1].done = true
    cues.restStarted(0)
    expect(['LAST SET! EMPTY THE TANK!', 'FINAL SET! THIS IS YOUR MOMENT!']).toContain(vi.mocked(speak).mock.calls[1][0])
  })
  test('spoken cues still run with the end-of-rest sound off', () => {
    bindCueState(() => ({ ...two(), sound: false }))
    cues.restOver()
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['Rest is over'])
  })
  test('just the facts says what it always said, and nothing on a record', () => {
    bindCueState(() => two())
    cues.record()
    cues.restOver()
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['Rest is over'])
  })
  test('own lines, and a record in a style', () => {
    bindCueState(() => ({
      ...two(),
      cueStyle: 'own',
      cueLines: { record: ['Who even are you?'], restOver: ['  Up!  '] },
    }))
    cues.record()
    cues.restOver()
    cues.restLeft(10, 60)
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['Who even are you?', 'Up!'])
  })
  test('a clip plays instead of the line, and a line after it waits for it to end', async () => {
    vi.useFakeTimers()
    const played: Array<string> = []
    _setClipPlayer(async (clip) => {
      played.push(clip.id)
      return true
    })
    const m = { kind: 'audio' as const, hash: 'a'.repeat(64), mime: 'audio/wav' as const, size: 100, width: 1, height: 1, dur: 2, at: 1 }
    bindCueState(() => ({ ...two(), cueStyle: 'drill' as const, sounds: [{ id: 'c1', name: 'Mate', m, voice: 'restOver' }] }))
    cues.restOver()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toEqual(['c1'])
    expect(speak).not.toHaveBeenCalled()
    cues.restLeft(10, 60)
    expect(speak).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2200)
    expect(speak).toHaveBeenCalledTimes(1)
  })
  test('a clip whose file is not here: the line instead', async () => {
    _setClipPlayer(async () => false)
    const m = { kind: 'audio' as const, hash: 'b'.repeat(64), mime: 'audio/wav' as const, size: 100, width: 1, height: 1, dur: 1, at: 1 }
    bindCueState(() => ({ ...two(), sounds: [{ id: 'c2', name: 'x', m, voice: 'restOver' }] }))
    cues.restOver()
    await new Promise((r) => setTimeout(r, 5))
    expect(vi.mocked(speak).mock.calls.map((c) => c[0])).toEqual(['Rest is over'])
  })
  test('a clip waits for the line before it', async () => {
    vi.useFakeTimers()
    const played: Array<string> = []
    _setClipPlayer(async (clip) => {
      played.push(clip.id)
      return true
    })
    const m = { kind: 'audio' as const, hash: 'c'.repeat(64), mime: 'audio/wav' as const, size: 100, width: 1, height: 1, dur: 1, at: 1 }
    bindCueState(() => ({ ...two(), sounds: [{ id: 'c3', name: 'x', m, voice: 'restStart' }] }))
    cues.restStarted(0)
    expect(speak).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10)
    expect(played).toEqual([])
    await vi.advanceTimersByTimeAsync(speechMs('Set 2, 80 kilos, 8 reps'))
    expect(played).toEqual(['c3'])
  })
})
