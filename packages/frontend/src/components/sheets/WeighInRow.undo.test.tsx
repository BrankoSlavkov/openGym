import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// #756: deleting a weigh-in could not be taken back. The log sheet deletes in one tap on purpose
// (a typo just typed), so the safety is an Undo in the toast, the way Plan does it for a routine.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { mergeStates } from '../../lib/sync-merge.ts'
import { bwSheet } from './BwSheet.tsx'
import { weighInsSheet } from './WeighInsSheet.tsx'
import { interact, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet as mountSheet } from './top-sheet.test-util.ts'

const clone = (
  v:
    | Pick<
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
      >
    | { d: string; w: number; t: number }[],
) => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
const mountTopSheet = () => mountSheet(mounted)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const days = () => useStore.getState().S.bodyweight.map((b) => b.d)

const LOG = [
  { d: '2026-09-01', w: 81, t: 1 },
  { d: '2026-09-03', w: 80, t: 2 },
  { d: '2026-09-07', w: 80.5, t: 3 },
  { d: '2026-09-09', w: 79.5, t: 4 },
  { d: '2026-09-13', w: 79, t: 5 },
]
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  document.body.innerHTML = ''
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', bodyweight: clone(LOG), weekStart: 1, targetW: null })
  useStore.setState({ S, user: null })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('deleting a weigh-in can be undone (#756)', () => {
  it("the log sheet's one-tap delete offers Undo, and Undo puts the weigh-in back", () => {
    bwSheet()
    const log = mountTopSheet()
    interact(() => {
      requiredTestValue(log.querySelector<HTMLElement>('button[aria-label^="Delete weigh-in, "]')).click()
    })
    expect(days()).not.toContain('2026-09-13')
    const ui = useUI.getState()
    expect(ui.toastMsg).toBe('Weigh-in deleted')
    expect(ui.toastAction?.label).toBe('Undo')
    interact(() => {
      useUI.getState().runToastAction()
    })
    expect(days()).toEqual(LOG.map((b) => b.d))
    expect(requiredTestValue(useStore.getState().S.bodyweight.find((b) => b.d === '2026-09-13')).w).toBe(79)
  })

  it('the full list asks first, then offers Undo too', () => {
    weighInsSheet()
    const host = mountTopSheet()
    interact(() => {
      requiredTestValue(
        host.querySelector<HTMLElement>('[data-week="2026-08-31"] button[aria-label^="Delete weigh-in, "]'),
      ).click()
    })
    const ask = mountTopSheet()
    interact(() => {
      requiredTestValue(button(ask, 'Delete')).click()
    })
    expect(days()).not.toContain('2026-09-03')
    expect(useUI.getState().toastAction?.label).toBe('Undo')
    interact(() => {
      useUI.getState().runToastAction()
    })
    expect(days()).toContain('2026-09-03')
  })

  // The removal is on record (S.deleted) the moment it happens, and a device that synced it must
  // not take the weigh-in away again after the Undo.
  it('survives a merge with a copy that only saw the removal', () => {
    bwSheet()
    const log = mountTopSheet()
    interact(() => {
      requiredTestValue(log.querySelector<HTMLElement>('button[aria-label^="Delete weigh-in, "]')).click()
    })
    const server = clone(useStore.getState().S)
    expect(server.deleted.bodyweight['2026-09-13']).toBeGreaterThan(0)
    interact(() => {
      useUI.getState().runToastAction()
    })
    const local = useStore.getState().S
    expect(requiredTestValue(local.deleted).bodyweight['2026-09-13']).toBeLessThan(0)
    expect(requiredTestValue(mergeStates(local, server).bodyweight).map((b) => b.d)).toContain('2026-09-13')
    expect(requiredTestValue(mergeStates(server, local).bodyweight).map((b) => b.d)).toContain('2026-09-13')
  })

  it('does not overwrite a weigh-in logged for that day since', () => {
    bwSheet()
    const log = mountTopSheet()
    interact(() => {
      requiredTestValue(log.querySelector<HTMLElement>('button[aria-label^="Delete weigh-in, "]')).click()
    })
    const run = requiredTestValue(useUI.getState().toastAction).run
    useStore.getState().update((s) => {
      s.bodyweight.push({ d: '2026-09-13', w: 78.4, t: Date.now() })
    })
    interact(() => {
      run()
    })
    expect(
      useStore
        .getState()
        .S.bodyweight.filter((b) => b.d === '2026-09-13')
        .map((b) => b.w),
    ).toEqual([78.4])
  })
})
