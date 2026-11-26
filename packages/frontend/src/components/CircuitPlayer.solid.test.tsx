/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The circuit card and the full-screen player in Solid (A4): the card opens the player, Ready
// starts the clock, the running clock pauses and resumes, Escape closes it while it keeps running,
// and a saved workout lists its circuit's score.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { useCircuit } from '../store/useCircuit.ts'
import { cleanCircuit, PREP_SEC } from '../lib/circuit.ts'
import type { Workout } from '../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import CircuitPlayer from './CircuitPlayer.solid.tsx'
import CircuitCard from './CircuitCard.solid.tsx'
import CircuitResults from './CircuitResults.solid.tsx'

vi.mock('../lib/sound.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/sound.ts')>()),
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
}))

const cfg = cleanCircuit({ mode: 'intervals', program: 'runwalk', level: 1, n: 0 })
if (cfg?.mode !== 'intervals') throw new Error('Expected intervals fixture')

let host: HTMLDivElement
let root: TestRoot
const buttonNamed = (name: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
  )

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
  useCircuit.getState().reset()
  useUI.setState({ sheets: [], timer: null, work: null })
  const st: ProfileState = JSON.parse(JSON.stringify(DEF))
  st.sound = false
  st.spokenCues = false
  st.workouts = []
  st.routines = [
    {
      id: 'rw',
      name: 'Run/walk',
      ex: [{ id: '0685', sets: cfg.rounds, mode: 'time', sec: cfg.work, sg: 'g', sgCircuit: { ...cfg } }],
    },
  ]
  st.active = {
    id: 'w-rw',
    d: '2026-11-10',
    start: Date.now(),
    routineIds: ['rw'],
    routineId: 'rw',
    name: 'Run/walk',
    bw: null,
    cur: 0,
    entries: [
      {
        id: '0685',
        rid: 'rw',
        sg: 'g',
        target: { mode: 'time', sets: cfg.rounds, sec: cfg.work, sg: 'g', sgCircuit: { ...cfg } },
        sets: Array.from({ length: cfg.rounds }, () => ({ w: 0, sec: cfg.work, done: false })),
      },
    ],
  }
  useStore.setState({ S: st, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useCircuit.getState().reset()
  vi.useRealTimers()
})

describe('the circuit card and player (Solid)', () => {
  it('the card says what the circuit is and opens the player at Ready', () => {
    interact(() =>
      root.render(() => (
        <>
          <CircuitCard unit={[0]} />
          <CircuitPlayer />
        </>
      )),
    )
    const card = host.querySelector<HTMLElement>('[data-circuit-card]')
    expect(card).toBeTruthy()
    expect(card?.querySelector('.cc-s')?.textContent).toBe('Tap start, put the phone down, follow the beeps.')
    expect(host.querySelector('.cp-screen')).toBeNull()
    interact(() => buttonNamed('Start')?.click())
    const screen = host.querySelector<HTMLElement>('.cp-screen')
    expect(screen?.getAttribute('role')).toBe('dialog')
    expect(screen?.getAttribute('aria-label')).toBe('Circuit timer')
    expect(screen?.querySelector('.cp-ready-h')?.textContent).toBe('Ready when you are')
    expect(screen?.querySelectorAll('.cp-st')).toHaveLength(1)
  })

  it('starts the clock, pauses and resumes it, and the card follows', () => {
    interact(() =>
      root.render(() => (
        <>
          <CircuitCard unit={[0]} />
          <CircuitPlayer />
        </>
      )),
    )
    interact(() => useCircuit.getState().openAt(0))
    interact(() => buttonNamed('Start the clock')?.click())
    expect(host.querySelector('.cp-run.is-prep')).toBeTruthy()
    expect(host.querySelector('.cp-word')?.textContent).toBe('Get ready')
    expect(host.querySelector('.cp-time')?.textContent).toBe(`0:${String(PREP_SEC).padStart(2, '0')}`)
    interact(() => vi.advanceTimersByTime(3000))
    expect(host.querySelector('.cp-time')?.textContent).toBe(`0:${String(PREP_SEC - 3).padStart(2, '0')}`)
    interact(() => buttonNamed('Pause')?.click())
    expect(host.querySelector('.cp-word')?.textContent).toBe('Paused')
    expect(host.querySelector<HTMLButtonElement>('.cp-main')?.disabled).toBe(true)
    expect(host.querySelector('[data-circuit-card] .cc-s')?.textContent).toBe('Paused')
    interact(() => buttonNamed('Resume')?.click())
    expect(host.querySelector('.cp-word')?.textContent).toBe('Get ready')
    expect(host.querySelector('[data-circuit-card] button')?.textContent?.trim()).toBe('Open')
  })

  it('Escape closes the player and the clock keeps running', () => {
    interact(() => root.render(() => <CircuitPlayer />))
    interact(() => useCircuit.getState().openAt(0))
    interact(() => useCircuit.getState().start())
    expect(host.querySelector('.cp-screen')).toBeTruthy()
    interact(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(host.querySelector('.cp-screen')).toBeNull()
    expect(useCircuit.getState().run?.ended).toBeFalsy()
  })

  it('a saved workout lists its circuit with the score', () => {
    const w = {
      id: 'w1',
      start: 2_000_000,
      circuits: [{ sg: 'g', mode: 'amrap', name: 'Finisher', rounds: 3, roundTimes: [60, 62], ended: 'cap' }],
    } as unknown as Workout
    interact(() => root.render(() => <CircuitResults w={w} />))
    const box = host.querySelector('[data-circuit-results]')
    expect(box?.querySelector('.cr-h span')?.textContent).toMatch(/^Finisher · /)
    expect(box?.querySelector('.cr-s')?.textContent).toBe('Round 1 1:00  ·  Round 2 1:02')
  })
})
