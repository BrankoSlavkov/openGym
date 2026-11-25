import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #71 (the same rule Library and the exercise picker already keep): choosing a body part
// after picking an equipment type must not reset the equipment filter back to "any equipment"
// when the new body part still has exercises under it. MuscleExplorer used to clear it on every
// body-part tap regardless — the only one of the three exercise browsers that did.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
// The first render indexes all 5,600+ catalogue exercises for search and the muscle map, which
// takes over a second here on its own and longer on a busy runner.
vi.setConfig({ testTimeout: 15000 })
import MuscleExplorer from './MuscleExplorer.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})

const mounted: TestRoot[] = []
function render(props = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(<MuscleExplorer {...props} />))
  return host
}
const chipByText = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent.trim() === text)
const muscleChip = (host: HTMLDivElement, label: string) =>
  [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent.startsWith(label))
const isOn = (el: { className: string }) => el.className.split(/\s+/).includes('on')

beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    lang: 'en',
    body: 'male',
    routines: [],
    workouts: [],
    customEx: [],
    exWeights: {},
    equipProfiles: [],
    activeEquipId: null,
    equipFilterOn: false,
    favEx: [],
  }
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('MuscleExplorer body-part chips keep the equipment filter', () => {
  // Biceps has dumbbell exercises under both "lower arms" and "upper arms" in the catalog, the
  // same shape as issue #71's original repro (lower arms/upper arms + dumbbell).
  it('keeps the dumbbell filter when switching from lower arms to upper arms', () => {
    const host = render()
    interact(() => {
      requiredTestValue(muscleChip(host, 'Biceps')).click()
    })

    interact(() => {
      requiredTestValue(chipByText(host, 'lower arms')).click()
    })
    const dumbbell = chipByText(host, 'dumbbell')
    expect(dumbbell, 'dumbbell chip should be offered under lower arms').toBeTruthy()
    interact(() => {
      requiredTestValue(dumbbell).click()
    })
    expect(isOn(requiredTestValue(chipByText(host, 'dumbbell')))).toBe(true)

    interact(() => {
      requiredTestValue(chipByText(host, 'upper arms')).click()
    })
    expect(isOn(requiredTestValue(chipByText(host, 'upper arms')))).toBe(true)
    const dumbbellAfter = chipByText(host, 'dumbbell')
    expect(dumbbellAfter, 'dumbbell chip should still be present under upper arms').toBeTruthy()
    expect(isOn(requiredTestValue(dumbbellAfter))).toBe(true)
    expect(isOn(requiredTestValue(chipByText(host, 'Any equipment')))).toBe(false)
  })

  // "All" body parts is the one chip that does clear the equipment filter — it spans every
  // body part, so there is no "still valid here" question to answer.
  it('"All" body parts still clears the equipment filter', () => {
    const host = render()
    interact(() => {
      requiredTestValue(muscleChip(host, 'Biceps')).click()
    })
    interact(() => {
      requiredTestValue(chipByText(host, 'lower arms')).click()
    })
    interact(() => {
      requiredTestValue(chipByText(host, 'dumbbell')).click()
    })
    expect(isOn(requiredTestValue(chipByText(host, 'dumbbell')))).toBe(true)

    interact(() => {
      requiredTestValue(chipByText(host, 'All')).click()
    })
    expect(isOn(requiredTestValue(chipByText(host, 'Any equipment')))).toBe(true)
  })
})

describe('MuscleExplorer search: the × and live count the Library has (#338)', () => {
  function type(el: Element|null, value: string) {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
    requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
  }
  it('shows a count while narrowed and a × that empties only the text', () => {
    const host = render()
    interact(() => {
      requiredTestValue(muscleChip(host, 'Biceps')).click()
    })
    const input = host.querySelector<HTMLInputElement>('.search input')
    const count = () => host.querySelector<HTMLElement>('.search .search-count')
    const clear = () => host.querySelector<HTMLElement>('.search .clear')
    const rows = () => host.querySelectorAll<HTMLElement>('.list .item').length
    expect(count()).toBeNull()
    expect(clear()).toBeNull()
    interact(() => type(input, 'curl'))
    expect(requiredTestValue(clear()).getAttribute('aria-label')).toBe('Clear')
    expect(Number(requiredTestValue(count()).textContent)).toBeGreaterThan(0)
    expect(rows()).toBe(Math.min(40, Number(requiredTestValue(count()).textContent)))
    void interact(() => requiredTestValue(clear()).click())
    expect(requiredTestValue(input).value).toBe('')
    expect(clear()).toBeNull()
    expect(count()).toBeNull()
    interact(() => {
      requiredTestValue(chipByText(host, 'upper arms')).click()
    })
    expect(count()).toBeTruthy()
    expect(clear()).toBeNull()
  })
})

// #553: Stats' untrained muscles open the explorer on that muscle.
describe('MuscleExplorer opened on a muscle', () => {
  it('starts with it chosen and its exercises listed', () => {
    const host = render({ initial: 'biceps', onDetail: vi.fn() })
    expect(isOn(requiredTestValue(muscleChip(host, 'Biceps')))).toBe(true)
    expect(host.textContent).toContain('Exercises for Biceps')
  })
})

