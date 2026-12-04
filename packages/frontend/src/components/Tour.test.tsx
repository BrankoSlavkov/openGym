/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
/* The app tour's overlay (Solid, Tour.solid.tsx): the first-run question and the resume question,
   the stops in order, Back / Next / Skip, a tap on the highlighted element, Escape and the focus
   trap, reduced motion, the practice workout that is never saved, the ways between screens that
   wait for the real tap, the spotlight that follows its element, and the tutorials (a plan built in
   a copy until Save, the data tutorial's pretend copy, the exercise form). The screens are
   stand-ins carrying the anchors. */
import { For, Show } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { nav, setNav } from '../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { useAppLocation } from '../router/solid-location.solid.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'

vi.mock('./start/start-flow.ts', async (orig) => {
  const { useStore } = await import('../store/useStore.ts')
  return {
    ...(await orig<object>()),
    beginWorkout: vi.fn((ids) =>
      useStore.getState().update((s) => {
        s.active = {
          id: 'run-1',
          d: '2026-10-26',
          start: Date.now(),
          routineIds: ids,
          name: 'Practice run',
          cur: 0,
          entries: [],
        }
      }),
    ),
  }
})

import { useStore, DEF, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { beginWorkout } from './start/start-flow.ts'
import {
  openTour,
  closeTour,
  tourState,
  readTour,
  noteStep,
  SAMPLE_ROUTINE_ID,
  SAMPLE_WORKOUT_ID,
} from '../lib/tour.ts'
import Tour, { _setAnchorWait } from './Tour.solid.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const clone = (
  o: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(o))
