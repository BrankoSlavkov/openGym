// The sessions the Focus tests start and the taps they make (migration-plan.md, D9), over the
// screen focus-screen.test-util.ts draws. Call cleanUp in afterEach.
import { mountAnySheet, typeInto, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import type { SetRow } from '../../lib/domain-types.ts'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { drawFocus, startSession, type DrawnFocus } from './focus-screen.test-util.ts'
import type { FocusViewProps } from './focus-props.ts'

export const SQUAT = '0043'
export const CURL = '0968' // band alternating biceps curl
export const PRESS = '1254' // band bench press

export type Entry = Parameters<typeof startSession>[0][number]
export const row = (done = false, over: SetRow = {}): SetRow => ({ w: 60, r: 5, done, ...over })
/** A squat with these sets. */
export const squat = (sets: SetRow[], over: Partial<Entry> = {}): Entry => ({
  id: SQUAT,
  target: { mode: 'reps', reps: 5, weight: 60 },
  sets,
  ...over,
})
/** A lift with a set for each of `done`. */
export const lift = (id: string, done: boolean[], over: Partial<Entry> = {}) =>
  squat(
    done.map((d) => row(d)),
    { id, ...over },
  )

export let drawn: DrawnFocus
const sheets: TestRoot[] = []

export function mount(entries: Entry[], over: Partial<ProfileState> = {}, props: Partial<FocusViewProps> = {}) {
  startSession(entries, over)
  drawn = drawFocus(props)
}

export function cleanUp() {
  unmountAll(sheets)
  interact(() => drawn.root.unmount())
  useUI.getState().stopRest()
  useUI.setState({ sheets: [], work: null, countIn: null })
  document.body.innerHTML = ''
}

export const q = <T extends HTMLElement>(sel: string) => drawn.host.querySelector<T>(sel)
export const named = (name: string) => q<HTMLButtonElement>(`button[aria-label="${name}"]`)
export const text = () => drawn.host.textContent
/** Which set is on screen: "2/3". */
export const badge = () => q('.focus-badge')?.textContent
export const tap = (el: HTMLElement | null | undefined) => {
  if (!el) throw new Error('nothing to tap')
  interact(() => el.click())
}
export const complete = () => tap(named('Complete set'))
export const goTo = (cur: number) =>
  interact(() => useStore.getState().update((s) => void (s.active && (s.active.cur = cur))))

export const openSheet = () => mountAnySheet(sheets)
/** Opens a menu and unfolds its More row. */
export const openMenu = (name: 'More' | 'Set menu') => {
  tap(named(name))
  const menu = openSheet()
  const more = menu.querySelector<HTMLElement>('.menu-more')
  if (more) tap(more)
  return menu
}
export const labels = (menu: HTMLElement) => [...menu.querySelectorAll('.menu-item .tt')].map((el) => el.textContent)
export const item = (menu: HTMLElement, label: string) =>
  [...menu.querySelectorAll<HTMLElement>('.menu-item')].find((el) => el.querySelector('.tt')?.textContent === label)
export const pick = (name: 'More' | 'Set menu', label: string) => tap(item(openMenu(name), label))
/** Types `value` into the open effort picker and taps Done. */
export const rate = (value: string, sheet = openSheet()) => {
  interact(() => typeInto(sheet.querySelector('input'), value))
  tap([...sheet.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Done'))
}
