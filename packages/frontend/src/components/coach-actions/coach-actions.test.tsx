/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// What the Coach offers to do: each card opens a preview, and nothing happens until "yes" there.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { requiredTestValue } from '../../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

const sheets = vi.hoisted(() => ({
  confirmSheet: vi.fn(),
  exerciseDetailSheet: vi.fn(),
  customExSheet: vi.fn(),
  startBuiltSession: vi.fn(),
  startFlow: vi.fn(),
  planImportSheet: vi.fn(),
}))
vi.mock('../sheets/ConfirmSheet.solid.tsx', () => ({ confirmSheet: sheets.confirmSheet }))
vi.mock('../sheets/solid-sheets-lazy.ts', async (orig) => ({ ...(await orig<object>()), ...sheets }))
vi.mock('../start/start-flow.ts', async (orig) => ({ ...(await orig<object>()), ...sheets }))
const { useStore } = await import('../../store/useStore.ts')
const { useUI } = await import('../../store/useUI.ts')
const { runAction } = await import('./run-action.ts')
const { default: ActionCards } = await import('./ActionCards.solid.tsx')
const { default: Sources } = await import('./Sources.solid.tsx')

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  Object.values(sheets).forEach((f) => f.mockReset())
  useStore.setState((s) => ({
    S: {
      ...s.S,
      active: null,
      routines: [{ id: 'r1', name: 'Legs', ex: [] }],
      coach: { profile: { notes: 'likes squats' }, share: {} },
    },
  }))
  useUI.setState({ toast: vi.fn() })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('what the Coach offers to do', () => {
  it('a one-off workout is previewed and only started on yes', () => {
    void runAction({
      type: 'workout',
      name: 'Quick one',
      items: [
        { id: '0662', sets: 2, reps: 15 },
        { id: '0463', sets: 3, sec: 40 },
      ],
    })
    expect(sheets.startBuiltSession).not.toHaveBeenCalled()
    const opts = sheets.confirmSheet.mock.calls[0][0]
    expect(opts.title).toContain('Quick one')
    expect(opts.message.split('\n')).toHaveLength(2)
    opts.onConfirm()
    expect(sheets.startBuiltSession.mock.calls[0][0]).toEqual([
      { id: '0662', sets: 2, mode: 'reps', reps: 15, weight: 0 },
      { id: '0463', sets: 3, mode: 'time', sec: 40, weight: 0 },
    ])
    expect(sheets.startBuiltSession.mock.calls[0][1]).toBe('Quick one')
  })

  it('a note is added to the profile notes after the confirm, never before', () => {
    void runAction({ type: 'note', text: 'Left knee is sensitive.' })
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.coach).profile).notes).toBe('likes squats')
    sheets.confirmSheet.mock.calls[0][0].onConfirm()
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.coach).profile).notes).toBe(
      'likes squats\nLeft knee is sensitive.',
    )
  })

  it('start, own exercise and exercise card open the app’s own screens', () => {
    void runAction({ type: 'start', routineId: 'r1' })
    sheets.confirmSheet.mock.calls[0][0].onConfirm()
    expect(sheets.startFlow).toHaveBeenCalledWith(['r1'])
    void runAction({ type: 'exercise', name: 'Towel row', bp: 'back', mode: 'reps' })
    expect(sheets.customExSheet.mock.calls[0][2]).toBe('Towel row')
    void runAction({ type: 'show', exId: '0043' })
    expect(sheets.exerciseDetailSheet).toHaveBeenCalled()
  })

  it('cards render with titles, and sources as links, http(s) only', () => {
    interact(() =>
      root.render(() => (
        <>
          <ActionCards actions={[{ type: 'start', routineId: 'r1' }, { type: 'bogus' }]} S={useStore.getState().S} />
          <Sources list={[{ url: 'https://e.org/a', title: 'A study' }, { url: 'javascript:alert(1)' }]} />
        </>
      )),
    )
    expect(host.querySelectorAll<HTMLElement>('.coach-act')).toHaveLength(1)
    expect(host.textContent).toContain('Legs')
    const links = [...host.querySelectorAll<HTMLElement>('.coach-src a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://e.org/a'])
    expect(links[0].getAttribute('rel')).toContain('noopener')
    interact(() => host.querySelector<HTMLElement>('.coach-act')?.click())
    expect(sheets.confirmSheet.mock.calls[0][0].title).toBe('Start “Legs” now?')
    expect(sheets.startFlow).not.toHaveBeenCalled()
  })
})