const ANCHORS = [
  'today',
  'start',
  'plan-mode',
  'plan-views',
  'plan-menu',
  'lib-search',
  'lib-filters',
  'set',
  'tick',
  'swipe',
  'workout-more',
  'finish',
  'stats-tiles',
  'settings-look',
  'settings-units',
  'settings-data',
  'tab-home',
  'tab-plan',
  'tab-stats',
  'tab-library',
  'settings-gear',
]
const TABS: Record<string, string> = {
  'tab-home': '/home',
  'tab-plan': '/plan',
  'tab-stats': '/stats',
  'tab-library': '/library',
  'settings-gear': '/settings',
}
let root: TestRoot, host: HTMLElementTagNameMap['div'], tapped: string | null, made: number
let loc: ReturnType<typeof createMemoryLocationStore>
const where = () => loc.getSnapshot().location.pathname
function Screens(props: { skip?: string[] }) {
  const here = useAppLocation()
  const S = useStore.select((s) => s.S)
  const r = () => {
    const path = here().pathname
    const rid = path.startsWith('/plan/r/') ? path.split('/').pop() : null
    return rid ? S().routines.find((x) => x.id === rid) : undefined
  }
  const newRoutine = () => {
    const id = 'r' + ++made
    useStore.getState().update((s) => {
      s.routines.push({ id, name: 'New routine', ex: [] })
    })
    nav('/plan/r/' + id)
  }
  return (
    <div>
      <For each={ANCHORS.filter((a) => !(props.skip || []).includes(a))}>
        {(a) => (
          <button
            data-tour={a}
            aria-label={'the ' + a}
            onClick={() => {
              tapped = a
              if (TABS[a]) nav(TABS[a], { replace: true })
            }}
          >
            {a}
          </button>
        )}
      </For>
      <Show when={here().pathname === '/plan'}>
        <button data-tour="plan-new" onClick={newRoutine}>
          new routine
        </button>
      </Show>
      <Show when={here().pathname === '/library'}>
        <button data-tour="lib-new" onClick={() => openSolidSheet(() => <ExForm />)}>
          create
        </button>
      </Show>
      <Show when={r()}>
        {(rt) => (
          <>
            <input data-tour="routine-name" aria-label="Routine name" />
            <button data-tour="routine-add" onClick={() => openSolidSheet(() => <div>picker</div>)}>
              add exercise
            </button>
            <button data-tour="routine-back" onClick={() => nav('/plan')}>
              back
            </button>
            <Show when={rt().ex.length > 0}>
              <div data-tour="routine-ex">{rt().ex.length} exercises</div>
            </Show>
          </>
        )}
      </Show>
    </div>
  )
}
function ExForm() {
  return (
    <div>
      <input data-tour="cx-name" aria-label="Exercise name" />
      <div data-tour="cx-bp">body parts</div>
      <div data-tour="cx-eq">equipment</div>
      <button
        data-tour="cx-save"
        onClick={() =>
          useStore.getState().update((s) => {
            ;(s.customEx = s.customEx || []).push({
              id: 'cmine',
              n: 'Mine',
              bp: 'chest',
              eq: 'body weight',
              custom: true,
            })
          })
        }
      >
        Create exercise
      </button>
    </div>
  )
}
// The open sheets, drawn as the Solid sheet host draws them (their `view`).
function Sheets() {
  const sheets = useUI.select((s) => s.sheets)
  return (
    <For each={sheets()}>{(x) => <div class="sheet">{x.view?.(() => useUI.getState().closeSheet(x.id))}</div>}</For>
  )
}
const render = async (props: { skip?: string[] } = {}, at = '/home') => {
  loc = createMemoryLocationStore([at])
  setAppLocationStore(loc)
  setNav(loc.navigate)
  await interactAsync(async () => {
    root.render(() => (
      <>
        <Screens {...props} />
        <Sheets />
        <Tour />
      </>
    ))
  })
  await settle()
}
const settle = async (ms = 150) => {
  await interactAsync(async () => {
    await new Promise((r) => setTimeout(r, ms))
  })
}
const card = () => document.querySelector<HTMLElement>('.tour-card')
const step = () => document.querySelector<HTMLElement>('.tour')?.getAttribute('data-step')
const btn = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.tour-card button')].find((b) => b.textContent === label)
const anchor = (name: string) => document.querySelector<HTMLElement>(`[data-tour="${name}"]`)
const click = async (el: HTMLElement | null | undefined) => {
  await interactAsync(async () => {
    requiredTestValue(el).click()
  })
  await settle()
}
const key = async (k: string, opts = {}) => {
  await interactAsync(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }))
  })
  await settle(30)
}
const run = async (at: string | null, flow?: import('../lib/tour.ts').Tutorial | null, path?: string) => {
  await interactAsync(async () => {
    openTour(flow ? { kind: 'run', at, flow } : { kind: 'run', at })
  })
  await render({}, path)
}

