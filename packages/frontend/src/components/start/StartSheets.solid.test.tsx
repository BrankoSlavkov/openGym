/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #930: Start can pick which workout, today's first; #976: a planned session can open on a preview
// with Start at its foot. Neither starts anything on its own. #985: the exercises a last session did
// not get to are offered once. (Was components/StartSheets.test.tsx; migration-plan.md, B8.)
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { loadSolidSheets } from '../sheets/solid-sheets-lazy.ts'
import { mountTopSheet, unmountAll } from '../sheets/top-sheet.test-util.ts'

const started = vi.hoisted(() => [] as unknown[])
vi.mock('./start-flow.ts', () => ({
  startFlow: (ids: readonly string[], opts?: { lead?: { ex: { id: string }[] } | null }) =>
    started.push(opts?.lead ? { ids, lead: opts.lead.ex.map((x) => x.id) } : ids),
}))
import { startPickerSheet, startOrPreview, previewSheet } from './start-sheets.ts'

const mounted: TestRoot[] = []
let host: HTMLDivElement
const wd = new Date(todayISO() + 'T12:00:00').getDay()
beforeAll(async () => {
  await loadSolidSheets()
})
beforeEach(() => {
  started.length = 0
  const S = structuredClone(DEF)
  S.routines = [
    { id: 'push', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8, weight: 60 }] },
    { id: 'pull', name: 'Pull', ex: [{ id: '0027', sets: 3, reps: 10 }] },
    { id: 'mob', name: 'Morning mobility', ex: [{ id: '1162', sets: 2, reps: 12 }] },
  ]
  S.week = { [wd]: ['push'], [(wd + 1) % 7]: ['pull'] }
  S.weighIn = false
  useStore.setState({ S, user: { id: '1', name: 'x' } })
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

const renderTop = () => {
  unmountAll(mounted)
  host = mountTopSheet(mounted)
}
const rowTitles = (sel: string) => [...host.querySelectorAll<HTMLElement>(sel + ' .lrow-t')].map((e) => e.textContent)
const click = (text: string) =>
  interact(() =>
    [...host.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === text || b.querySelector<HTMLElement>('.lrow-t')?.textContent === text)!
      .click(),
  )
// A menu row by its label, and the menu's labels.
const menuRow = (label: string) =>
  [...host.querySelectorAll<HTMLElement>('.menu-item')].find((el) => el.querySelector('.tt')?.textContent === label)
const menuLabels = () => [...host.querySelectorAll<HTMLElement>('.menu-item .tt')].map((el) => el.textContent)

describe('the start picker (#930)', () => {
  it('has today first, then every other routine (unscheduled ones too), then freestyle', () => {
    startPickerSheet()
    renderTop()
    expect(rowTitles('.start-today')).toEqual(['Push'])
    const all = rowTitles('.menu-list')
    expect(all).toEqual(['Push', 'Pull', 'Morning mobility', 'Freestyle workout (pick as you go)'])
    click('Morning mobility')
    expect(started).toEqual([['mob']])
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})

describe('the preview (#976)', () => {
  it('starts at once with the setting off, and previews with it on', () => {
    startOrPreview(['push'])
    expect(started).toEqual([['push']])
    interact(() =>
      useStore.getState().update((s) => {
        s.previewStart = true
      }),
    )
    startOrPreview(['push'])
    expect(started).toHaveLength(1)
    renderTop()
    expect(host.querySelector('h3')!.textContent).toBe('Push')
    const items = [...host.querySelectorAll<HTMLElement>('.preview-list li')]
    expect(items).toHaveLength(1)
    expect(items[0].querySelector<HTMLElement>('.lrow-s')!.textContent).toMatch(/^3 sets · /)
    click('Start Push')
    expect(started).toEqual([['push'], ['push']])
  })
  it('can swap to another workout from the preview', () => {
    previewSheet(['pull'])
    renderTop()
    click('Choose a different workout')
    renderTop()
    expect(host.querySelector('h3')!.textContent).toBe('What are we training?')
  })
})

describe('the exercises you didn’t get to (#985)', () => {
  const yesterday = () => {
    const d = new Date(todayISO() + 'T12:00:00')
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }
  const leftPull = () =>
    useStore.setState((st) => ({
      S: {
        ...st.S,
        routines: st.S.routines.map((r) =>
          r.id === 'pull' ? { ...r, ex: [{ id: '0027' }, { id: '0029' }, { id: '0031' }] } : r,
        ),
        workouts: [
          {
            id: 'w9',
            d: yesterday(),
            start: 1,
            routineIds: ['pull'],
            entries: [{ id: '0027', rid: 'pull', sets: [{ w: 40, r: 10, done: true }] }],
          },
        ],
      },
    }))
  const sheets = () => useUI.getState().sheets.length

  it('Start asks once: with them first, then today; the answer is remembered', () => {
    leftPull()
    startOrPreview(['push'])
    expect(started).toEqual([])
    renderTop()
    expect(host.querySelector('h3')!.textContent).toBe('You didn’t get to 2 exercises last time')
    expect(menuLabels()[0]).toBe('Start with the 2 exercises you didn’t get to')
    interact(() => menuRow('Start with the 2 exercises you didn’t get to')!.click())
    expect(started).toEqual([{ ids: ['push'], lead: ['0029', '0031'] }])
    expect(useStore.getState().S.leftoverSeen).toBe('w9')
    expect(sheets()).toBe(0)
    startOrPreview(['push'])
    expect(started.at(-1)).toEqual(['push']) // no second ask
    expect(sheets()).toBe(0)
  })

  it('"Just today’s plan" lets them go, and today’s own routine is never offered twice', () => {
    leftPull()
    startOrPreview(['pull']) // the same routine again: it has them anyway
    expect(sheets()).toBe(0)
    expect(started).toEqual([['pull']])
    startOrPreview(['push'])
    renderTop()
    expect(menuLabels()[1]).toBe('Just today’s plan')
    interact(() => menuRow('Just today’s plan')!.click())
    expect(started.at(-1)).toEqual(['push'])
    expect(useStore.getState().S.leftoverSeen).toBe('w9')
  })

  it('the picker offers them on top, then today', () => {
    leftPull()
    startPickerSheet()
    renderTop()
    expect(host.textContent).toContain('Start with the 2 exercises you didn’t get to')
    expect(host.textContent).toContain('then Push')
    click('Start with the 2 exercises you didn’t get to')
    expect(started).toEqual([{ ids: ['push'], lead: ['0029', '0031'] }])
  })
})
