/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The daily check-in in Solid: four optional 1-to-5 scales, a pip tapped twice clears, a rough day
// offers to go lighter (never picks it), and Start passes on the answers and the choice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import DailyCheckin from './DailyCheckin.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
const pip = (k: string, n: number) =>
  host.querySelectorAll<HTMLButtonElement>(`[aria-labelledby="dfc-${k}"] [role="radio"]`)[n - 1]
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)!

describe('DailyCheckin (Solid)', () => {
  it('starts without answers, and a pip tapped twice is cleared again', () => {
    const onDone = vi.fn()
    interact(() => root.render(() => <DailyCheckin lighter={['load']} onDone={onDone} onSkip={() => {}} />))
    expect(host.querySelectorAll('[role="radiogroup"]').length).toBe(4)
    expect(pip('sleep', 1).getAttribute('aria-label')).toBe('1, Barely slept')
    expect(button('Start without answering')).toBeTruthy()
    interact(() => pip('sleep', 4).click())
    expect(pip('sleep', 4).getAttribute('aria-checked')).toBe('true')
    expect(button('Start workout')).toBeTruthy()
    interact(() => pip('sleep', 4).click())
    expect(pip('sleep', 4).getAttribute('aria-checked')).toBe('false')
  })

  it('a rough day offers to go lighter, as planned until picked, and Start passes the choice', () => {
    const onDone = vi.fn()
    interact(() => root.render(() => <DailyCheckin lighter={['load', 'sets']} onDone={onDone} onSkip={() => {}} />))
    expect(host.querySelector('[aria-label="Take it easier today?"]')).toBeNull()
    interact(() => {
      pip('sleep', 1).click()
      pip('energy', 1).click()
      pip('sore', 5).click()
      pip('stress', 5).click()
    })
    expect(host.querySelector('[aria-label="Take it easier today?"]')).not.toBeNull()
    interact(() => button('10% lighter').click())
    interact(() => button('Start workout').click())
    expect(onDone).toHaveBeenCalledWith({ form: { sleep: 1, energy: 1, sore: 5, stress: 5 }, lighter: 'load' })
  })

  it('Skip for today skips', () => {
    const onSkip = vi.fn()
    interact(() => root.render(() => <DailyCheckin onDone={() => {}} onSkip={onSkip} />))
    interact(() => button('Skip for today').click())
    expect(onSkip).toHaveBeenCalledTimes(1)
  })
})