beforeEach(() => {
  localStorage.clear()
  _setAnchorWait(120)
  useStore.setState({ S: clone(DEF), user: null, ready: true })
  useUI.getState().closeAll()
  // Every stand-in anchor sits somewhere on screen; a test moves one by giving it a box of its own.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.dataset?.tour
      ? { toJSON() {}, top: 200, left: 20, width: 120, height: 40, bottom: 240, right: 140, x: 20, y: 200 }
      : { toJSON() {}, top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0, x: 0, y: 0 }
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  tapped = null
  made = 0
})
afterEach(async () => {
  await interactAsync(async () => {
    closeTour()
  })
  await interactAsync(async () => root.unmount())
  host.remove()
  useStore.getState().leaveTourSandbox()
  useUI.getState().closeAll()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('the first-run question', () => {
  it('asks once: the card takes focus, Skip closes it and it is never asked again', async () => {
    await interactAsync(async () => {
      openTour({ kind: 'offer' })
    })
    await render()
    expect(requiredTestValue(card()).textContent).toContain('Want a 1-minute tour?')
    expect(document.activeElement).toBe(card())
    expect(readTour().offered).toBeGreaterThan(0)
    await click(btn('Skip'))
    expect(tourState()).toBe(null)
    expect(card()).toBe(null)
  })
  it('also asks how much app this profile wants (Settings → Modules): Everything until a tap, a tap applies it', async () => {
    useStore.setState((st) => ({ S: { ...st.S, modules: undefined } }))
    await interactAsync(async () => {
      openTour({ kind: 'offer' })
    })
    await render()
    const radios = [...requiredTestValue(card()).querySelectorAll<HTMLElement>('[role="radio"]')]
    expect(radios.map((r) => $(r, '.tour-tut-t').textContent)).toEqual([
      'Just training',
      'Training and body',
      'Everything',
    ])
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true'])
    expect(requiredTestValue(card()).textContent).toContain('Change it anytime in Settings → Modules.')
    await click(radios[0])
    expect(requiredTestValue(useStore.getState().S.modules).body).toBe(false)
    expect(requiredTestValue(useStore.getState().S.modules).effort).toBe(true)
    expect(
      requiredTestValue(requiredTestValue(card()).querySelector<HTMLElement>('[data-preset="training"]')).getAttribute(
        'aria-checked',
      ),
    ).toBe('true')
    // the choice holds whichever way the card closes, and the tour question is still there
    await click(btn('Skip'))
    expect(requiredTestValue(useStore.getState().S.modules).body).toBe(false)
    useStore.setState((st) => ({ S: { ...st.S, modules: undefined } }))
  })
  it('the halfway card does not ask about modules again', async () => {
    noteStep('lib-search')
    await interactAsync(async () => {
      openTour({ kind: 'resume', at: 'lib-search' })
    })
    await render()
    expect(requiredTestValue(card()).querySelector<HTMLElement>('[role="radiogroup"]')).toBe(null)
  })
  it('Show me starts the tour on Home, and Escape is a no as well', async () => {
    await interactAsync(async () => {
      openTour({ kind: 'offer' })
    })
    await render()
    await click(btn('Show me'))
    expect(step()).toBe('today')
    expect(where()).toBe('/home')
    await interactAsync(async () => {
      openTour({ kind: 'offer' })
    })
    await settle()
    await key('Escape')
    expect(tourState()).toBe(null)
  })
  it('a tour closed halfway is picked up where it was, once', async () => {
    noteStep('lib-search')
    await interactAsync(async () => {
      openTour({ kind: 'resume', at: 'lib-search' })
    })
    await render()
    expect(requiredTestValue(card()).textContent).toContain('Finish the tour?')
    expect(readTour().resumeAsked).toBe(true)
    await click(btn('Continue'))
    expect(step()).toBe('lib-search')
    expect(where()).toBe('/library')
  })
})

describe('the stops', () => {
  it('goes from stop to stop, back as well, with a counter', async () => {
    await run(null)
    expect(step()).toBe('today')
    expect(requiredTestValue(card()).textContent).toMatch(/Step 1 of \d+/)
    expect(btn('Back')).toBeUndefined()
    await click(btn('Next'))
    expect(step()).toBe('go-plan')
    await click(btn('Back'))
    expect(step()).toBe('today')
    expect(readTour().at).toBe('today')
  })
  it('describes the highlighted element for a screen reader and moves focus to the card each time', async () => {
    await run('plan-menu')
    expect(requiredTestValue(card()).getAttribute('role')).toBe('dialog')
    expect(requiredTestValue(requiredTestValue(card()).querySelector<HTMLElement>('.tour-sr')).textContent).toContain(
      'the plan-menu',
    )
    expect(document.activeElement).toBe(card())
  })
  it('Tab stays inside the card, Escape ends the tour and marks it seen', async () => {
    await run('plan-mode')
    const buttons = [...requiredTestValue(card()).querySelectorAll('button')]
    requiredTestValue(buttons.at(-1)).focus()
    await key('Tab')
    expect(document.activeElement).toBe(buttons[0])
    await key('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(buttons.at(-1))
    await key('Escape')
    expect(tourState()).toBe(null)
    expect(readTour().done).toBeGreaterThan(0)
    expect(readTour().at).toBe(null)
  })
  it('the dimmed screen takes the taps and the scrolling: the highlighted element is covered unless the stop asks for it', async () => {
    await run('plan-mode')
    // four panes around the hole plus one over it
    expect(document.querySelectorAll<HTMLElement>('.tour-block').length).toBe(5)
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 })
    await interactAsync(async () => {
      $(document, '.tour-block').dispatchEvent(wheel)
    })
    expect(wheel.defaultPrevented).toBe(true)
    const touch = new Event('touchmove', { bubbles: true, cancelable: true })
    await interactAsync(async () => {
      requiredTestValue(card()).dispatchEvent(touch)
    })
    expect(touch.defaultPrevented).toBe(true)
  })
  it('a missing optional stop is passed over in the direction of travel', async () => {
    useStore.setState({ S: { ...clone(DEF), restSec: 90 } })
    await run('tick')
    expect(step()).toBe('tick')
    await click(btn('Next')) // no tick, so no rest timer: the rest stop has nothing to show
    await settle(300)
    expect(step()).toBe('swipe')
  })
  it('the closing card offers the tutorials, and Let’s go ends it and goes Home', async () => {
    await run('done', null, '/settings')
    expect(requiredTestValue(card()).textContent).toContain('Want more?')
    expect(
      [...requiredTestValue(card()).querySelectorAll<HTMLElement>('.tour-tut')].map(
        (b) => $(b, '.tour-tut-t').textContent,
      ),
    ).toEqual(['Build your first plan', 'Create your own exercise', 'Edit your data', 'Export & import'])
    expect(document.querySelector<HTMLElement>('.tour-hole')).toBe(null)
    await click(btn('Let’s go'))
    expect(tourState()).toBe(null)
    expect(where()).toBe('/home')
  })
  it('a tutorial from the closing card runs from its start, and the tour counts as seen', async () => {
    await run('done', null, '/settings')
    await click(requiredTestValue(card()).querySelector<HTMLElement>('.tour-tut'))
    expect(tourState()).toEqual({ kind: 'run', at: null, flow: 'plan' })
    expect(readTour().done).toBeGreaterThan(0)
    expect(step()).toBe('p-intro')
    expect(requiredTestValue(card()).textContent).toContain('This one is for real')
  })
  it('with reduced motion the spotlight jumps instead of gliding', async () => {
    vi.stubGlobal('matchMedia', (q: string | string[]) => ({
      matches: q.includes('reduce'),
      media: q,
      addEventListener(this: void) {},
      removeEventListener(this: void) {},
    }))
    await run('plan-mode')
    expect($(document, '.tour-hole').style.transition).toBe('none')
  })
})

describe('the ways between screens', () => {
  it('points at the real tab and waits for the tap, then goes on on the new screen', async () => {
    await run('go-plan')
    expect(where()).toBe('/home')
    expect(requiredTestValue(card()).textContent).toContain('Tap Plan')
    expect(btn('Next')).toBeUndefined()
    expect(btn('Show me')).toBeTruthy()
    // the hole lets the tap through: no pane over it
    expect(document.querySelectorAll<HTMLElement>('.tour-block').length).toBe(4)
    await settle(300)
    expect(step()).toBe('go-plan') // it waits
    await click(anchor('tab-plan'))
    expect(tapped).toBe('tab-plan')
    expect(where()).toBe('/plan')
    expect(step()).toBe('plan-mode')
    // Back takes the tour to the screen the way started from, to be shown again
    await click(btn('Back'))
    expect(step()).toBe('go-plan')
    expect(where()).toBe('/home')
  })
  it('Show me taps it for you', async () => {
    await run('go-stats')
    await click(btn('Show me'))
    expect(tapped).toBe('tab-stats')
    expect(where()).toBe('/stats')
    expect(step()).toBe('stats')
  })
  it('Settings is shown the way it is reached: Home first, then the gear', async () => {
    await run('stats', null, '/stats')
    await click(btn('Next'))
    await settle(300)
    expect(step()).toBe('go-home')
    await click(anchor('tab-home'))
    expect(step()).toBe('go-settings')
    await click(anchor('settings-gear'))
    expect(where()).toBe('/settings')
    // top to bottom, as the screen lists them since #1105: Units & language comes before Look & Home
    expect(step()).toBe('units')
  })
})

describe('the spotlight follows its element', () => {
  it('moves with a scroll, speaks from the middle while it is off screen, and brings it back', async () => {
    let top = 200
    await run('today')
    const el = anchor('today')
    requiredTestValue(el).getBoundingClientRect = () => ({
      toJSON() {},
      top,
      left: 20,
      width: 200,
      height: 50,
      bottom: top + 50,
      right: 220,
      x: 20,
      y: top,
    })
    requiredTestValue(el).scrollIntoView = vi.fn()
    await settle(80)
    expect(parseFloat($(document, '.tour-hole').style.top)).toBe(194)
    top = 400
    await settle(80)
    expect(parseFloat($(document, '.tour-hole').style.top)).toBe(394)
    // scrolled away: no hole pointing at nothing, the card in the middle, and the element comes back
    top = 5000
    await settle(100)
    expect(document.querySelector<HTMLElement>('.tour-hole')).toBe(null)
    expect(requiredTestValue(card()).classList.contains('tour-center')).toBe(true)
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(requiredTestValue(el).scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }))
    top = 300 // the scroll lands
    await settle(100)
    expect(parseFloat($(document, '.tour-hole').style.top)).toBe(294)
    expect(requiredTestValue(card()).classList.contains('tour-center')).toBe(false)
  })
  it('waits while the user is still scrolling before bringing it back', async () => {
    let top = 5000
    await run('today')
    const el = anchor('today')
    requiredTestValue(el).getBoundingClientRect = () => ({
      toJSON() {},
      top,
      left: 20,
      width: 200,
      height: 50,
      bottom: top + 50,
      right: 220,
      x: 20,
      y: top,
    })
    requiredTestValue(el).scrollIntoView = vi.fn(() => {
      top = 200
    })
    for (let k = 0; k < 6; k++) {
      await interactAsync(async () => {
        document.dispatchEvent(new Event('scroll'))
      })
      await settle(100)
    }
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(requiredTestValue(el).scrollIntoView).not.toHaveBeenCalled()
    await settle(800)
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(requiredTestValue(el).scrollIntoView).toHaveBeenCalled()
  })
})

