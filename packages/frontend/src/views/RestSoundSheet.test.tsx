/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { RestSoundSheet } from './settings/RestSoundSheet.solid.tsx'
import { RestKindSheet } from './settings/RestKindSheet.solid.tsx'
import { useStore } from '../store/useStore.ts'
import { chime, unlock } from '../lib/sound.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

// The real module decides "supported" from navigator.audioSession, which each test sets up;
// unlock is spied on so the Sounds switch can be checked for its tap-time side effect.
vi.mock('../lib/sound.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/sound.ts')>()
  return { ...real, unlock: vi.fn(), chime: vi.fn() }
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  useStore.setState({
    user: null,
    S: {
      ...useStore.getInitialState().S,
      unit: 'kg',
      restSec: 90,
      restPauseSec: 15,
      sound: true,
      soundOnSilent: false,
      effort: 'none',
      gifSize: 'full',
      workouts: [],
      routines: [],
      exWeights: {},
    },
  })
  vi.mocked(unlock).mockClear()
  vi.mocked(chime).mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )

describe('rest sound sheets', () => {
  it('the sheet lists every sound, ticks the current one, and plays and stores each one tapped', () => {
    const close = vi.fn()
    const render = () => interact(() => root.render(() => <RestSoundSheet close={close} />))
    render()
    expect([...host.querySelectorAll<HTMLElement>('.lrow-t')].map((e) => e.textContent)).toEqual([
      'Chime (louder)',
      'Classic beeps',
      'Bell',
      'Beep-beep',
      'Whistle',
      'Soft',
      'Add a sound', // and a sound of your own (v1.4.5)
      // and one for each kind of rest (#165)
      'After a warm-up set',
      'Between working sets',
      'Between superset rounds',
      'Before the next exercise',
    ])
    expect(requiredTestValue(rowTitled('Chime (louder)')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()

    interact(() => {
      requiredTestValue(rowTitled('Bell')).click()
    })
    expect(useStore.getState().S).toMatchObject({ restSound: 'bell', classicChime: false })
    expect(chime).toHaveBeenLastCalledWith(true, 'bell')
    expect(unlock).toHaveBeenCalled()
    expect(requiredTestValue(rowTitled('Bell')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()
    expect(requiredTestValue(rowTitled('Chime (louder)')).querySelector<HTMLElement>('.lrow-k')).toBeNull()
    expect(close).not.toHaveBeenCalled()

    // Classic keeps the old switch in step, so an app from before #306 plays it too
    interact(() => {
      requiredTestValue(rowTitled('Classic beeps')).click()
    })
    expect(useStore.getState().S).toMatchObject({ restSound: 'classic', classicChime: true })
    expect(chime).toHaveBeenLastCalledWith(true, 'classic')
    interact(() => {
      requiredTestValue(rowTitled('Soft')).click()
    })
    expect(useStore.getState().S).toMatchObject({ restSound: 'soft', classicChime: false })

    interact(() => {
      requiredTestValue(
        [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done'),
      ).click()
    })
    expect(close).toHaveBeenCalled()
  })

  it('each kind of rest follows the rest until it gets a sound of its own (#165)', () => {
    const close = vi.fn()
    const render = () => interact(() => root.render(() => <RestKindSheet kind="exercise" close={close} />))
    render()
    expect(
      requiredTestValue(rowTitled('Same as the rest (Chime (louder))')).querySelector<HTMLElement>('.lrow-k'),
    ).toBeTruthy()
    interact(() => {
      requiredTestValue(rowTitled('Whistle')).click()
    })
    expect(useStore.getState().S.restSoundByKind).toEqual({ exercise: 'whistle' })
    expect(chime).toHaveBeenLastCalledWith(true, 'whistle')
    expect(requiredTestValue(rowTitled('Whistle')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()
    interact(() => {
      requiredTestValue(rowTitled('Same as the rest (Chime (louder))')).click()
    })
    expect('restSoundByKind' in useStore.getState().S).toBe(false)
  })
})
