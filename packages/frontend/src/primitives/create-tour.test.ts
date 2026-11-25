// @vitest-environment happy-dom
// createTour follows the tour's own little store (lib/tour.ts) as a signal, like useTour.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, createMemo, flush } from 'solid-js'
import { closeTour, openTour, startTour, tourBack } from '../lib/tour.ts'
import { createTour } from './create-tour.ts'

afterEach(() => {
  closeTour()
  localStorage.clear()
})

describe('createTour', () => {
  it('reads what is open, and follows it opening, changing and closing', () => {
    openTour({ kind: 'offer' })
    let kind!: () => string
    const dispose = createRoot((d) => {
      const tour = createTour()
      kind = createMemo(() => tour()?.kind ?? 'none')
      return d
    })
    flush()
    expect(kind()).toBe('offer')
    startTour(null, 'plan')
    flush()
    expect(kind()).toBe('run')
    expect(tourBack()).toBe(true)
    flush()
    expect(kind()).toBe('none')
    dispose()
  })

  it('catches a change made before it settled, and lets go when its owner does', () => {
    let tour!: ReturnType<typeof createTour>
    const dispose = createRoot((d) => {
      tour = createTour()
      openTour({ kind: 'resume', at: 'lib-search' })
      return d
    })
    flush()
    expect(tour()).toEqual({ kind: 'resume', at: 'lib-search' })
    dispose()
    closeTour()
    flush()
    expect(tour()).toEqual({ kind: 'resume', at: 'lib-search' }) // no longer listening
  })
})