describe('the practice workout', () => {
  it('the Start button is the tour’s: a practice session nothing saves, gone when the tour moves on', async () => {
    useStore.getState().update((s) => {
      s.routines = [{ id: 'mine', name: 'Mine', ex: [] }]
    }, false)
    const real = useStore.getState().S
    const saved = localStorage.getItem('gym_state_v1')
    await run('start', null, '/library')
    expect(requiredTestValue(card()).textContent).toContain('Tap it for a practice run')
    await click(anchor('start'))
    expect(tapped).toBe(null) // the app's own Start never heard of it
    expect(step()).toBe('set')
    expect(beginWorkout).toHaveBeenCalledWith([SAMPLE_ROUTINE_ID], null)
    const st = useStore.getState()
    expect(st.tourSandbox).toBe(true)
    expect(requiredTestValue(st.S.active).tour).toBe(true)
    expect(st.S.routines.map((r) => r.id)).toEqual(['mine', SAMPLE_ROUTINE_ID])
    expect(localStorage.getItem('gym_state_v1')).toBe(saved)
    // Back to the Library: the sample is thrown away
    await click(btn('Back'))
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(useStore.getState().S).toBe(real)
  })
  it('tapping the tick goes on, and skipping mid-workout drops the sample and leaves the workout', async () => {
    await run('tick')
    expect(useStore.getState().tourSandbox).toBe(true)
    await interactAsync(async () => {
      requiredTestValue(anchor('tick')).click()
    })
    expect(tapped).toBe('tick')
    await settle(600)
    expect(step()).not.toBe('tick')
    await click(document.querySelector<HTMLElement>('.tour-skip'))
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(useStore.getState().S.active).toBeFalsy()
    expect(where()).toBe('/home')
  })
  it('the practice is over before the way to Stats, on Home', async () => {
    await run('finish')
    await click(btn('Next'))
    expect(step()).toBe('go-stats')
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(where()).toBe('/home')
  })
})

