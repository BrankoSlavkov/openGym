import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.tsx'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSolidSheets())

// The warm-up line under "Warm-up sets" promised they stay out of volume, which stopped being true
// for a profile with Settings > Units > "Count warm-ups in volume" (#719) switched on.
const ex = EXDB.find((e) => e.id === '0009')
const mounted: [TestRoot, HTMLDivElement][] = []

function render(sheet: SheetEntry|undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const open = (volumeWarmups: boolean) => {
  useStore.setState((s) => ({ S: { ...s.S, unit: 'kg', volumeWarmups } }))
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 10, weight: 40, mode: 'reps', warmupSets: 2 }, () => {})
  return render(useUI.getState().sheets.at(-1))
}

describe('exercise settings: what the warm-up line says about volume', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach(([root, host]) => {
        root.unmount()
        host.remove()
      })
    })
  })

  it('says warm-ups stay out of volume while the setting is off', () => {
    expect(open(false).textContent).toContain('left out of volume, records and progression')
  })

  it('says they count in volume, but not in records or progression, once it is on', () => {
    const text = open(true).textContent
    expect(text).not.toContain('left out of volume')
    expect(text).toContain('They count in your volume (Settings), but stay out of records and progression')
  })
})
