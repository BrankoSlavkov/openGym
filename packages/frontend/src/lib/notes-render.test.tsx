import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The note sheet is new JSX and nothing else mounts it, so a bad hook order, a missing import or
// a wrong store path would only surface on a real device. Render it through the real sheet stack
// and drive a save, so the wiring is checked and not just the shape of the module.
import { describe, expect, it, beforeEach, afterEach } from 'vite-plus/test'
import React from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI, type SheetEntry } from '../store/useUI.ts'
import { exerciseNoteSheet, setNoteSheet } from '../sheets.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const activeWith = (entry: { id: string; sets: import('./domain-types.ts').SetRow[]; note?: string; notePin?: boolean }) => ({ id: 'w1', d: '2026-08-25', start: 1, routineId: 'r1', name: 'Push', entries: [entry] })

// Roots have to be torn down between tests: the sheet subscribes to the store, so a root left
// mounted reacts to the next test's setState — outside interact(), which React rightly complains about.
const mounted: TestRoot[] = []

function renderSheet() {
  exerciseNoteSheet(0)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(sheet_close(sheet))))
  return host
}
function renderSetNoteSheet(entryIdx = 0, setIdx = 0) {
  setNoteSheet(entryIdx, setIdx)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(sheet_close(sheet))))
  return host
}
const sheet_close = (sheet: SheetEntry|undefined) => () => useUI.getState().closeSheet(requiredTestValue(sheet).id)

const type = (el: HTMLTextAreaElement|null, value: string) => {
  // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
  const setter = requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set
  requiredTestValue(setter).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}

describe('exercise note sheet', () => {
  beforeEach(() => {
    // React only treats interact() as real when told it is in a test environment, and vitest shares
    // a worker across files — so set it per test rather than once at module scope.
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({
      S: { ...s.S, exNotes: {}, active: activeWith({ id: 'bench', sets: [] as import('./domain-types.ts').SetRow[] }) },
    }))
    document.body.innerHTML = ''
  })

  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((r) => r.unmount())
    })
  })

  it('renders the session note, the pin and the standing note', () => {
    const host = renderSheet()
    const areas = host.querySelectorAll('textarea')
    expect(areas).toHaveLength(2)
    // The pin cannot be set on an empty note — it would pin nothing.
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('[role="switch"]')).disabled).toBe(true)
  })

  it('saves the session note with its pin and the standing note separately', () => {
    const host = renderSheet()
    const [today, always] = host.querySelectorAll('textarea')
    interact(() => {
      type(today, 'shoulder twinged')
      type(always, 'seat at 4')
    })
    interact(() => {
      requiredTestValue(host.querySelector<HTMLButtonElement>('[role="switch"]')).click()
    })
    const save = [...host.querySelectorAll('button')].find((b) => /save/i.test(b.textContent))
    interact(() => {
      requiredTestValue(save).click()
    })

    const S = useStore.getState().S
    expect(requiredTestValue(S.active).entries[0].note).toBe('shoulder twinged')
    expect(requiredTestValue(S.active).entries[0].notePin).toBe(true)
    // The standing note belongs to the exercise, not to today's entry.
    expect(S.exNotes.bench).toBe('seat at 4')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('clearing the session note drops the pin with it', () => {
    useStore.setState((s) => ({
      S: { ...s.S, active: activeWith({ id: 'bench', sets: [] as import('./domain-types.ts').SetRow[], note: 'old', notePin: true }) },
    }))
    const host = renderSheet()
    const [today] = host.querySelectorAll('textarea')
    interact(() => {
      type(today, '')
    })
    const save = [...host.querySelectorAll('button')].find((b) => /save/i.test(b.textContent))
    interact(() => {
      requiredTestValue(save).click()
    })
    const e = requiredTestValue(useStore.getState().S.active).entries[0]
    expect(e.note).toBeUndefined()
    expect(e.notePin).toBeUndefined()
  })

  it('saves and clears a note on one set', () => {
    useStore.setState((s) => ({
      S: { ...s.S, active: activeWith({ id: 'bench', sets: [{ w: 60, r: 5, done: false }] }) },
    }))

    let host = renderSetNoteSheet()
    interact(() => {
      type(host.querySelector('textarea'), 'Paused at the bottom')
    })
    interact(() => {
      ;requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent === 'Save')).click()
    })
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].note).toBe('Paused at the bottom')

    host = renderSetNoteSheet()
    interact(() => {
      type(host.querySelector('textarea'), '')
    })
    interact(() => {
      ;requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent === 'Save')).click()
    })
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].note).toBeUndefined()
  })
})