describe('Build your first plan', () => {
  // From Home to the new routine's Save card: Plan tab, New routine, a name, an exercise.
  const toSave = async () => {
    await run(null, 'plan')
    expect(step()).toBe('p-intro')
    await click(btn('Next'))
    expect(step()).toBe('p-go')
    await click(anchor('tab-plan'))
    // already on the Routines side: straight to New routine, in the copy
    expect(step()).toBe('p-new')
    expect(useStore.getState().tourSandbox).toBe(true)
    await click(anchor('plan-new'))
    expect(where()).toBe('/plan/r/r1')
    expect(step()).toBe('p-name')
    // the name field takes typing: no pane over it
    expect(document.querySelectorAll<HTMLElement>('.tour-block').length).toBe(4)
    await click(btn('Next'))
    expect(step()).toBe('p-add')
    await click(anchor('routine-add'))
    await settle(300)
    expect(step()).toBe('p-pick')
    // the picker is the user's: no dimmer, a bar
    expect(document.querySelector<HTMLElement>('.tour-block')).toBe(null)
    expect(document.querySelector<HTMLElement>('.tour-bar')).toBeTruthy()
    await interactAsync(async () => {
      useStore.getState().update((s) => {
        requiredTestValue(s.routines.find((r) => r.id === 'r1')).ex.push({ id: '0025', sets: 3, reps: 8, weight: 20 })
      })
      useUI.getState().closeAll()
    })
    await settle(400)
    expect(step()).toBe('p-row')
    await click(btn('Next'))
    expect(step()).toBe('p-save')
  }
  it('builds the routine in a copy: quit before Save and nothing is left behind', async () => {
    useStore.getState().update((s) => {
      s.routines = [{ id: 'mine', name: 'Mine', ex: [] }]
    }, false)
    const real = useStore.getState().S
    const saved = localStorage.getItem('gym_state_v1')
    await toSave()
    expect(requiredTestValue(card()).textContent).toContain('This is your real plan now')
    expect(localStorage.getItem('gym_state_v1')).toBe(saved)
    await click(document.querySelector<HTMLElement>('.tour-skip'))
    expect(tourState()).toBe(null)
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(useStore.getState().S).toBe(real)
    expect(useStore.getState().S.routines.map((r) => r.id)).toEqual(['mine'])
    expect(localStorage.getItem('gym_state_v1')).toBe(saved)
    // the routine's screen had nothing left to show: back to Plan
    expect(where()).toBe('/plan')
  })
  it('quitting halfway (Escape on the name) leaves nothing either, and keeps no resume point', async () => {
    await run(null, 'plan')
    await click(btn('Next'))
    await click(anchor('tab-plan'))
    await click(anchor('plan-new'))
    expect(step()).toBe('p-name')
    await key('Escape')
    expect(useStore.getState().S.routines).toEqual([])
    expect(readTour().at).toBeUndefined()
    expect(readTour().tutorials).toBeUndefined()
  })
  it('Save puts it in the real plan, and then it shows the way back to give it a day', async () => {
    await toSave()
    await click(btn('Save plan'))
    const st = useStore.getState()
    expect(st.tourSandbox).toBe(false)
    expect(st.S.routines.map((r) => r.id)).toEqual(['r1'])
    expect(st.S.routines[0].ex).toHaveLength(1)
    expect(step()).toBe('p-back')
    await click(anchor('routine-back'))
    expect(where()).toBe('/plan')
  })
  it('Save waits for an exercise, and closing the picker empty goes back to Add exercise', async () => {
    await run(null, 'plan')
    await click(btn('Next'))
    await click(anchor('tab-plan'))
    await click(anchor('plan-new'))
    await click(btn('Next'))
    await click(anchor('routine-add'))
    await settle(300)
    expect(step()).toBe('p-pick')
    await interactAsync(async () => {
      useUI.getState().closeAll()
    })
    await settle(500)
    expect(step()).toBe('p-add')
  })
})

