import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { loadSolidSheets, startFlow } from './sheets.tsx'

// The weigh-in sheet is Solid (B2), loaded on first use; loaded ahead, it opens in the same tick.
beforeAll(() => loadSolidSheets())
import { interact } from './test-mount.ts'

// Start opens the quick weigh-in unless Settings → During a workout → "Weigh in before
// workouts" is off (issue #137) — then the session begins at once, with no body weight on it.

describe('the weigh-in before a workout is a setting', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState((s) => ({
      S: { ...s.S, active: null, routines: [], workouts: [], bodyweight: [], weighIn: true },
    }))
  })

  it('on (the default): Start opens the weigh-in and the session waits for it', () => {
    interact(() => startFlow([]))
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(useUI.getState().sheets[0].locked).toBe(true) // the required weigh-in, not a plain sheet
    expect(useStore.getState().S.active).toBeNull()
  })

  it('a profile written before the setting existed still asks', () => {
    useStore.setState((s) => {
      const S = { ...s.S }
      Reflect.deleteProperty(S, 'weighIn')
      return { S }
    })
    interact(() => startFlow([]))
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(useUI.getState().sheets[0].locked).toBe(true)
    expect(useStore.getState().S.active).toBeNull()
  })

  it('off: Start begins the session at once, with no sheet and no body weight', () => {
    useStore.setState((s) => ({ S: { ...s.S, weighIn: false } }))
    interact(() => startFlow([]))
    expect(useUI.getState().sheets).toHaveLength(0)
    const { active } = useStore.getState().S
    expect(active).not.toBeNull()
    expect(requiredTestValue(active).bw).toBeNull()
    expect(requiredTestValue(active).routineIds).toEqual([])
  })
})
