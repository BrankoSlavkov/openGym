// Drawing the Solid SwipeCards for its tests, and a finger on it (migration-plan.md, D9).
import { createComponent, createSignal, type Element as SolidElement } from 'solid-js'
import { vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import SwipeCards from './SwipeCards.solid.tsx'

interface State {
  index: number
  count: number
  revision: unknown
  timerKey?: unknown
  workKey?: unknown
}

export let host: HTMLDivElement
export let root: TestRoot
/** Changes what the owner passes. */
export let change: (patch: Partial<State>) => void
export const onNavigate = vi.fn<(direction: number) => void>()
/** Called with the direction each time a preview is drawn. */
export const previews = vi.fn<(direction: number) => void>()

/** Fake timers and a fresh host; for beforeEach. */
export function setUp() {
  vi.useFakeTimers()
  onNavigate.mockClear()
  previews.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = mountRoot(host)
}

/** For afterEach. */
export function tearDown() {
  interact(() => root.unmount())
  host.remove()
  document.documentElement.dir = ''
  vi.restoreAllMocks()
  vi.useRealTimers()
}

function plainCard() {
  const card = document.createElement('div')
  card.className = 'current'
  card.innerHTML = 'Current card<button>Set control</button>'
  return card
}

export function render(over: Partial<State> = {}, content: () => SolidElement = plainCard) {
  const [state, setState] = createSignal<State>({ index: 0, count: 3, revision: { id: 'session' }, ...over })
  change = (patch) => interact(() => setState((s) => ({ ...s, ...patch })))
  const props = {
    get index() {
      return state().index
    },
    get count() {
      return state().count
    },
    get revision() {
      return state().revision
    },
    get timerKey() {
      return state().timerKey
    },
    get workKey() {
      return state().workKey
    },
    get children() {
      return content()
    },
    onNavigate,
    renderPreview: (direction: number) => {
      previews(direction)
      const card = document.createElement('div')
      card.textContent = `Adjacent ${direction}`
      return card
    },
  }
  interact(() => root.render(() => createComponent(SwipeCards, props)))
}

export const surface = () => $(host, '[data-testid="workout-swipe-surface"]')
export const card = () => $(host, '.workout-swipe-card')
export const preview = () => host.querySelector<HTMLElement>('.workout-swipe-preview')

interface At {
  y?: number
  on?: Element | null
  type?: string
  t?: number
}
export function pointer(name: string, x: number, { y = 20, on, type = 'touch', t }: At = {}) {
  const event = new Event(name, { bubbles: true, cancelable: true })
  Object.assign(event, { pointerId: 1, pointerType: type, clientX: x, clientY: y })
  if (t != null) Object.defineProperty(event, 'timeStamp', { value: t })
  interact(() => (on ?? surface()).dispatchEvent(event))
}
/** Down at the first x, through the others, up at the last. */
export function swipe(xs: number[], at: At = {}) {
  pointer('pointerdown', xs[0] ?? 0, at)
  for (const x of xs.slice(1)) pointer('pointermove', x, at)
  pointer('pointerup', xs.at(-1) ?? 0, at)
}
export const settle = (ms = 201) => interact(() => vi.advanceTimersByTime(ms))
