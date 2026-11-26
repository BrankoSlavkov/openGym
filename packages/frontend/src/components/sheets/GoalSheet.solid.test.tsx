/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The target weight: saved from the weight field (still React, in an island), refused when no person
// weighs that much (the refusal was in sheets.weight-input.test.tsx), and removable.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { goalSheet } from './GoalSheet.solid.tsx'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const realToast = useUI.getState().toast
const open = () => {
  goalSheet()
  return mountTopSheet(mounted)
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toast: realToast })
  useStore.setState((s) => ({ S: { ...s.S, unit: 'kg', bodyweight: [], targetW: null } }))
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('goal sheet', () => {
  it('saves a typed goal and says so', () => {
    const host = open()
    expect(buttonIn(host, 'Remove goal')).toBeUndefined()
    interact(() => typeInto(host.querySelector('.bw-read input'), '68.4'))
    interact(() => buttonIn(host, 'Save goal')!.click())
    expect(useStore.getState().S.targetW).toBe(68.4)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Goal set: 68.4 kg')
  })

  it('refuses a weight no person has, and keeps the sheet open', () => {
    const toast = vi.fn()
    useUI.setState({ toast })
    const host = open()
    interact(() => typeInto(host.querySelector('.bw-read input'), '9999'))
    interact(() => buttonIn(host, 'Save goal')!.click())
    expect(useStore.getState().S.targetW ?? null).toBe(null)
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(toast).toHaveBeenCalledWith('That looks too heavy. Keep it at 700 kg or less.')
  })

  it('opens on the goal there is, and Remove goal takes it away', () => {
    useStore.setState((s) => ({ S: { ...s.S, targetW: 75 } }))
    const host = open()
    expect(host.querySelector<HTMLInputElement>('.bw-read input')!.value).toBe('75')
    interact(() => buttonIn(host, 'Remove goal')!.click())
    expect(useStore.getState().S.targetW).toBe(null)
    expect(useUI.getState().toastMsg).toBe('Goal removed')
  })
})