// #669: the Add exercise picker's "By muscle" lost the Favourites chip its list view has.
describe('MuscleExplorer Favourites chip', () => {
  it('lists the favourites that train the chosen muscle', async () => {
    const { EXDB } = await import('../lib/exercises.ts')
    const { musclesOf } = await import('../lib/muscles.ts')
    const curl = EXDB.find((e) => musclesOf(e).biceps === 1)
    const press = EXDB.find((e) => !musclesOf(e).biceps && e.bp === 'chest')
    requiredTestValue(mocks.S).favEx = [requiredTestValue(curl).id, requiredTestValue(press).id]
    const onPick = vi.fn()
    const host = render({ onPick })
    interact(() => {
      requiredTestValue(muscleChip(host, 'Biceps')).click()
    })
    const fav = muscleChip(host, 'Favourites')
    expect(fav, 'a Favourites chip next to All').toBeTruthy()
    expect(requiredTestValue(fav).textContent).toContain('(1)')
    interact(() => {
      requiredTestValue(fav).click()
    })
    expect(isOn(requiredTestValue(muscleChip(host, 'Favourites')))).toBe(true)
    const rows = [...host.querySelectorAll<HTMLElement>('.list .item')]
    expect(rows).toHaveLength(1)
    interact(() => {
      requiredTestValue(rows[0].querySelector<HTMLElement>('.tap-main')).click()
    })
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: requiredTestValue(curl).id }))
    interact(() => {
      requiredTestValue(chipByText(host, 'All')).click()
    })
    expect(host.querySelectorAll<HTMLElement>('.list .item').length).toBeGreaterThan(1)
  })

  it('is not there without favourites', () => {
    const host = render({ onPick: vi.fn() })
    interact(() => {
      requiredTestValue(muscleChip(host, 'Biceps')).click()
    })
    expect(muscleChip(host, 'Favourites')).toBeUndefined()
  })
})

// #885, #900: several muscles at once, AND by default, and groups that open into their muscles.
describe('MuscleExplorer with several muscles and groups', () => {
  const rows = (host: HTMLDivElement) => host.querySelectorAll<HTMLElement>('.list .item').length
  const count = (host: HTMLDivElement) => {
    const c = host.querySelector<HTMLElement>('.search .search-count')
    return c ? Number(c.textContent.replace(/\D/g, '')) : null
  }
  const groupChip = (host: HTMLDivElement, name: string) =>
    [...host.querySelectorAll<HTMLElement>('.mx-groups .chip')].find((b) => b.textContent.trim() === name)
  it('two muscles show what trains both, and Any of them widens it again', async () => {
    const { allExercises } = await import('../lib/exercises.ts')
    const { musclesOf } = await import('../lib/muscles.ts')
    const both = allExercises(mocks.S).filter((e) => {
      const w = musclesOf(e)
      return w.quadriceps > 0 && w.hamstring > 0
    }).length
    const host = render({ onDetail: vi.fn() })
    interact(() => {
      requiredTestValue(muscleChip(host, 'Quads')).click()
    })
    interact(() => {
      requiredTestValue(muscleChip(host, 'Hamstrings')).click()
    })
    expect(host.textContent).toContain('Exercises for Quads + Hamstrings')
    expect(isOn(requiredTestValue(muscleChip(host, 'Quads')))).toBe(true)
    expect(isOn(requiredTestValue(muscleChip(host, 'Hamstrings')))).toBe(true)
    // several muscles narrow the list, so the live count shows
    expect(count(host)).toBe(both)
    interact(() => {
      ;requiredTestValue([...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === 'Any of them')).click()
    })
    expect(count(host)).toBeGreaterThan(both)
    expect(host.textContent).toContain('Exercises for Quads / Hamstrings')
  })
  it('a group picks all of its muscles and opens them; one of them then stands for itself', () => {
    const host = render({ onDetail: vi.fn() })
    interact(() => {
      requiredTestValue(groupChip(host, 'Legs')).click()
    })
    expect(isOn(requiredTestValue(groupChip(host, 'Legs')))).toBe(true)
    expect(requiredTestValue(groupChip(host, 'Legs')).getAttribute('aria-expanded')).toBe('true')
    expect(host.textContent).toContain('Exercises for Legs')
    // the strip below holds only the legs now
    expect(muscleChip(host, 'Biceps')).toBeUndefined()
    expect(rows(host)).toBeGreaterThan(0)
    interact(() => {
      requiredTestValue(muscleChip(host, 'Calves')).click()
    })
    expect(isOn(requiredTestValue(groupChip(host, 'Legs')))).toBe(false)
    expect(host.textContent).toContain('Exercises for Calves')
    interact(() => {
      ;requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent === 'Clear selection')).click()
    })
    expect(host.textContent).not.toContain('Exercises for')
  })
})

// QA 1.4.5: the per-muscle counts are tallied in one pass over the catalogue now (they asked
// musclesOf once per muscle per exercise before: a 450 ms freeze on opening the page). Same numbers.
describe('MuscleExplorer per-muscle counts', () => {
  it('each muscle chip shows how many exercises train it', async () => {
    const { allExercises } = await import('../lib/exercises.ts')
    const { MUSCLES, MUSCLE_NAME, musclesOf } = await import('../lib/muscles.ts')
    const host = render()
    const all = allExercises(mocks.S)
    let checked = 0
    for (const m of MUSCLES) {
      const chip = [...host.querySelectorAll<HTMLElement>('.chips .chip')].find(
        (b) => b.querySelector<HTMLElement>('.dim') && b.textContent.trim().startsWith(MUSCLE_NAME[m] + ' '),
      )
      if (!chip) continue
      expect(Number($(chip, '.dim').textContent), m).toBe(all.filter((e) => musclesOf(e)[m]).length)
      checked++
    }
    expect(checked).toBeGreaterThan(5)
  })
})
