import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { todayISO } from './lib/format.ts'
import { calendarSheet } from './sheets.tsx'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}

describe('Calendar canonical workout days', () => {
  let original: ProfileState

  beforeEach(() => {
    original = useStore.getState().S
    useUI.setState({ sheets: [] })
    document.body.innerHTML = ''
  })

  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    useStore.setState({ S: original })
  })

  it('keeps multiple legacy sessions on the heatmap fallback day clickable in Calendar', () => {
    const day = todayISO()
    const start = new Date(day + 'T09:00:00').getTime()
    useStore.setState({
      S: {
        ...original,
        workouts: [
          { id: 'legacy-a', d: '', start, end: start + 15 * 60000, name: 'Legacy A', vol: 100, entries: [] },
          {
            id: 'legacy-b',
            d: 'not-a-day',
            start: start + 30 * 60000,
            end: start + 45 * 60000,
            name: 'Legacy B',
            vol: 200,
            entries: [],
          },
        ],
      },
    })

    calendarSheet(day)
    const host = renderTop()
    expect(host.textContent).toContain('2 workouts')
    const trainedDay = host.querySelector<HTMLElement>('button.cal-d.has')
    expect(trainedDay).toBeTruthy()

    void interact(() => requiredTestValue(trainedDay).click())
    const sessions = renderTop()
    expect(sessions.textContent).toContain('Legacy A')
    expect(sessions.textContent).toContain('Legacy B')
  })
})
