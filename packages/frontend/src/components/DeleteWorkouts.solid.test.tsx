/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Data → Delete workouts only: what goes is said first, the backup is the first button,
// only the training log goes (all of it, or before a date), and Undo brings it back.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { Workout } from '../lib/domain-types.ts'
import { interact, interactAsync, type TestRoot } from '../test-mount.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { deleteWorkoutsSheet, loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'

const iso = (n: number) => {
  const d = new Date()
  d.setHours(12)
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}
const wk = (id: string, n: number): Workout => ({ id, d: iso(n), entries: [] })
const mounted: TestRoot[] = []
let host: HTMLDivElement
const onBackup = vi.fn<() => Promise<void>>()
const open = (signedIn: boolean) => {
  interact(() => deleteWorkoutsSheet({ onBackup, signedIn }))
  host = mountTopSheet(mounted)
}
const button = (start: string) => {
  const b = [...host.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(start))
  if (!b) throw new Error('Missing button: ' + start)
  return b
}
const status = () => host.querySelector<HTMLElement>('[role="status"]')?.textContent ?? ''

beforeAll(async () => {
  await loadSolidSheets()
})
beforeEach(() => {
  onBackup.mockReset()
  onBackup.mockResolvedValue()
  useStore.setState({
    S: {
      ...structuredClone(DEF),
      workouts: [wk('a', 1), wk('b', 30), wk('c', 400)],
      routines: [{ id: 'r1', name: 'A', ex: [] }],
    },
  })
})
afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ sheets: [], toastMsg: null } as never)
})

describe('DeleteWorkouts', () => {
  it('says what goes, offers the backup first, deletes only workouts and undoes', async () => {
    open(true)
    expect(status()).toContain('3 workouts go')
    expect(status()).toContain('From this server and every signed-in device too.')
    const buttons = [...host.querySelectorAll('button')].map((b) => b.textContent.trim())
    expect(buttons.indexOf('Back up first')).toBeLessThan(buttons.indexOf('Delete 3 workouts'))
    await interactAsync(async () => button('Back up first').click())
    expect(onBackup).toHaveBeenCalledOnce()
    expect(button('Backup saved')).toBeTruthy()
    interact(() => button('Delete 3 workouts').click())
    expect(useStore.getState().S.workouts).toEqual([])
    expect(useStore.getState().S.routines).toEqual([{ id: 'r1', name: 'A', ex: [] }])
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('3 workouts deleted. Fresh start!')
    interact(() => useUI.getState().toastAction?.run())
    const ids = (useStore.getState().S.workouts ?? []).map((w) => w.id)
    expect(ids.sort((a, b) => String(a).localeCompare(String(b)))).toEqual(['a', 'b', 'c'])
  })

  it('only before a date leaves the newer ones, and a guest is not told about the server', () => {
    useStore.setState({ S: { ...structuredClone(DEF), workouts: [wk('t', 0), wk('a', 1), wk('c', 400)] } })
    open(false)
    expect(status()).not.toContain('server')
    expect(status()).toContain('3 workouts go')
    interact(() => host.querySelector<HTMLElement>('[role="switch"]')?.click())
    expect(host.querySelector('[data-datefield]')).not.toBeNull()
    // Before today (the date it starts on): today's stays.
    expect(status()).toContain('2 workouts go')
    interact(() => button('Delete 2 workouts').click())
    expect(useStore.getState().S.workouts?.map((w) => w.id)).toEqual(['t'])
  })

  it('has nothing to delete with an empty log', () => {
    useStore.setState({ S: { ...structuredClone(DEF), workouts: [] } })
    open(true)
    expect(status()).toContain('Nothing to delete here.')
    expect(status()).not.toContain('server')
    expect(button('Delete 0 workouts').disabled).toBe(true)
  })
})
