/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Focus view: what the card says, and cardio, carries and an exercise's own unit.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import type { SetRow } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact } from '../test-mount.ts'
import {
  SQUAT,
  cleanUp,
  drawn,
  item,
  mount,
  named,
  openMenu,
  openSheet,
  q,
  rate,
  row,
  squat,
  tap,
  text,
  type Entry,
} from './focus/focus-dom.test-util.ts'
import { setAt } from './focus/focus-screen.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

beforeAll(() => loadSolidSheets())
afterEach(cleanUp)

const BIKE = '2138' // stationary bike: a level
const TREADMILL = '2259' // walking on treadmill: an incline
const run = (id: string, over: SetRow = {}): Entry => ({
  id,
  target: { mode: 'cardio', min: 20, speed: 8 },
  sets: [{ min: 20, speed: 8, done: false, ...over }],
})

describe('the card', () => {
  it('names the exercise as the app does', () => {
    mount([squat([row()])])
    expect($(drawn.host, 'h2').classList.contains('capitalize')).toBe(true)
    expect($(drawn.host, 'h2').textContent).toBe('barbell full squat')
  })

  it('omits a plan that repeats the prescription and keeps the plates in the badge row', () => {
    const plan = { sets: 1, reps: 5, weight: 95 }
    mount([squat([row(false, { w: 95 })], { target: plan, planned: plan })], { unit: 'lb' })
    expect($(drawn.host, '.focus-prescription').textContent).not.toContain('Plan:')
    expect($(drawn.host, '.focus-badge.plate').textContent).toContain('25 per side')
    tap(named('Increase load'))
    expect($(drawn.host, '.focus-badge.plate').textContent).toContain('25 + 5 per side')
    interact(() => useStore.getState().update((s) => void (s.modules = { plates: false })))
    expect(q('.focus-badge.plate')).toBeNull()
  })

  it('shows only a changed plan as a badge', () => {
    mount([
      squat([row(), row(), row(), row()], {
        target: { sets: 4, reps: 8, weight: 95 },
        planned: { sets: 3, reps: 5, weight: 95 },
      }),
    ])
    expect($(drawn.host, '.focus-badge.plan').textContent).toBe('Plan: 3 × 5')
    expect($(drawn.host, '.focus-prescription').textContent).toContain('8 Reps')
  })

  it('shows the notes, the last time and the rule, and follows a new workout', () => {
    const past = (d: string, note?: string) => ({
      id: d,
      d,
      start: Date.parse(d),
      end: Date.parse(d) + 1,
      name: 'Past',
      entries: [{ id: SQUAT, sets: [row(true)], ...(note ? { note, notePin: true } : {}) }],
    })
    const settings = vi.fn()
    mount(
      [
        squat([row()], {
          note: 'Today',
          target: { reps: 5, weight: 60, note: 'From the plan' },
          plan: { policy: 'linear', kind: 'up', weight: 62.5, why: ['Up'] },
        }),
      ],
      { workouts: [past('2026-11-02', 'Belt on')] },
      { onProgressionSettings: settings },
    )
    expect(text()).toContain('From the plan')
    expect(text()).toContain('Belt on')
    expect(text()).toContain('Today')
    expect(text()).toContain('Last time · 2 Nov')
    tap([...drawn.host.querySelectorAll('button')].find((b) => b.querySelector('[data-icon="lightbulb"]')))
    expect(settings).toHaveBeenCalledTimes(1)
    interact(() => useStore.getState().update((s) => void s.workouts.push(past('2026-11-09', 'Wide stance'))))
    expect(text()).toContain('Last time · 9 Nov')
    expect(text()).toContain('Wide stance')
    expect(text()).not.toContain('Belt on')
  })

  // beta 11-08: the band chips were on the set list only.
  it('picks the bands of the set on screen, but not of a locked one', () => {
    mount([squat([row(), row()])], {
      bands: [{ id: 'b-red', name: 'Red', color: '#eb5757', level: 'Heavy' }],
      bandEx: { [SQUAT]: true },
    })
    const chip = () => q('.focus-bands .chip.band')
    expect(chip()?.textContent).toBe('RedHeavy')
    expect(q('.focus-bands')?.getAttribute('aria-label')).toBe('Bands for set 1')
    tap(chip())
    expect(setAt().bands).toEqual(['b-red'])
    expect(chip()?.getAttribute('aria-pressed')).toBe('true')
    tap(named('Next set'))
    expect(q('.focus-bands')?.getAttribute('aria-label')).toBe('Bands for set 2')
    tap(chip())
    expect(setAt(1).bands).toBeUndefined()
  })

  it('shows the tempo, which opens the guide', () => {
    mount([squat([row()], { target: { reps: 5, weight: 60, tempo: '3-1-1-0' } })])
    tap(named('Tempo 3-1-1-0, start the guide'))
    expect(openSheet().textContent).toContain('3-1-1-0')
  })
})