describe('Edit your data', () => {
  it('runs on a pretend copy: the real data is never written, and is back as it was', async () => {
    useStore.getState().update((s) => {
      s.workouts = [{ id: 'w-real', name: 'Real', d: '2026-10-01', entries: [] }]
    }, false)
    const real = useStore.getState().S
    const saved = localStorage.getItem('gym_state_v1')
    await run(null, 'edit')
    expect(step()).toBe('e-intro')
    const st = useStore.getState()
    expect(st.tourSandbox).toBe(true)
    expect(st.S.workouts.map((w) => w.id)).toEqual(['w-real', SAMPLE_WORKOUT_ID])
    expect(st.S.bodyweight).toHaveLength(1)
    // poking at the copy
    await interactAsync(async () => {
      useStore.getState().update((s) => {
        s.workouts = []
      })
    })
    await click(btn('Next'))
    // already Home, and no weigh-in card in this stand-in: on to Stats (polled: the skip past a
    // missing anchor takes longer than 400 ms on a slow CI runner)
    await vi.waitFor(
      async () => {
        await settle(50)
        expect(step()).toBe('e-go-stats')
      },
      { timeout: 5000 },
    )
    expect(localStorage.getItem('gym_state_v1')).toBe(saved)
    await click(document.querySelector<HTMLElement>('.tour-skip'))
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(useStore.getState().S).toBe(real)
    expect(localStorage.getItem('gym_state_v1')).toBe(saved)
  })
  it('the last card says so: the copy is gone by then', async () => {
    await run('e-done', 'edit')
    expect(useStore.getState().tourSandbox).toBe(false)
    expect(requiredTestValue(card()).textContent).toContain('exactly as you left it')
    await click(btn('Done'))
    expect(requiredTestValue(readTour().tutorials).edit).toBeGreaterThan(0)
  })
})

