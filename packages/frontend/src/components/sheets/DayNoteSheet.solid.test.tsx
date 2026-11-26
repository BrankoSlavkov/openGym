/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #261: the note sheet saves a quick pick and a line of text (or takes it away), stamped so the
// change syncs. (Was the "note sheet" part of sheets.day-note.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { withDayNote, dayNoteOf } from '../../lib/day-notes.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { dayNoteSheet } from './DayNoteSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const S = () => useStore.getState().S
const mounted: TestRoot[] = []

function install(extra: Partial<ProfileState> = {}) {
  const st: ProfileState = JSON.parse(JSON.stringify(DEF))
  Object.assign(st, { routines: [], workouts: [], active: null, dayNotes: {} }, extra)
  useStore.setState({ S: st, user: null })
}
const open = () => {
  dayNoteSheet('2026-09-14')
  return mountTopSheet(mounted)
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  document.body.innerHTML = ''
  install()
})
afterEach(() => unmountAll(mounted))

describe('the note sheet', () => {
  it('saves a quick pick with a line of text, stamped, and excuses the day', () => {
    const host = open()
    expect(host.querySelector('h3')!.textContent).toContain('14')
    interact(() => buttonIn(host, 'Travelling')!.click())
    expect(buttonIn(host, 'Travelling')!.getAttribute('aria-pressed')).toBe('true')
    interact(() => typeInto(host.querySelector('textarea'), '  Lisbon, back Thursday '))
    interact(() => buttonIn(host, 'Save')!.click())
    expect(dayNoteOf(S(), '2026-09-14')).toEqual({ tag: 'travel', text: 'Lisbon, back Thursday' })
    expect(S().dayNotes['2026-09-14']._ts).toBeGreaterThan(0)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Noted. See you next session!')
  })

  it('a second tap on a pick takes it off again; text alone is a note', () => {
    const host = open()
    interact(() => buttonIn(host, 'Sick')!.click())
    interact(() => buttonIn(host, 'Sick')!.click())
    expect(buttonIn(host, 'Sick')!.getAttribute('aria-pressed')).toBe('false')
    interact(() => typeInto(host.querySelector('textarea'), 'Wedding'))
    interact(() => buttonIn(host, 'Save')!.click())
    expect(dayNoteOf(S(), '2026-09-14')).toEqual({ tag: null, text: 'Wedding' })
  })

  it('saving nothing on a day without a note writes nothing', () => {
    const host = open()
    expect(buttonIn(host, 'Remove note')).toBeUndefined()
    interact(() => buttonIn(host, 'Save')!.click())
    expect(S().dayNotes).toEqual({})
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('opens on the note that is there, and Remove takes it away as a stamped clear, so the removal syncs', () => {
    install({ dayNotes: withDayNote({}, '2026-09-14', { tag: 'injured', text: 'Knee' }, 5) })
    const host = open()
    expect(host.querySelector('textarea')!.value).toBe('Knee')
    expect(buttonIn(host, 'Injured')!.getAttribute('aria-pressed')).toBe('true')
    interact(() => buttonIn(host, 'Remove note')!.click())
    expect(dayNoteOf(S(), '2026-09-14')).toBeNull()
    expect(S().dayNotes['2026-09-14']._ts).toBeGreaterThan(5)
    expect(useUI.getState().toastMsg).toBe('Note removed')
  })
})