describe('cardio, holds and carries', () => {
  const speed = () => {
    const field = named('Increase speed')?.closest('.stp-w')
    if (!field) throw new Error('no speed')
    return { label: $(field, '.stp-l').textContent, input: $<HTMLInputElement>(field, 'input') }
  }

  it('steps duration and speed, with no reps', () => {
    mount([run(BIKE)])
    expect(text()).toContain('Duration (min)')
    expect(speed().label).toBe('Speed (km/h)')
    expect(named('Increase reps')).toBeNull()
    expect(named('Increase load')).toBeNull()
    tap(named('Increase duration'))
    tap(named('Increase speed'))
    expect(setAt()).toMatchObject({ min: 21, speed: 8.5 })
  })

  it('reads, steps and takes typing in mph for a profile in pounds, and stores km/h', () => {
    mount([run(BIKE)], { unit: 'lb' })
    expect(speed().label).toBe('Speed (mph)')
    expect(speed().input.value).toBe('4.97') // 8 km/h
    tap(named('Increase speed'))
    expect(setAt().speed).toBe(8.8)
    interact(() => typeInto(speed().input, '6'))
    expect(setAt().speed).toBe(9.66)
  })

  it('follows a chosen speed unit over the weight unit, while on screen', () => {
    mount([run(BIKE)], { unit: 'kg', speedUnit: 'mph' })
    expect(speed().label).toBe('Speed (mph)')
    interact(() => useStore.getState().update((s) => void (s.speedUnit = 'kmh')))
    expect(speed().label).toBe('Speed (km/h)')
    expect(speed().input.value).toBe('8')
  })

  it('has the incline of a treadmill and the level of a bike', () => {
    mount([run(TREADMILL, { incline: 4 }), run(BIKE)])
    tap(named('Increase incline'))
    expect(setAt().incline).toBe(4.5)
    expect(named('Increase level')).toBeNull()
    interact(() => useStore.getState().update((s) => void (s.active && (s.active.cur = 1))))
    expect(named('Increase incline')).toBeNull()
    tap(named('Increase level'))
    expect(setAt(0, 1).level).toBe(1)
  })

  it("rates cardio in RPE from the set's menu and from the chip, also once it is done", () => {
    mount([run(BIKE)])
    const menu = openMenu('Set menu')
    expect(item(menu, 'How hard it felt')?.querySelector('.ss')?.textContent).toBe('Not rated yet')
    expect(item(menu, 'Taken to failure')).toBeUndefined()
    tap(item(menu, 'How hard it felt'))
    rate('7.5')
    expect(setAt().rpe).toBe(7.5)
    tap(named('Complete set'))
    const chip = $<HTMLButtonElement>(drawn.host, '.focus-cardio-eff .cardio-eff')
    expect(chip.textContent).toBe('RPE 7.5')
    expect(chip.disabled).toBe(false)
    tap(chip)
    rate('8')
    expect(setAt().rpe).toBe(8)
  })

  it('steps metres for a carry', () => {
    mount([squat([{ w: 40, m: 20, done: false }], { target: { mode: 'distance', m: 20 } })])
    expect(named('Increase reps')).toBeNull()
    tap(named('Increase metres'))
    expect(setAt().m).toBe(25)
  })

  it('loads an exercise in its own unit and stores the profile one (#657)', () => {
    mount([squat([row(false, { w: 20.4117 })])], { exUnit: { [SQUAT]: { unit: 'lb', _ts: 1 } } })
    expect(text()).toContain('Load (lb)')
    const load = $<HTMLInputElement>(drawn.host, 'input[aria-label="load"]')
    expect(load.value).toBe('45')
    tap(named('Increase load'))
    expect(load.value).toBe('55')
    expect(setAt().w).toBeCloseTo(24.948, 2)
  })
})