describe('Create your own exercise', () => {
  const toForm = async () => {
    await run(null, 'custom')
    await click(btn('Next'))
    expect(step()).toBe('c-go')
    await click(anchor('tab-library'))
    expect(step()).toBe('c-new')
    await click(anchor('lib-new'))
    await settle(300)
    expect(step()).toBe('c-name')
  }
  it('walks the real form, and Next past Create makes nothing', async () => {
    await toForm()
    for (const id of ['c-bp', 'c-eq', 'c-save']) {
      // no media field in the stand-in: passed over
      await click(btn('Next'))
      await settle(150)
      expect(step()).toBe(id)
    }
    await click(btn('Next'))
    await settle(300)
    expect(step()).toBe('c-done')
    expect(useStore.getState().S.customEx).toEqual([])
    expect(document.querySelector<HTMLElement>('.sheet')).toBe(null)
  })
  it('the form’s own Create makes it, and the tour follows', async () => {
    await toForm()
    for (let k = 0; k < 3; k++) await click(btn('Next'))
    // The optional media stop waits anchorWait (120 ms here) for an element this stand-in form does
    // not have before it passes over it: under load that outlasts a fixed settle.
    await vi.waitFor(() => expect(step()).toBe('c-save'))
    await click(anchor('cx-save'))
    await settle(300)
    expect(useStore.getState().S.customEx.map((c) => c.id)).toEqual(['cmine'])
    expect(step()).not.toBe('c-save')
  })
  it('closing the form goes back to the row that opens it', async () => {
    await toForm()
    await interactAsync(async () => {
      useUI.getState().closeAll()
    })
    await settle(500)
    expect(step()).toBe('c-new')
  })
})
